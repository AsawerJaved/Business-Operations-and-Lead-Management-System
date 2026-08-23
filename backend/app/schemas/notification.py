from datetime import datetime
from pydantic import BaseModel, ConfigDict

from app.models.notification import NotificationType


class NotificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    notif_type: NotificationType
    message_text: str
    related_entity_type: str | None
    related_entity_id: int | None
    is_read: bool
    created_at: datetime
