from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models.payment import PaymentStatus


class PaymentSubmit(BaseModel):
    lead_id: int
    amount: float = Field(gt=0)
    proof_reference: str | None = None
    message_id: int | None = None


class PaymentApprove(BaseModel):
    corrected_amount: float | None = Field(default=None, gt=0)


class PaymentReject(BaseModel):
    reason: str | None = None


class PaymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    lead_id: int
    submitted_by: int
    amount: float
    proof_reference: str | None
    status: PaymentStatus
    message_id: int | None = None
    reviewed_by: int | None
    reviewed_at: datetime | None
    rejection_reason: str | None
    created_at: datetime
    # Enriched fields (populated by API layer)
    lead_title: str | None = None
    customer_name: str | None = None
    customer_id: int | None = None
    inquiry_text: str | None = None
