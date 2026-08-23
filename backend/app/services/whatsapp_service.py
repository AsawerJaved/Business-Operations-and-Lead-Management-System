"""
Thin wrapper around Twilio's WhatsApp API. If Twilio credentials are not configured,
calls are logged instead of sent — keeping local/dev/demo environments functional.
"""
import logging

from app.config import get_settings

settings = get_settings()
logger = logging.getLogger("whatsapp")


def send_whatsapp_message(to_phone: str, body: str) -> bool:
    """
    `to_phone` should be a bare phone number (e.g. "+923001234567"); this function
    adds the required "whatsapp:" prefix for Twilio.
    """
    if not settings.whatsapp_configured:
        logger.info("[MOCK WhatsApp] to=%s body=%s", to_phone, body)
        return True

    from twilio.rest import Client

    client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
    try:
        client.messages.create(
            from_=settings.TWILIO_WHATSAPP_FROM,
            to=f"whatsapp:{to_phone}",
            body=body,
        )
        return True
    except Exception:
        logger.exception("Failed to send WhatsApp message to %s", to_phone)
        return False


def parse_twilio_webhook(form_data: dict) -> dict:
    """
    Normalizes a Twilio WhatsApp inbound webhook payload (application/x-www-form-urlencoded)
    into {phone, body, media_url}.
    Twilio sends fields like: From="whatsapp:+923001234567", Body="...", NumMedia, MediaUrl0.
    """
    raw_from = form_data.get("From", "")
    phone = raw_from.replace("whatsapp:", "").strip()
    body = form_data.get("Body", "").strip()
    media_url = None
    if int(form_data.get("NumMedia", "0") or 0) > 0:
        media_url = form_data.get("MediaUrl0")
    return {"phone": phone, "body": body, "media_url": media_url}
