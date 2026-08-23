from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.exceptions import bad_request, forbidden, not_found
from app.core.permissions import can_access_task, can_manage_task
from app.database import get_db
from app.models.lead import Lead
from app.models.task import Task, TaskStatus
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.schemas.task import TaskCreate, TaskRead, TaskUpdate
from app.services.pagination import paginate

router = APIRouter(prefix="/tasks", tags=["Tasks"])


def _enrich_task(task: Task, db: Session) -> dict:
    """Add lead_title and assigned_to_name to a task for the tile display."""
    data = TaskRead.model_validate(task).model_dump()
    # Lead title
    if task.lead_id:
        lead = db.query(Lead).filter(Lead.id == task.lead_id).first()
        data["lead_title"] = lead.title if lead else None
    # Assignee name
    if task.assignee:
        data["assigned_to_name"] = task.assignee.full_name
    elif task.assigned_to:
        assignee = db.query(User).filter(User.id == task.assigned_to).first()
        data["assigned_to_name"] = assignee.full_name if assignee else None
    return data


@router.get("", response_model=PaginatedResponse[TaskRead])
def list_tasks(
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    assigned_to: int | None = None,
    page: int = 1,
    page_size: int = 100,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Task)
    if current_user.role != UserRole.ADMIN:
        query = query.filter(Task.assigned_to == current_user.id)
    elif assigned_to is not None:
        query = query.filter(Task.assigned_to == assigned_to)

    if status_filter:
        query = query.filter(Task.status == status_filter)

    # Use paginate but enrich each task
    paginated = paginate(query.order_by(Task.deadline.asc()), page, page_size)
    paginated["items"] = [_enrich_task(t, db) for t in paginated["items"]]
    return paginated


@router.post("", response_model=TaskRead, status_code=201)
def create_task(payload: TaskCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Section 20/21: Staff may only create tasks for themselves; Admin may assign to anyone."""
    assigned_to = payload.assigned_to or current_user.id
    if current_user.role != UserRole.ADMIN and assigned_to != current_user.id:
        raise forbidden("Staff can only create tasks for themselves")

    task = Task(
        name=payload.name,
        created_by=current_user.id,
        assigned_to=assigned_to,
        lead_id=payload.lead_id,
        deadline=payload.deadline,
        urgency=payload.urgency,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return _enrich_task(task, db)


def _get_task_or_404(db: Session, task_id: int) -> Task:
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise not_found("Task")
    return task


@router.get("/{task_id}", response_model=TaskRead)
def get_task(task_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    task = _get_task_or_404(db, task_id)
    if not can_access_task(current_user, task):
        raise forbidden("You do not have access to this task")
    return _enrich_task(task, db)


@router.patch("/{task_id}", response_model=TaskRead)
def update_task(task_id: int, payload: TaskUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    task = _get_task_or_404(db, task_id)
    if not can_manage_task(current_user, task):
        raise forbidden("You can only manage your own tasks")

    data = payload.model_dump(exclude_unset=True)
    if "deadline" in data or data.get("status") == TaskStatus.COMPLETED:
        task.overdue_notified = False
        task.due_tomorrow_notified = False

    for field, value in data.items():
        setattr(task, field, value)
    db.commit()
    db.refresh(task)
    return _enrich_task(task, db)


@router.delete("/{task_id}", status_code=204)
def delete_task(task_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    task = _get_task_or_404(db, task_id)
    if current_user.role != UserRole.ADMIN:
        raise forbidden("Only Admin can delete tasks")
    db.delete(task)
    db.commit()
