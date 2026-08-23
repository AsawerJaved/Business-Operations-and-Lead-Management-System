"""
Conversation model — one per Customer; holds the WhatsApp message history.
"""
from sqlalchemy import Boolean, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.mixins import TimestampMixin


class Conversation(Base, TimestampMixin):
    __tablename__ = "conversations"

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), unique=True, nullable=False)

    # Who currently "owns" this chat. Null = normal (assigned staff via lead).
    # When set to an Admin user, the chat is escalated — new messages are private.
    forwarded_to: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)

    customer = relationship("Customer", back_populates="conversation")
    messages = relationship("Message", back_populates="conversation", order_by="Message.created_at")
    forwarded_user = relationship("User", foreign_keys=[forwarded_to])
