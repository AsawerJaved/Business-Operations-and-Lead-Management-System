from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models.task import TaskStatus, TaskUrgency


class TaskCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    deadline: datetime
    urgency: TaskUrgency = TaskUrgency.MEDIUM
    lead_id: int | None = None
    # Only Admin is allowed to set this to someone other than themselves — enforced in the service layer.
    assigned_to: int | None = None


class TaskUpdate(BaseModel):
    name: str | None = None
    deadline: datetime | None = None
    status: TaskStatus | None = None
    urgency: TaskUrgency | None = None


class TaskRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    created_by: int
    assigned_to: int
    lead_id: int | None
    deadline: datetime
    status: TaskStatus
    urgency: TaskUrgency
    created_at: datetime
    updated_at: datetime
    # Enriched fields for tile display
    lead_title: str | None = None
    assigned_to_name: str | None = None
