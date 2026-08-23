"""
Background job functions (section 24). These are plain functions that take a DB
session so they can be triggered either by APScheduler (see scheduler.py) or by a
Celery/RQ worker later without rewriting the logic — only the trigger mechanism
would change.
"""
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.lead import Lead
from app.models.notification import NotificationType
from app.models.task import Task, TaskStatus
from app.services.assignment_service import ACTIVE_STATUSES
from app.services.notification_service import create_notification

settings = get_settings()
logger = logging.getLogger("jobs")


def check_inactive_leads(db: Session) -> int:
    """
    Section 24.1: active lead + not contacted for > LEAD_FOLLOWUP_DAYS -> notify
    assigned staff. `create_notification`'s dedupe (unread-of-same-type) prevents
    re-notifying every run until the existing notification is read/resolved.
    """
    threshold = datetime.now(timezone.utc) - timedelta(days=settings.LEAD_FOLLOWUP_DAYS)
    stale_leads = (
        db.query(Lead)
        .filter(
            Lead.is_active.is_(True),
            Lead.status.in_(ACTIVE_STATUSES),
            Lead.assigned_to.isnot(None),
            Lead.last_contacted_at.isnot(None),
            Lead.last_contacted_at < threshold,
        )
        .all()
    )
    count = 0
    for lead in stale_leads:
        result = create_notification(
            db,
            user_id=lead.assigned_to,
            notif_type=NotificationType.LEAD_INACTIVE,
            message_text=f"Follow up with {lead.customer.full_name} — no contact for {settings.LEAD_FOLLOWUP_DAYS} days.",
            related_entity_type="LEAD",
            related_entity_id=lead.id,
        )
        if result:
            count += 1
    logger.info("check_inactive_leads: %d notifications created", count)
    return count


def check_task_reminders(db: Session) -> int:
    """Section 24.2: tasks due tomorrow -> notify assignee (once)."""
    now = datetime.now(timezone.utc)
    tomorrow_start = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    tomorrow_end = tomorrow_start + timedelta(days=1)

    due_tomorrow = (
        db.query(Task)
        .filter(
            Task.status != TaskStatus.COMPLETED,
            Task.deadline >= tomorrow_start,
            Task.deadline < tomorrow_end,
            Task.due_tomorrow_notified.is_(False),
        )
        .all()
    )
    count = 0
    for task in due_tomorrow:
        create_notification(
            db,
            user_id=task.assigned_to,
            notif_type=NotificationType.TASK_DUE_TOMORROW,
            message_text=f"Task due tomorrow — {task.name}",
            related_entity_type="TASK",
            related_entity_id=task.id,
            dedupe=False,
        )
        task.due_tomorrow_notified = True
        count += 1
    db.commit()
    logger.info("check_task_reminders (due tomorrow): %d notifications created", count)
    return count


def check_overdue_tasks(db: Session) -> int:
    """Section 24.3: deadline passed AND not completed -> notify assignee (once)."""
    now = datetime.now(timezone.utc)
    overdue = (
        db.query(Task)
        .filter(
            Task.status != TaskStatus.COMPLETED,
            Task.deadline < now,
            Task.overdue_notified.is_(False),
        )
        .all()
    )
    count = 0
    for task in overdue:
        create_notification(
            db,
            user_id=task.assigned_to,
            notif_type=NotificationType.TASK_OVERDUE,
            message_text=f"Task overdue — {task.name}",
            related_entity_type="TASK",
            related_entity_id=task.id,
            dedupe=False,
        )
        task.overdue_notified = True
        count += 1
    db.commit()
    logger.info("check_overdue_tasks: %d notifications created", count)
    return count


def run_all_background_checks(db: Session) -> dict:
    return {
        "inactive_leads_notified": check_inactive_leads(db),
        "tasks_due_tomorrow_notified": check_task_reminders(db),
        "overdue_tasks_notified": check_overdue_tasks(db),
    }
