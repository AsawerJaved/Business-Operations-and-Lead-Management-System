# ⚡ Business Operations & Lead Management System — Backend

FastAPI backend powering **lead management, WhatsApp conversations, staff assignment, tasks, payments, notifications and business automation**.

### 🧰 Stack

**FastAPI · PostgreSQL · SQLAlchemy 2.0 · Pydantic · JWT · APScheduler · Redis · Twilio · OpenAI · pytest · Docker**

---

## ✨ Responsibilities

* 🔐 Authentication & role-based authorization
* 🎯 Lead creation, assignment and pipeline management
* 👤 Customer management
* 💬 Conversation & message handling
* 📱 WhatsApp integration through Twilio
* 💳 Payment submission and approval workflow
* 📋 Task management
* 🔔 Notifications
* 🤖 AI-generated inquiry acknowledgment
* ⏰ Background jobs and reminders
* 📊 Dashboard statistics

---

## 🚀 Quick Start

### Docker

From the project root:

```bash
docker compose up --build
```

Create the first Admin:

```bash
docker compose exec api python -m scripts.create_admin
```

API:

```text
Swagger → http://localhost:8000/docs
Health  → http://localhost:8000/health
```

### Local Development

```bash
cd backend

python -m venv .venv
```

Activate the environment and install dependencies:

```bash
pip install -r requirements.txt
```

Configure:

```bash
cp .env.example .env
```

Initialize the database:

```bash
python -m scripts.init_db
python -m scripts.create_admin
```

Run:

```bash
uvicorn app.main:app --reload
```

---

## 🧪 Tests

Tests use an in-memory SQLite database and do not require external services.

```bash
pytest -v
```

Current coverage includes:

* 🔐 Authentication
* 🎯 Leads & assignment
* 💳 Payments
* 📋 Tasks

---

## 🤖 Development / Mock Mode

External services are optional during development.

If Twilio credentials are missing:

> 📱 WhatsApp operations are logged instead of sent.

If the OpenAI key is missing:

> 🤖 A safe fallback acknowledgment is used.

This allows the main business workflow to be developed and tested without external credentials.

---

## 📁 Structure

```text
app/
├── api/          # FastAPI routes
├── core/         # Security, dependencies & permissions
├── models/       # SQLAlchemy models
├── schemas/      # Pydantic schemas
├── services/     # Business logic
├── workers/      # Background jobs
├── config.py     # Application settings
├── database.py   # DB engine & sessions
└── main.py       # FastAPI application

scripts/          # DB setup & migrations
tests/            # pytest suite
```

---

## 🧠 Key Design Decisions

* 🔒 **Query + object-level authorization** for staff data isolation
* 👥 **Automatic lead assignment** based on active workload
* 🗃️ **Soft deletion** for customers and leads
* 💰 **Payment entity** to persist approval workflow
* 🔐 **Private escalation messages** filtered server-side
* 🤖 **Restricted AI acknowledgment** with fallback behavior
* 🔄 **APScheduler + Redis** for background automation

---

## ⚠️ Before Production

The following should be addressed before public deployment:

* 🔄 Replace `create_all` with **Alembic migrations**
* 🔐 Enable **Twilio webhook signature verification**
* 🔑 Use strong production secrets
* 🛡️ Review CORS and production security settings
* 📦 Configure production database/Redis infrastructure
