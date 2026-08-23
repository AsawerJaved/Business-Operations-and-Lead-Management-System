"""
Object-level authorization rules that go beyond simple role checks — i.e. "can THIS
staff member access THIS specific lead/customer/task".
"""
from sqlalchemy.orm import Session

from app.models.lead import Lead
from app.models.task import Task
from app.models.user import User, UserRole


def can_access_lead(user: User, lead: Lead) -> bool:
    """Admin can access every lead. Staff can only access leads assigned to them (section 9)."""
    if user.role == UserRole.ADMIN:
        return True
    return lead.assigned_to == user.id


def can_access_customer_conversation(db: Session, user: User, customer_id: int) -> bool:
    """
    Section 10: a staff member can see a customer's full WhatsApp history as soon as
    they currently have at least one lead assigned to them for that customer — even if
    older leads for the same customer belonged to someone else.
    """
    if user.role == UserRole.ADMIN:
        return True
    has_current_lead = (
        db.query(Lead.id)
        .filter(Lead.customer_id == customer_id, Lead.assigned_to == user.id)
        .first()
        is not None
    )
    return has_current_lead


def can_access_task(user: User, task: Task) -> bool:
    if user.role == UserRole.ADMIN:
        return True
    return task.assigned_to == user.id or task.created_by == user.id


def can_manage_task(user: User, task: Task) -> bool:
    """Staff may only manage (update/delete) their own tasks; Admin manages all."""
    if user.role == UserRole.ADMIN:
        return True
    return task.assigned_to == user.id
