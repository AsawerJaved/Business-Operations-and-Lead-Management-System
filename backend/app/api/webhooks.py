from fastapi import APIRouter, Request

from app.database import SessionLocal
from app.services.lead_service import handle_incoming_whatsapp_message
from app.services.whatsapp_service import parse_twilio_webhook

router = APIRouter(prefix="/webhooks", tags=["Webhooks"])


@router.post("/whatsapp")
async def whatsapp_webhook(request: Request):
    """
    Section 11/12: Customer -> WhatsApp -> Twilio -> this FastAPI webhook -> System.
    Twilio posts `application/x-www-form-urlencoded`. This endpoint is intentionally
    unauthenticated (Twilio calls it directly) — in production it should be protected
    by validating Twilio's `X-Twilio-Signature` header.
    """
    form = await request.form()
    parsed = parse_twilio_webhook(dict(form))

    if not parsed["phone"] or not parsed["body"]:
        return {"status": "ignored", "reason": "missing phone or body"}

    db = SessionLocal()
    try:
        result = handle_incoming_whatsapp_message(db, parsed["phone"], parsed["body"], parsed.get("media_url"))
        return {
            "status": "processed",
            "customer_id": result["customer"].id,
            "lead_id": result["lead"].id if result["lead"] else None,
            "ai_acknowledgment_sent": result["ai_acknowledgment_sent"],
        }
    finally:
        db.close()
