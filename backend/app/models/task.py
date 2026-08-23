"""
Task model.
NOTE (deviation from ERD): `lead_id` was added as a nullable FK — the ERD's `tasks`
table did not show it, but spec section 19.1 lists "Related Lead (optional)" as a task field.
"""
import enum

from sqlalchemy import DateTime, Enum, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.mixins import TimestampMixin


class TaskStatus(str, enum.Enum):
    PENDING = "PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"


class TaskUrgency(str, enum.Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class Task(Base, TimestampMixin):
    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    assigned_to: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    lead_id: Mapped[int | None] = mapped_column(ForeignKey("leads.id"), nullable=True, index=True)

    deadline: Mapped[DateTime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[TaskStatus] = mapped_column(Enum(TaskStatus, name="task_status"), default=TaskStatus.PENDING, index=True)
    urgency: Mapped[TaskUrgency] = mapped_column(Enum(TaskUrgency, name="task_urgency"), default=TaskUrgency.MEDIUM)

    # tracks whether an "overdue" notification has already been fired, to avoid re-spamming
    overdue_notified: Mapped[bool] = mapped_column(default=False)
    due_tomorrow_notified: Mapped[bool] = mapped_column(default=False)

    assignee = relationship("User", back_populates="tasks_assigned", foreign_keys=[assigned_to])
    creator = relationship("User", back_populates="tasks_created", foreign_keys=[created_by])
    lead = relationship("Lead", back_populates="tasks")

    @property
    def is_overdue(self) -> bool:
        from datetime import datetime, timezone
        return self.status != TaskStatus.COMPLETED and self.deadline < datetime.now(timezone.utc)
