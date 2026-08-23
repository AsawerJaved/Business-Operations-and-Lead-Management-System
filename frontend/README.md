# 🎨 Business Operations & Lead Management System — Frontend

React + Tailwind frontend for the **Business Operations & Lead Management System**.

Provides a responsive internal workspace for managing **leads, customers, conversations, tasks, payments, notifications and staff**.

### 🧰 Stack

**React · Vite · Tailwind CSS · JavaScript**

---

## ✨ Features

* 🔐 JWT-based login
* 📊 Role-aware dashboards
* 🎯 Lead pipeline & filtering
* 👤 Customer management
* 💬 WhatsApp-style conversations
* ↗️ Admin chat escalation
* 💳 Payment submission & approval status
* 📋 Task board
* 🔔 Notifications
* 👥 Staff management
* 📱 Responsive interface

---

## 🚀 Quick Start

Install dependencies:

```bash
npm install
```

Configure environment:

```bash
cp .env.example .env
```

Start development server:

```bash
npm run dev
```

The frontend runs at:

```text
http://localhost:5173
```

The Vite development server proxies API requests to the FastAPI backend.

Make sure the backend is running at:

```text
http://localhost:8000
```

---

## 🐳 Docker

From the project root:

```bash
docker compose up --build
```

Production frontend:

```text
http://localhost:3000
```

The production build is served through **Nginx**.

---

## 📁 Structure

```text
src/
├── pages/          # Route-level views
├── components/     # Reusable UI components
├── context/        # Authentication & app state
├── api/             # Backend API client
└── utils/           # Formatting & helpers
```

### 📄 Main Pages

```text
Dashboard
Leads
Lead Detail
Customers
Customer Detail
Chats
Payments
Tasks
Notifications
Staff
Login
```

---

## 🎨 UI Principles

* 🧹 Clean, data-focused internal interface
* 📱 Responsive layouts
* 🎯 Consistent status & pipeline indicators
* ♿ Visible keyboard focus states
* 🌓 Reduced-motion support
* 🔘 Accessible icon buttons

The UI uses a consistent design system defined through `tailwind.config.js` and `index.css`.

---

## 🔌 Backend

The frontend communicates with the FastAPI backend through:

```text
/api/v1
```

Authentication uses JWT tokens, and access to data is determined by the user's role and backend permissions.

---

## 📌 Notes

* 🔄 Conversations use polling rather than WebSockets.
* 📷 Payment proofs originate from WhatsApp and are displayed through the backend's stored media references.
* 🧪 Frontend-specific automated tests are not currently included.
