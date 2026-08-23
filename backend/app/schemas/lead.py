from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models.lead import LeadStatus, LeadSource


class LeadCreate(BaseModel):
    customer_id: int
    title: str = Field(default="", max_length=255)
    inquiry_text: str = ""
    source: LeadSource = LeadSource.WHATSAPP


class LeadUpdate(BaseModel):
    title: str | None = None
    inquiry_text: str | None = None
    status: LeadStatus | None = None
    expected_revenue: float | None = None


class LeadAssign(BaseModel):
    assigned_to: int


class LeadRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    customer_id: int
    assigned_to: int | None
    title: str
    inquiry_text: str
    source: LeadSource
    status: LeadStatus
    expected_revenue: float
    actual_revenue: float
    last_contacted_at: datetime | None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    # Enriched by API layer for admin leads list
    assigned_to_name: str | None = None
