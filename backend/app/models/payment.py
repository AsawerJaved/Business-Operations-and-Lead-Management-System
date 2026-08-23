"""
Payment model.
NOTE (deviation from spec): section 18 says "a separate Payment entity is not required
for V1" — but it also requires Staff to submit an amount, Admin to review/correct/approve
or reject it, and revenue to only update on approval. Without persisting the submission
somewhere, there is nothing for Admin to review asynchronously. A minimal Payment table
is added to make that approval workflow real and auditable; per spec, no proof file needs
to be stored (the original proof stays in WhatsApp) — only a text reference/note is kept.

V2 addition: message_id links the payment to the exact conversation message that
contained the payment proof image.  A unique constraint prevents duplicate submissions
for the same message.
"""
import enum

from sqlalchemy import DateTime, Enum, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.mixins import TimestampMixin


class PaymentStatus(str, enum.Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


class Payment(Base, TimestampMixin):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    lead_id: Mapped[int] = mapped_column(ForeignKey("leads.id"), nullable=False, index=True)
    submitted_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    amount: Mapped[float] = mapped_column(Float, nullable=False)
    proof_reference: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[PaymentStatus] = mapped_column(Enum(PaymentStatus, name="payment_status"), default=PaymentStatus.PENDING, index=True)

    # Link to the specific conversation message containing the proof image.
    # Unique so the same image cannot be submitted twice.
    message_id: Mapped[int | None] = mapped_column(ForeignKey("messages.id"), nullable=True, unique=True, index=True)

    reviewed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    reviewed_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    lead = relationship("Lead", back_populates="payments")
    submitter = relationship("User", foreign_keys=[submitted_by])
    reviewer = relationship("User", foreign_keys=[reviewed_by])
    message = relationship("Message", back_populates="payment", foreign_keys=[message_id])
