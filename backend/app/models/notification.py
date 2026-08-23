"""
Notification model — in-app notifications targeted at a specific User.
"""
import enum

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.mixins import TimestampMixin


class NotificationType(str, enum.Enum):
    LEAD_ASSIGNED = "LEAD_ASSIGNED"
    LEAD_INACTIVE = "LEAD_INACTIVE"
    TASK_DUE_TOMORROW = "TASK_DUE_TOMORROW"
    TASK_OVERDUE = "TASK_OVERDUE"
    PAYMENT_SUBMITTED = "PAYMENT_SUBMITTED"
    PAYMENT_APPROVED = "PAYMENT_APPROVED"
    PAYMENT_REJECTED = "PAYMENT_REJECTED"


class Notification(Base, TimestampMixin):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    notif_type: Mapped[NotificationType] = mapped_column(String(50), nullable=False, index=True)
    message_text: Mapped[str] = mapped_column(Text, nullable=False)

    # generic pointer back to the entity this notification is about (e.g. "LEAD"/lead_id),
    # used both for frontend deep-linking and for de-duplication logic.
    related_entity_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    related_entity_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    user = relationship("User", back_populates="notifications")
