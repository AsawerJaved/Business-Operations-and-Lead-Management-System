"""
Import all models here so that Base.metadata is aware of every table
(needed for `create_all` / Alembic autogenerate to see everything).
"""
from app.models.user import User, UserRole
from app.models.customer import Customer
from app.models.lead import Lead, LeadStatus, LeadSource
from app.models.conversation import Conversation
from app.models.message import Message, SenderType
from app.models.task import Task, TaskStatus, TaskUrgency
from app.models.notification import Notification, NotificationType
from app.models.payment import Payment, PaymentStatus

__all__ = [
    "User", "UserRole",
    "Customer",
    "Lead", "LeadStatus", "LeadSource",
    "Conversation",
    "Message", "SenderType",
    "Task", "TaskStatus", "TaskUrgency",
    "Notification", "NotificationType",
    "Payment", "PaymentStatus",
]
