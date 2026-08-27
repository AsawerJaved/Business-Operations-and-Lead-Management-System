"""
Core orchestration for turning an inbound WhatsApp message into a Customer + Lead +
Conversation + Message, applying auto-assignment and the AI acknowledgment
(sections 12, 27).
"""
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.customer import Customer
from app.models.conversation import Conversation
from app.models.lead import Lead, LeadStatus, LeadSource
from app.models.message import Message, SenderType
from app.models.user import User
from app.models.notification import NotificationType
from app.services.ai_service import generate_acknowledgment
from app.services.assignment_service import pick_staff_with_lowest_workload, ACTIVE_STATUSES
from app.services.notification_service import create_notification
from app.services.whatsapp_service import send_whatsapp_message


def get_or_create_customer(db: Session, phone: str, display_name_hint: str | None = None) -> tuple[Customer, bool]:
    customer = db.query(Customer).filter(Customer.phone == phone).first()
    if customer:
        return customer, False

    first_name = display_name_hint or "Unknown"
    customer = Customer(first_name=first_name, phone=phone)
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer, True


def get_or_create_conversation(db: Session, customer: Customer) -> Conversation:
    if customer.conversation:
        return customer.conversation
    conversation = Conversation(customer_id=customer.id)
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return conversation


def customer_has_open_lead(db: Session, customer_id: int) -> Lead | None:
    return (
        db.query(Lead)
        .filter(Lead.customer_id == customer_id, Lead.status.in_(ACTIVE_STATUSES), Lead.is_active.is_(True))
        .order_by(Lead.created_at.desc())
        .first()
    )


def handle_incoming_whatsapp_message(db: Session, phone: str, body: str, media_url: str | None = None) -> dict:
    """
    Implements the "New Lead Workflow" (section 12) and "Customer/Lead Creation Rules"
    (section 27):
      - unknown number -> create Customer + new Lead
      - existing customer, no active lead -> new Lead
      - existing customer with an active lead -> message is appended to the existing
        conversation; a NEW lead is only created explicitly by Staff via the API
        (section 27, "Staff can decide"), not automatically here.
    """
    customer, is_new_customer = get_or_create_customer(db, phone)
    conversation = get_or_create_conversation(db, customer)

    # Check if conversation is currently forwarded to an Admin — if so,
    # incoming customer messages are private (not visible to staff).
    is_private = False
    if conversation.forwarded_to:
        from app.models.user import UserRole as _UR
        fwd_user = db.query(User).filter(User.id == conversation.forwarded_to).first()
        if fwd_user and fwd_user.role == _UR.ADMIN:
            is_private = True

    inbound_message = Message(
        conversation_id=conversation.id,
        sender_type=SenderType.CUSTOMER,
        body=body,
        media_url=media_url,
        is_read=False,
        is_private=is_private,
    )
    db.add(inbound_message)

    lead = None
    ai_ack_text = None

    open_lead = customer_has_open_lead(db, customer.id)
    if open_lead is None:
        # brand-new inquiry -> create a Lead, auto-assign, and fire the AI acknowledgment
        assigned_staff = pick_staff_with_lowest_workload(db)
        lead = Lead(
            customer_id=customer.id,
            assigned_to=assigned_staff.id if assigned_staff else None,
            title=body[:80] if body else "New inquiry",
            inquiry_text=body,
            source=LeadSource.WHATSAPP,
            status=LeadStatus.NEW,
            last_contacted_at=datetime.now(timezone.utc),
        )
        db.add(lead)
        db.commit()
        db.refresh(lead)

        if assigned_staff:
            create_notification(
                db,
                user_id=assigned_staff.id,
                notif_type=NotificationType.LEAD_ASSIGNED,
                message_text=f"New lead assigned to you — {customer.full_name}",
                related_entity_type="LEAD",
                related_entity_id=lead.id,
                dedupe=False,
            )

        ai_ack_text = generate_acknowledgment(body)
        db.add(
            Message(
                conversation_id=conversation.id,
                sender_type=SenderType.SYSTEM_AI,
                body=ai_ack_text,
                is_read=True,
            )
        )
        send_whatsapp_message(phone, ai_ack_text)
    else:
        # existing open lead: just record the message, refresh last_contacted_at
        # (resets the 3-day follow-up window per section 24.1)
        lead = open_lead
        lead.last_contacted_at = datetime.now(timezone.utc)

    db.commit()
    return {
        "customer": customer,
        "lead": lead,
        "is_new_customer": is_new_customer,
        "ai_acknowledgment_sent": ai_ack_text is not None,
    }
