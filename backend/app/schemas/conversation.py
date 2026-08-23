from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models.message import SenderType
from app.models.payment import PaymentStatus


class MessageCreate(BaseModel):
    body: str = Field(min_length=1)


class MessagePaymentInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    status: PaymentStatus
    amount: float
    lead_id: int


class MessageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    sender_type: SenderType
    sender_user_id: int | None
    body: str
    media_url: str | None
    is_read: bool
    is_private: bool = False
    created_at: datetime
    payment: MessagePaymentInfo | None = None


class ConversationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    customer_id: int
    forwarded_to: int | None = None
    forwarded_to_name: str | None = None
    messages: list[MessageRead] = []


class ForwardChat(BaseModel):
    forward_to: int  # user id (admin or staff)
    message: str = ""  # optional forwarding note


class ChatListItem(BaseModel):
    customer_id: int
    customer_name: str
    customer_phone: str
    conversation_id: int | None = None
    last_message_body: str | None = None
    last_message_time: datetime | None = None
    last_message_sender_type: str | None = None
    unread_count: int = 0
    forwarded_to: int | None = None
    forwarded_to_name: str | None = None
