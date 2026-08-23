from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.core.exceptions import bad_request, forbidden, not_found
from app.core.permissions import can_access_customer_conversation
from app.database import get_db
from app.models.conversation import Conversation
from app.models.customer import Customer
from app.models.lead import Lead
from app.models.message import Message, SenderType
from app.models.notification import NotificationType
from app.models.user import User, UserRole
from app.schemas.conversation import (
    ChatListItem, ConversationRead, ForwardChat, MessageCreate, MessageRead,
)
from app.services.notification_service import create_notification
from app.services.whatsapp_service import send_whatsapp_message

router = APIRouter()


# ── helpers ──────────────────────────────────────────────────────────────

def _get_conversation_or_404(db: Session, current_user: User, customer_id: int) -> Conversation:
    if not can_access_customer_conversation(db, current_user, customer_id):
        raise forbidden("You do not have access to this customer's conversation")
    conversation = (
        db.query(Conversation)
        .options(joinedload(Conversation.messages).joinedload(Message.payment))
        .filter(Conversation.customer_id == customer_id)
        .first()
    )
    if not conversation:
        raise not_found("Conversation")
    return conversation


def _filter_messages(conversation: Conversation, user: User) -> list:
    """Staff cannot see private (escalation) messages. Admin sees everything."""
    msgs = conversation.messages or []
    if user.role == UserRole.ADMIN:
        return msgs
    return [m for m in msgs if not m.is_private]


def _forwarded_to_name(conversation: Conversation, db: Session) -> str | None:
    if not conversation.forwarded_to:
        return None
    u = db.query(User).filter(User.id == conversation.forwarded_to).first()
    return u.full_name if u else None


def _build_conversation_read(conversation: Conversation, user: User, db: Session) -> dict:
    filtered = _filter_messages(conversation, user)
    return ConversationRead(
        id=conversation.id,
        customer_id=conversation.customer_id,
        forwarded_to=conversation.forwarded_to,
        forwarded_to_name=_forwarded_to_name(conversation, db),
        messages=[MessageRead.model_validate(m) for m in filtered],
    ).model_dump()


# ── per-customer conversation endpoints ─────────────────────────────────

customer_router = APIRouter(prefix="/customers/{customer_id}/conversation")


