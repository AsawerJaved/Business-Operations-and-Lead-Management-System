from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_admin
from app.database import get_db
from app.models.lead import Lead, LeadStatus
from app.models.task import Task, TaskStatus
from app.models.user import User, UserRole

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/staff")
def staff_dashboard(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Section 25: staff's own operational snapshot."""
    leads_q = db.query(Lead).filter(Lead.assigned_to == current_user.id, Lead.is_active.is_(True))
    tasks_q = db.query(Task).filter(Task.assigned_to == current_user.id)

    return {
        "profile": {"id": current_user.id, "name": current_user.full_name, "email": current_user.email},
        "leads": {
            "assigned_total": leads_q.count(),
            "conversions": leads_q.filter(Lead.status == LeadStatus.CONVERTED).count(),
            "by_status": {
                s.value: leads_q.filter(Lead.status == s).count() for s in LeadStatus
            },
        },
        "tasks": {
            "pending": tasks_q.filter(Task.status == TaskStatus.PENDING).count(),
            "in_progress": tasks_q.filter(Task.status == TaskStatus.IN_PROGRESS).count(),
            "completed": tasks_q.filter(Task.status == TaskStatus.COMPLETED).count(),
            "overdue": tasks_q.filter(Task.status != TaskStatus.COMPLETED, Task.overdue_notified.is_(True)).count(),
        },
    }


@router.get("/admin")
def admin_dashboard(_admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Section 26: company-wide statistics."""
    total_leads = db.query(Lead).filter(Lead.is_active.is_(True)).count()
    converted = db.query(Lead).filter(Lead.is_active.is_(True), Lead.status == LeadStatus.CONVERTED).count()

    revenue = db.query(
        func.coalesce(func.sum(Lead.expected_revenue), 0),
        func.coalesce(func.sum(Lead.actual_revenue), 0),
    ).filter(Lead.is_active.is_(True)).first()

    staff_performance = []
    staff_members = db.query(User).filter(User.role == UserRole.STAFF, User.is_active.is_(True)).all()
    for staff in staff_members:
        staff_leads = db.query(Lead).filter(Lead.assigned_to == staff.id, Lead.is_active.is_(True))
        staff_performance.append(
            {
                "staff_id": staff.id,
                "name": staff.full_name,
                "assigned_leads": staff_leads.count(),
                "conversions": staff_leads.filter(Lead.status == LeadStatus.CONVERTED).count(),
            }
        )

    return {
        "leads": {
            "total": total_leads,
            "converted": converted,
            "conversion_rate": round(converted / total_leads, 3) if total_leads else 0,
            "by_status": {s.value: db.query(Lead).filter(Lead.is_active.is_(True), Lead.status == s).count() for s in LeadStatus},
        },
        "revenue": {"expected": float(revenue[0]), "actual": float(revenue[1])},
        "staff_performance": staff_performance,
        "tasks": {
            "total": db.query(Task).count(),
            "overdue": db.query(Task).filter(Task.status != TaskStatus.COMPLETED, Task.overdue_notified.is_(True)).count(),
        },
    }
