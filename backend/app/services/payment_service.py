"""
Payment submission / approval / rejection workflow (section 18).
"""
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.core.exceptions import bad_request
from app.models.lead import Lead
from app.models.notification import NotificationType
from app.models.payment import Payment, PaymentStatus
from app.models.user import User
from app.services.notification_service import create_notification


def submit_payment(
    db: Session,
    lead: Lead,
    staff: User,
    amount: float,
    proof_reference: str | None,
    message_id: int | None = None,
) -> Payment:
    payment = Payment(
        lead_id=lead.id,
        submitted_by=staff.id,
        amount=amount,
        proof_reference=proof_reference,
        message_id=message_id,
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)

    from app.models.user import UserRole

    admins = db.query(User).filter(User.role == UserRole.ADMIN, User.is_active.is_(True)).all()
    for admin in admins:
        create_notification(
            db,
            user_id=admin.id,
            notif_type=NotificationType.PAYMENT_SUBMITTED,
            message_text=f"Payment verification required — {lead.customer.full_name} (Rs. {amount:,.0f})",
            related_entity_type="PAYMENT",
            related_entity_id=payment.id,
            dedupe=False,
        )
    return payment


def approve_payment(db: Session, payment: Payment, admin: User, corrected_amount: float | None) -> Payment:
    if payment.status != PaymentStatus.PENDING:
        raise bad_request("Only pending payments can be approved")

    final_amount = corrected_amount if corrected_amount is not None else payment.amount
    payment.amount = final_amount
    payment.status = PaymentStatus.APPROVED
    payment.reviewed_by = admin.id
    payment.reviewed_at = datetime.now(timezone.utc)

    lead = payment.lead
    new_actual = (lead.actual_revenue or 0) + final_amount

    # Guard: actual revenue must never exceed expected revenue
    if lead.expected_revenue and lead.expected_revenue > 0 and new_actual > lead.expected_revenue:
        raise bad_request(
            f"Approving Rs. {final_amount:,.0f} would push actual revenue "
            f"(Rs. {new_actual:,.0f}) above expected revenue "
            f"(Rs. {lead.expected_revenue:,.0f}). "
            f"Adjust the expected revenue on the lead first, or correct the payment amount."
        )

    lead.actual_revenue = new_actual

    db.commit()
    db.refresh(payment)

    create_notification(
        db,
        user_id=payment.submitted_by,
        notif_type=NotificationType.PAYMENT_APPROVED,
        message_text=f"Payment approved — Rs. {final_amount:,.0f} added to actual revenue.",
        related_entity_type="PAYMENT",
        related_entity_id=payment.id,
        dedupe=False,
    )
    return payment


def reject_payment(db: Session, payment: Payment, admin: User, reason: str | None) -> Payment:
    if payment.status != PaymentStatus.PENDING:
        raise bad_request("Only pending payments can be rejected")

    payment.status = PaymentStatus.REJECTED
    payment.reviewed_by = admin.id
    payment.reviewed_at = datetime.now(timezone.utc)
    payment.rejection_reason = reason

    db.commit()
    db.refresh(payment)

    create_notification(
        db,
        user_id=payment.submitted_by,
        notif_type=NotificationType.PAYMENT_REJECTED,
        message_text=f"Payment rejected{f': {reason}' if reason else ''}.",
        related_entity_type="PAYMENT",
        related_entity_id=payment.id,
        dedupe=False,
    )
    return payment
