from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_admin
from app.core.exceptions import bad_request, forbidden, not_found
from app.core.permissions import can_access_lead
from app.database import get_db
from app.models.lead import Lead
from app.models.payment import Payment, PaymentStatus
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.schemas.payment import PaymentApprove, PaymentRead, PaymentReject, PaymentSubmit
from app.services.pagination import paginate
from app.services.payment_service import approve_payment, reject_payment, submit_payment

router = APIRouter(prefix="/payments", tags=["Payments"])


def _enrich_payment(payment: Payment, db: Session) -> dict:
    """Add lead_title, customer_name, customer_id, inquiry_text to a payment."""
    data = PaymentRead.model_validate(payment).model_dump()
    lead = db.query(Lead).filter(Lead.id == payment.lead_id).first()
    if lead:
        data["lead_title"] = lead.title
        data["inquiry_text"] = lead.inquiry_text
        if lead.customer:
            data["customer_name"] = lead.customer.full_name
            data["customer_id"] = lead.customer.id
    return data


@router.post("", response_model=PaymentRead, status_code=201)
def submit_payment_endpoint(payload: PaymentSubmit, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Section 18: Staff submits payment info/proof reference for Admin approval."""
    lead = db.query(Lead).filter(Lead.id == payload.lead_id, Lead.is_active.is_(True)).first()
    if not lead:
        raise not_found("Lead")
    if not can_access_lead(current_user, lead):
        raise forbidden("You do not have access to this lead")

    # Prevent duplicate: if message_id is given and a payment already exists for it, return existing
    if payload.message_id:
        existing = db.query(Payment).filter(Payment.message_id == payload.message_id).first()
        if existing:
            return _enrich_payment(existing, db)

    payment = submit_payment(db, lead, current_user, payload.amount, payload.proof_reference, payload.message_id)
    return _enrich_payment(payment, db)


@router.get("", response_model=PaginatedResponse[PaymentRead])
def list_payments(
    status_filter: PaymentStatus | None = Query(default=None, alias="status_filter"),
    page: int = 1,
    page_size: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Admin sees all payments.
    Staff sees payments belonging to leads assigned to them.
    """
    query = db.query(Payment)

    if current_user.role != UserRole.ADMIN:
        staff_lead_ids = [lid for (lid,) in db.query(Lead.id).filter(Lead.assigned_to == current_user.id).all()]
        query = query.filter(Payment.lead_id.in_(staff_lead_ids))

    if status_filter:
        query = query.filter(Payment.status == status_filter)

    paginated = paginate(query.order_by(Payment.created_at.desc()), page, page_size)
    paginated["items"] = [_enrich_payment(p, db) for p in paginated["items"]]
    return paginated


@router.patch("/{payment_id}/approve", response_model=PaymentRead)
def approve_payment_endpoint(payment_id: int, payload: PaymentApprove, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise not_found("Payment")
    result = approve_payment(db, payment, admin, payload.corrected_amount)
    return _enrich_payment(result, db)


@router.patch("/{payment_id}/reject", response_model=PaymentRead)
def reject_payment_endpoint(payment_id: int, payload: PaymentReject, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise not_found("Payment")
    result = reject_payment(db, payment, admin, payload.reason)
    return _enrich_payment(result, db)
