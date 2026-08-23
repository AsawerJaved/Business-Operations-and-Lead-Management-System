"""
Automatic lead assignment: "lowest active workload" strategy (section 8).
"""
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.lead import Lead, LeadStatus
from app.models.user import User, UserRole

ACTIVE_STATUSES = (LeadStatus.NEW, LeadStatus.CONTACTED, LeadStatus.QUALIFIED)


def pick_staff_with_lowest_workload(db: Session) -> User | None:
    """
    Returns the active Staff member with the fewest currently-active leads
    (NEW/CONTACTED/QUALIFIED). Staff with zero active leads are included via the
    outer join + coalesce. Returns None if there is no active staff at all.
    """
    workload_subq = (
        db.query(Lead.assigned_to.label("staff_id"), func.count(Lead.id).label("active_count"))
        .filter(Lead.status.in_(ACTIVE_STATUSES), Lead.is_active.is_(True))
        .group_by(Lead.assigned_to)
        .subquery()
    )

    result = (
        db.query(User, func.coalesce(workload_subq.c.active_count, 0).label("active_count"))
        .outerjoin(workload_subq, workload_subq.c.staff_id == User.id)
        .filter(User.role == UserRole.STAFF, User.is_active.is_(True))
        .order_by(func.coalesce(workload_subq.c.active_count, 0).asc(), User.id.asc())
        .first()
    )
    return result[0] if result else None
