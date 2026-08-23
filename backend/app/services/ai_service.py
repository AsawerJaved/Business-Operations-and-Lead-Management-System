"""
AI acknowledgment generation (section 13). Deliberately narrow: it only produces a
single polite "we received your inquiry" reply for a brand-new lead. It must never
give prices, negotiate, promise deadlines, or continue the conversation — those
restrictions are baked into the system prompt itself.

Falls back to a static template if OPENAI_API_KEY is not configured, so the rest of
the system (assignment, notifications, etc.) still works end-to-end in local/dev/demo
environments without external credentials.
"""
import logging

from app.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

SYSTEM_PROMPT = (
    "You are an automated acknowledgment assistant for a software house's customer "
    "inquiry line. You write ONE short, polite, professional WhatsApp message "
    "acknowledging that a customer's project inquiry was received. "
    "Rules you must always follow: "
    "1) Do not mention or imply any price, cost, or budget. "
    "2) Do not negotiate anything. "
    "3) Do not promise any deadline or timeline. "
    "4) Do not make any business commitment. "
    "5) Do not ask follow-up questions or continue the conversation — this is a one-off "
    "acknowledgment only. "
    "6) Keep it under 3 sentences. "
    "Optionally reference the customer's inquiry topic in general terms."
)

FALLBACK_TEMPLATE = (
    "Thank you for contacting us. We've received your inquiry and our team "
    "will review your requirements and get back to you shortly."
)


def generate_acknowledgment(inquiry_text: str) -> str:
    if not settings.ai_configured:
        logger.warning(
            "OPENAI_API_KEY is not set or empty — using fallback template. "
            "Set it in your .env file to enable AI-generated acknowledgments."
        )
        topic = _extract_topic_snippet(inquiry_text)
        return FALLBACK_TEMPLATE.format(topic=f" regarding {topic}" if topic else "")

    from openai import OpenAI

    client = OpenAI(api_key=settings.OPENAI_API_KEY)
    logger.info("Generating AI acknowledgment via OpenAI (%s)...", settings.OPENAI_MODEL)
    try:
        response = client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": f"Customer inquiry:\n{inquiry_text}"},
            ],
            max_tokens=120,
            temperature=0.4,
        )
        text = response.choices[0].message.content.strip()
        logger.info("AI acknowledgment generated successfully.")
        return text
    except Exception as exc:
        # Never let an AI/API outage block lead creation — degrade gracefully.
        logger.error("OpenAI API call failed (%s), falling back to template.", exc)
        topic = _extract_topic_snippet(inquiry_text)
        return FALLBACK_TEMPLATE.format(topic=f" regarding {topic}" if topic else "")


def _extract_topic_snippet(inquiry_text: str, max_words: int = 6) -> str:
    words = inquiry_text.strip().split()
    if not words:
        return ""
    return " ".join(words[:max_words]) + ("..." if len(words) > max_words else "")