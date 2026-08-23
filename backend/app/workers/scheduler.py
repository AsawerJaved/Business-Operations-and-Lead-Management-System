"""
APScheduler wiring. Chosen over a full Celery+Redis worker for V1 simplicity — the
job functions in jobs.py are plain and can be moved behind Celery/RQ later without
any change to business logic. REDIS_URL is still exposed in settings for that future
migration and for any other caching/queueing needs.
"""
import logging

from apscheduler.schedulers.background import BackgroundScheduler

from app.config import get_settings
from app.database import SessionLocal
from app.workers.jobs import run_all_background_checks

logger = logging.getLogger("scheduler")
settings = get_settings()

_scheduler: BackgroundScheduler | None = None


def _run_checks_job():
    db = SessionLocal()
    try:
        results = run_all_background_checks(db)
        logger.info("Background check run complete: %s", results)
    finally:
        db.close()


def start_scheduler() -> BackgroundScheduler:
    global _scheduler
    if _scheduler is not None:
        return _scheduler

    _scheduler = BackgroundScheduler()
    _scheduler.add_job(
        _run_checks_job,
        "interval",
        minutes=settings.BACKGROUND_JOB_INTERVAL_MINUTES,
        id="business_ops_background_checks",
        replace_existing=True,
    )
    _scheduler.start()
    logger.info("Scheduler started (interval=%s minutes)", settings.BACKGROUND_JOB_INTERVAL_MINUTES)
    return _scheduler


def stop_scheduler():
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
