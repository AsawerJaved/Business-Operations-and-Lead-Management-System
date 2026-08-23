"""
Lead model — a specific project opportunity/inquiry from a Customer.
NOTE (deviations from ERD): `title` and `is_active` were added — the spec (section 6.1)
lists `Title` as a required Lead field and section 30 requires soft deletion, but the
ERD screenshot did not show either column.
"""
import enum

from sqlalchemy import Boolean, DateTime, Enum, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.mixins import TimestampMixin


class LeadStatus(str, enum.Enum):
    NEW = "NEW"
    CONTACTED = "CONTACTED"
    QUALIFIED = "QUALIFIED"
    CONVERTED = "CONVERTED"
    LOST = "LOST"


class LeadSource(str, enum.Enum):
    WHATSAPP = "WHATSAPP"  # only source supported in V1; enum leaves room to extend


class Lead(Base, TimestampMixin):
    __tablename__ = "leads"

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False, index=True)
    assigned_to: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    inquiry_text: Mapped[str] = mapped_column(Text, nullable=False)
    source: Mapped[LeadSource] = mapped_column(Enum(LeadSource, name="lead_source"), default=LeadSource.WHATSAPP)
    status: Mapped[LeadStatus] = mapped_column(Enum(LeadStatus, name="lead_status"), default=LeadStatus.NEW, index=True)

    expected_revenue: Mapped[float] = mapped_column(Float, default=0)
    actual_revenue: Mapped[float] = mapped_column(Float, default=0)

    last_contacted_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    customer = relationship("Customer", back_populates="leads")
    assigned_staff = relationship("User", back_populates="assigned_leads", foreign_keys=[assigned_to])
    tasks = relationship("Task", back_populates="lead")
    payments = relationship("Payment", back_populates="lead")
