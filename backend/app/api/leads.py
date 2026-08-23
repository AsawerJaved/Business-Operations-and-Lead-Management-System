from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_admin
from app.core.exceptions import bad_request, forbidden, not_found
from app.core.permissions import can_access_lead
from app.database import get_db
from app.models.lead import Lead, LeadStatus
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.schemas.lead import LeadAssign, LeadCreate, LeadRead, LeadUpdate
from app.services.assignment_service import pick_staff_with_lowest_workload
from app.services.notification_service import create_notification
from app.services.pagination import paginate

router = APIRouter(prefix="/leads", tags=["Leads"])


def _enrich_lead(lead: Lead, db: Session) -> dict:
    """Add assigned_to_name for admin leads list."""
    data = LeadRead.model_validate(lead).model_dump()
    if lead.assigned_to:
        assignee = db.query(User).filter(User.id == lead.assigned_to).first()
        data["assigned_to_name"] = assignee.full_name if assignee else None
    return data


@router.get("", response_model=PaginatedResponse[LeadRead])
def list_leads(
    status_filter: LeadStatus | None = Query(default=None, alias="status"),
    assigned_to: int | None = None,
    unpaid: bool = Query(default=False, description="Converted leads where actual < expected"),
    q: str | None = Query(default=None, description="Search by lead title"),
    page: int = 1,
    page_size: int = 20,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Lead).filter(Lead.is_active.is_(True))
    if current_user.role != UserRole.ADMIN:
        query = query.filter(Lead.assigned_to == current_user.id)
    elif assigned_to is not None:
        query = query.filter(Lead.assigned_to == assigned_to)

    if status_filter:
        query = query.filter(Lead.status == status_filter)

    # Filter: converted leads with outstanding balance
    if unpaid:
        query = query.filter(
            Lead.status == LeadStatus.CONVERTED,
            Lead.actual_revenue < Lead.expected_revenue,
        )

    if q:
        query = query.filter(or_(Lead.title.ilike(f"%{q}%"), Lead.inquiry_text.ilike(f"%{q}%")))

    paginated = paginate(query.order_by(Lead.created_at.desc()), page, page_size)
    # Enrich all items with assigned_to_name
    paginated["items"] = [_enrich_lead(l, db) for l in paginated["items"]]
    return paginated


@router.post("", response_model=LeadRead, status_code=201)
def create_lead(payload: LeadCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    assigned_staff = pick_staff_with_lowest_workload(db)

    title = payload.title.strip() if payload.title else ""
    if not title:
        title = "New Inquiry"

    lead = Lead(
        customer_id=payload.customer_id,
        title=title,
        inquiry_text=payload.inquiry_text or "",
        source=payload.source,
        status=LeadStatus.NEW,
        assigned_to=assigned_staff.id if assigned_staff else None,
        last_contacted_at=datetime.now(timezone.utc),
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)

    if assigned_staff:
        from app.models.notification import NotificationType

        create_notification(
            db,
            user_id=assigned_staff.id,
            notif_type=NotificationType.LEAD_ASSIGNED,
            message_text=f"New lead assigned to you — {lead.title}",
            related_entity_type="LEAD",
            related_entity_id=lead.id,
            dedupe=False,
        )
    return _enrich_lead(lead, db)


def _get_lead_or_404(db: Session, lead_id: int) -> Lead:
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.is_active.is_(True)).first()
    if not lead:
        raise not_found("Lead")
    return lead


@router.get("/{lead_id}", response_model=LeadRead)
def get_lead(lead_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    lead = _get_lead_or_404(db, lead_id)
    if not can_access_lead(current_user, lead):
        raise forbidden("You do not have access to this lead")
    return _enrich_lead(lead, db)


@router.patch("/{lead_id}", response_model=LeadRead)
def update_lead(lead_id: int, payload: LeadUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    lead = _get_lead_or_404(db, lead_id)
    if not can_access_lead(current_user, lead):
        raise forbidden("You do not have access to this lead")

    data = payload.model_dump(exclude_unset=True)

    # Validate: expected_revenue cannot be set below current actual_revenue
    if "expected_revenue" in data and data["expected_revenue"] is not None:
        if data["expected_revenue"] < (lead.actual_revenue or 0):
            raise bad_request(
                f"Expected revenue cannot be less than actual revenue (Rs. {lead.actual_revenue or 0:,.0f})"
            )

    if "status" in data and data["status"] != lead.status:
        lead.last_contacted_at = datetime.now(timezone.utc)
    for field, value in data.items():
        setattr(lead, field, value)
    db.commit()
    db.refresh(lead)
    return _enrich_lead(lead, db)


@router.patch("/{lead_id}/assign", response_model=LeadRead)
def assign_or_reassign_lead(lead_id: int, payload: LeadAssign, _admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    lead = _get_lead_or_404(db, lead_id)
    lead.assigned_to = payload.assigned_to
    db.commit()
    db.refresh(lead)

    from app.models.notification import NotificationType

    create_notification(
        db,
        user_id=payload.assigned_to,
        notif_type=NotificationType.LEAD_ASSIGNED,
        message_text=f"Lead reassigned to you — {lead.title}",
        related_entity_type="LEAD",
        related_entity_id=lead.id,
        dedupe=False,
    )
    return _enrich_lead(lead, db)


@router.delete("/{lead_id}", status_code=204)
def soft_delete_lead(lead_id: int, _admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    lead = _get_lead_or_404(db, lead_id)
    lead.is_active = False
    db.commit()
