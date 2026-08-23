"""
Aggregates all sub-routers under a single /api/v1 prefix.
"""
from fastapi import APIRouter

from app.api import auth, customers, dashboard, conversations, leads, notifications, payments, tasks, users, webhooks

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(customers.router)
api_router.include_router(leads.router)
api_router.include_router(conversations.router)
api_router.include_router(tasks.router)
api_router.include_router(payments.router)
api_router.include_router(notifications.router)
api_router.include_router(dashboard.router)
api_router.include_router(webhooks.router)