@customer_router.get("", response_model=ConversationRead)
def get_conversation(customer_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation = _get_conversation_or_404(db, current_user, customer_id)
    return _build_conversation_read(conversation, current_user, db)


@customer_router.post("/read", status_code=204)
def mark_conversation_read(customer_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation = _get_conversation_or_404(db, current_user, customer_id)
    q = db.query(Message).filter(
        Message.conversation_id == conversation.id,
        Message.sender_type == SenderType.CUSTOMER,
        Message.is_read.is_(False),
    )
    # Staff can only mark non-private messages as read
    if current_user.role != UserRole.ADMIN:
        q = q.filter(Message.is_private.is_(False))
    q.update({Message.is_read: True})
    db.commit()


@customer_router.post("/messages", response_model=MessageRead, status_code=201)
def send_message(customer_id: int, payload: MessageCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation = _get_conversation_or_404(db, current_user, customer_id)
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise not_found("Customer")

    # Determine if this message should be private:
    # If the conversation is currently forwarded to an Admin, messages sent by
    # that Admin are private (staff cannot see them).
    is_private = False
    if conversation.forwarded_to:
        fwd_user = db.query(User).filter(User.id == conversation.forwarded_to).first()
        if fwd_user and fwd_user.role == UserRole.ADMIN and current_user.id == fwd_user.id:
            is_private = True

    send_whatsapp_message(customer.phone, payload.body)

    message = Message(
        conversation_id=conversation.id,
        sender_type=SenderType.STAFF,
        sender_user_id=current_user.id,
        body=payload.body,
        is_read=True,
        is_private=is_private,
    )
    db.add(message)
    db.commit()
    db.refresh(message)
    return message


@customer_router.post("/forward", response_model=ConversationRead)
def forward_conversation(customer_id: int, payload: ForwardChat, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Forward this chat to another user (Admin or Staff).
    - Staff can forward to Admin (escalation).
    - Admin can forward to any Staff member (de-escalation).
    Creates a notification with optional forwarding message.
    """
    conversation = _get_conversation_or_404(db, current_user, customer_id)
    target_user = db.query(User).filter(User.id == payload.forward_to, User.is_active.is_(True)).first()
    if not target_user:
        raise not_found("Target user")

    # Staff can only forward to Admin
    if current_user.role != UserRole.ADMIN:
        if target_user.role != UserRole.ADMIN:
            raise forbidden("Staff can only escalate chats to Admin")

    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    customer_name = customer.full_name if customer else f"Customer #{customer_id}"

    # Escalation to Admin: set forwarded_to so messages become private.
    # De-escalation (Admin → Staff): clear forwarded_to so chat returns to
    # normal mode and staff can escalate again later if needed.
    if target_user.role == UserRole.ADMIN:
        conversation.forwarded_to = target_user.id
    else:
        conversation.forwarded_to = None
    db.commit()

    # Notification
    note = payload.message.strip() if payload.message else ""
    notif_text = (
        f"Chat with {customer_name} forwarded to you"
        f"{' by ' + current_user.full_name if current_user else ''}"
        f"{': ' + note if note else ''}"
    )
    create_notification(
        db,
        user_id=target_user.id,
        notif_type=NotificationType.LEAD_ASSIGNED,  # reuse existing type
        message_text=notif_text,
        related_entity_type="CONVERSATION",
        related_entity_id=customer_id,  # store customer_id so frontend can link to /chats?customer=X
        dedupe=False,
    )

    db.refresh(conversation)
    return _build_conversation_read(conversation, current_user, db)


@customer_router.post("/unforward", response_model=ConversationRead)
def unforward_conversation(customer_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Admin clears forwarding, returning chat to normal (staff-visible) mode."""
    if current_user.role != UserRole.ADMIN:
        raise forbidden("Only Admin can clear forwarding")
    conversation = _get_conversation_or_404(db, current_user, customer_id)
    conversation.forwarded_to = None
    db.commit()
    db.refresh(conversation)
    return _build_conversation_read(conversation, current_user, db)


# ── chats list endpoint ─────────────────────────────────────────────────

chats_router = APIRouter(prefix="/chats")


@chats_router.get("", response_model=list[ChatListItem])
def list_chats(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    customer_q = db.query(Customer).filter(Customer.is_active.is_(True))
    if current_user.role != UserRole.ADMIN:
        customer_q = (
            customer_q
            .join(Lead, Lead.customer_id == Customer.id)
            .filter(Lead.assigned_to == current_user.id)
            .distinct()
        )

    customers = customer_q.order_by(Customer.id.desc()).all()
    customer_ids = [c.id for c in customers]
    if not customer_ids:
        return []

    conversations = db.query(Conversation).filter(Conversation.customer_id.in_(customer_ids)).all()
    conv_map = {c.customer_id: c for c in conversations}
    conv_ids = [c.id for c in conversations]

    if conv_ids:
        # For staff, exclude private messages from latest/unread calculations
        msg_filter = Message.conversation_id.in_(conv_ids)
        if current_user.role != UserRole.ADMIN:
            msg_filter = msg_filter & Message.is_private.is_(False)

        latest_msg_subq = (
            db.query(Message.conversation_id, func.max(Message.id).label("max_id"))
            .filter(msg_filter)
            .group_by(Message.conversation_id)
            .subquery()
        )
        latest_messages = db.query(Message).join(latest_msg_subq, Message.id == latest_msg_subq.c.max_id).all()
        latest_msg_map = {m.conversation_id: m for m in latest_messages}

        unread_filter = (
            Message.conversation_id.in_(conv_ids)
            & (Message.sender_type == SenderType.CUSTOMER)
            & Message.is_read.is_(False)
        )
        if current_user.role != UserRole.ADMIN:
            unread_filter = unread_filter & Message.is_private.is_(False)

        unread_rows = (
            db.query(Message.conversation_id, func.count(Message.id).label("cnt"))
            .filter(unread_filter)
            .group_by(Message.conversation_id)
            .all()
        )
        unread_map = {row.conversation_id: row.cnt for row in unread_rows}
    else:
        latest_msg_map = {}
        unread_map = {}

    result: list[ChatListItem] = []
    for c in customers:
        conv = conv_map.get(c.id)
        conv_id = conv.id if conv else None
        latest = latest_msg_map.get(conv_id) if conv_id else None

        fwd_name = None
        fwd_to = None
        if conv and conv.forwarded_to:
            fwd_to = conv.forwarded_to
            fwd_user = db.query(User).filter(User.id == conv.forwarded_to).first()
            fwd_name = fwd_user.full_name if fwd_user else None

        result.append(ChatListItem(
            customer_id=c.id,
            customer_name=c.full_name,
            customer_phone=c.phone,
            conversation_id=conv_id,
            last_message_body=latest.body if latest else None,
            last_message_time=latest.created_at if latest else None,
            last_message_sender_type=latest.sender_type.value if latest else None,
            unread_count=unread_map.get(conv_id, 0) if conv_id else 0,
            forwarded_to=fwd_to,
            forwarded_to_name=fwd_name,
        ))

    result.sort(key=lambda x: x.last_message_time or "", reverse=True)
    return result


router = APIRouter()
router.include_router(customer_router)
router.include_router(chats_router)