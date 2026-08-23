"""
Creates in-app notifications, with de-duplication so the same unresolved event
does not spam the recipient every time a background job runs (section 22/24).
"""
from sqlalchemy.orm import Session

from app.models.notification import Notification, NotificationType


def create_notification(
    db: Session,
    user_id: int,
    notif_type: NotificationType,
    message_text: str,
    related_entity_type: str | None = None,
    related_entity_id: int | None = None,
    dedupe: bool = True,
) -> Notification | None:
    """
    If `dedupe` is True, skip creating a new notification when an UNREAD notification
    of the same type + related entity already exists for this user (i.e. the previous
    one hasn't been acted on / read yet).
    """
    if dedupe and related_entity_id is not None:
        existing = (
            db.query(Notification)
            .filter(
                Notification.user_id == user_id,
                Notification.notif_type == notif_type,
                Notification.related_entity_type == related_entity_type,
                Notification.related_entity_id == related_entity_id,
                Notification.is_read.is_(False),
            )
            .first()
        )
        if existing:
            return None

    notification = Notification(
        user_id=user_id,
        notif_type=notif_type,
        message_text=message_text,
        related_entity_type=related_entity_type,
        related_entity_id=related_entity_id,
    )
    db.add(notification)
    db.commit()
    db.refresh(notification)
    return notification
