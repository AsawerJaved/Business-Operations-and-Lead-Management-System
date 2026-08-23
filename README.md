<div align="center">

# 🏢 Business Ops

### Internal CRM & Business Operations System

A full-stack system for managing **WhatsApp leads, customer conversations, staff assignments, tasks, payments, and revenue** in one place.

**FastAPI · PostgreSQL · React · Tailwind CSS · Docker · Twilio · OpenAI**

</div>

---

## 🚀 What It Does

Business Ops turns incoming WhatsApp inquiries into a structured business workflow:

```text
📩 Customer Inquiry
      ↓
👤 Customer + Lead
      ↓
👥 Automatic Staff Assignment
      ↓
💬 Conversation & Follow-ups
      ↓
📋 Qualification & Tasks
      ↓
💰 Payment & Approval
      ↓
📊 Revenue & Performance
```

### ✨ Core Features

* 🎯 **Lead Management** — Pipeline, filtering, assignment, conversion & loss tracking
* 💬 **WhatsApp Conversations** — Centralized customer chats with text, images and polling
* 🤖 **AI Acknowledgment** — Automatic first-response for new inquiries
* 👥 **Staff Assignment** — Leads automatically assigned based on workload
* 💳 **Payment Approval** — Submit, review, approve/reject payment proofs
* 🔒 **Chat Escalation** — Staff can privately escalate conversations to Admin
* 📋 **Task Management** — Status, priority, deadlines and overdue tracking
* 🔔 **Notifications** — Assignment, payment, escalation and task notifications
* 📊 **Dashboards** — Lead, conversion, revenue and staff-performance metrics
* ⚙️ **Background Automation** — Automated reminders and inactive-lead detection

---

## 🏗️ Architecture

```text
┌──────────────────────────────────────┐
│           React + Tailwind           │
│              Frontend                │
├──────────────────────────────────────┤
│        FastAPI + SQLAlchemy          │
│               Backend                │
├──────────────────────────────────────┤
│ PostgreSQL │ Redis │ Twilio │ OpenAI │
└──────────────────────────────────────┘
```

| Layer             | Technology                    |
| ----------------- | ----------------------------- |
| 🎨 Frontend       | React, Vite, Tailwind CSS     |
| ⚡ Backend         | FastAPI, Pydantic, SQLAlchemy |
| 🗄️ Database      | PostgreSQL                    |
| 🔐 Authentication | JWT                           |
| 💬 Messaging      | Twilio WhatsApp API           |
| 🤖 AI             | OpenAI                        |
| ⏰ Automation      | APScheduler + Redis           |
| 🐳 Deployment     | Docker Compose                |

---

## 👥 Roles

| Capability               | Admin |     Staff     |
| ------------------------ | :---: | :-----------: |
| View all leads/customers |   ✅   | Assigned only |
| Manage leads             |   ✅   |   Own leads   |
| Assign/reassign leads    |   ✅   |       ❌       |
| Send messages            |   ✅   |       ✅       |
| Escalate conversations   |   —   |       ✅       |
| Approve/reject payments  |   ✅   |       ❌       |
| Submit payment proofs    |   ✅   |       ✅       |
| Manage tasks             |  All  |      Own      |
| View performance         |   ✅   |      Own      |
| Manage staff             |   ✅   |       ❌       |

---

## 💳 Payment Flow

```text
📷 Customer sends payment proof
        ↓
💬 Staff sends it for approval
        ↓
⏳ Payment → Pending
        ↓
👨‍💼 Admin reviews proof & amount
        ↓
✅ Approved / ❌ Rejected
        ↓
💰 Approved amount → Actual Revenue
```

Approval status remains attached to the payment proof/message.

---

## 🔄 Chat Escalation

```text
👩‍💻 Staff
   ↓
↗️ Escalate to Admin
   ↓
👨‍💼 Admin handles conversation privately
   ↓
↗️ Forward back to Staff
   ↓
👩‍💻 Staff resumes conversation
```

Admin messages during escalation are private and hidden from staff.

---

## 📁 Project Structure

```text
business-ops/
├── backend/              # FastAPI API & business logic
│   ├── app/
│   │   ├── api/          # API routes
│   │   ├── core/         # Auth & permissions
│   │   ├── models/       # SQLAlchemy models
│   │   ├── schemas/      # Pydantic schemas
│   │   ├── services/     # Business logic
│   │   └── workers/      # Background jobs
│   ├── scripts/          # Setup & migrations
│   └── tests/            # Backend tests
│
├── frontend/             # React application
│   └── src/
│       ├── pages/        # Application pages
│       ├── components/   # Reusable UI
│       ├── context/      # Application state
│       ├── api/          # API client
│       └── utils/        # Helpers
│
├── docker-compose.yml
└── postman_collection.json
```

---

## ⚡ Quick Start

### Prerequisites

* 🐳 Docker & Docker Compose
* Git

### 1️⃣ Clone

```bash
git clone https://github.com/YOUR_USERNAME/business-ops.git
cd business-ops
```

### 2️⃣ Configure environment

```bash
cp backend/.env.example backend/.env
```

Add your environment values to `backend/.env`.

### 3️⃣ Start

```bash
docker compose up --build
```

### 4️⃣ Create Admin

```bash
docker compose exec api python -m scripts.create_admin
```

### 5️⃣ Open

```text
🌐 Frontend  → http://localhost:3000
📚 API Docs  → http://localhost:8000/docs
❤️ Health    → http://localhost:8000/health
```

> 🔐 Never commit `.env` files or API keys. Use `.env.example` for configuration templates.

---

## 🧪 API Testing

The included `postman_collection.json` contains the project's API requests.

Import it into **Postman**, log in, and use the requests to test the complete backend workflow.

---

## 🛠️ Development

### Backend

```bash
cd backend
python -m venv .venv
pip install -r requirements.txt
pytest -v
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

For detailed setup and module information, see:

* 📘 `backend/README.md`
* 🎨 `frontend/README.md`

---

## 🔑 Environment

Main configuration includes:

```text
DATABASE_URL
JWT_SECRET_KEY
INITIAL_ADMIN_EMAIL
INITIAL_ADMIN_PASSWORD

OPENAI_API_KEY
OPENAI_MODEL

TWILIO_ACCOUNT_SID
TWILIO_AUTH_TOKEN
TWILIO_WHATSAPP_FROM

REDIS_URL
```

External services such as OpenAI and Twilio can be left unconfigured during development; the backend provides fallback/mock behavior where supported.

---

## 📌 Design Principles

* 🔒 **Role-based access** — Admin and Staff have different permissions
* 🗃️ **Soft deletion** — Business records are preserved
* 💰 **Transactional payments** — Revenue changes only after approval
* 🔐 **Server-side privacy** — Escalated private messages are filtered at the API level
* 🤖 **Controlled AI** — AI is limited to safe, one-time acknowledgments
* 🔄 **Polling instead of WebSockets** — Simple and reliable for the current team size

---

## 📄 License

**Private / Internal Use**
