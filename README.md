# SliceIQ — AI Customer-Support Agent

![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Node](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14%2B-4169E1?logo=postgresql&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-yellow.svg)

A full-stack AI customer-support agent for a pizza-delivery service. Built with a ReAct (Reason + Act) tool-calling loop powered by **Llama 3.3 70B via Groq**, a streaming React chat UI over Server-Sent Events, JWT authentication, and a PostgreSQL database.

Handles **7 conversational intents** end-to-end — order tracking, menu queries, wrong-order reports, refunds, cancellations, complaints, and human escalation — grounding every reply in live database state and gating irreversible actions like refunds behind explicit user confirmation.

---

## Screenshots

**Live agent answering a menu query, grounded in real database data**

![SliceIQ chat — agent answering with live menu data](docs/screenshots/03-menu-conversation.png)

**Login screen**

![SliceIQ login](docs/screenshots/01-login.png)

**Welcome screen with quick replies**

![SliceIQ welcome with quick replies](docs/screenshots/02-welcome.png)

---

## Prerequisites

| Requirement | Version |
|---|---|
| Node.js | v18 or higher |
| PostgreSQL | v14 or higher |
| Groq API key | Any valid `gsk_...` key from [console.groq.com](https://console.groq.com) (free tier works) |

---

## Setup Instructions

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd sliceiq
```

### 2. Configure environment variables

```bash
cp .env.example backend/.env
```

Open `backend/.env` and fill in:
- `DATABASE_URL` — your PostgreSQL connection string
- `GROQ_API_KEY` — your key from [console.groq.com](https://console.groq.com)
- `JWT_SECRET` — any long random string (e.g. `openssl rand -hex 32`)
- `PORT` — leave as `3001`

Also create `frontend/.env`:
```bash
echo "VITE_API_BASE_URL=http://localhost:3001" > frontend/.env
```

### 3. Install backend dependencies

```bash
cd backend
npm install
```

### 4. Install frontend dependencies

```bash
cd ../frontend
npm install
```

### 5. Run Prisma migrations

```bash
cd ../backend
npm run db:generate   # generate Prisma client
npm run db:migrate    # create tables in PostgreSQL
```

### 6. Seed the database

```bash
npm run db:seed
```

This creates:
- 10 menu items across 4 categories
- 2 customers (`john@example.com`, `jane@example.com`, password: `password123`)
- 4 sample orders including one in `OUT_FOR_DELIVERY` and one `DELIVERED` state for refund testing

### 7. Start backend dev server

```bash
npm run dev
# Runs on http://localhost:3001
```

### 8. Start frontend dev server

```bash
cd ../frontend
npm run dev
# Runs on http://localhost:5173
```

---

## Running the App

| Service | URL |
|---|---|
| Frontend (chat UI) | http://localhost:5173 |
| Backend API | http://localhost:3001 |
| Health check | http://localhost:3001/health |
| Prisma Studio | `npm run db:studio` (in backend/) |

Open http://localhost:5173 in your browser, log in with `john@example.com` / `password123`, and start chatting.

---

## Testing the Agent

The following conversation walkthrough covers all 7 supported intents. Use `john@example.com` / `password123` to log in.

### Intent 1 — Order Tracking

> **You:** Where is my order?
> **SliceIQ:** *(calls `get_orders_by_customer`)* "Hi John! I found 3 orders on your account. Your most recent order (#abc123) is currently **Out for Delivery** — 2× BBQ Chicken Ranch, $31.98."

### Intent 2 — Menu Query

> **You:** What pizzas do you have?
> **SliceIQ:** *(calls `get_menu`)* Lists all pizzas by category with prices.

### Intent 3 — Wrong Order Received

> **You:** I received the wrong pizza on my last delivered order.
> **SliceIQ:** *(calls `get_orders_by_customer`, then `get_order_by_id`)* "I'm sorry about that! I can see your delivered order contained a Margherita Classic. What did you actually receive?"

### Intent 4 — Refund Request

> **You:** I want a refund for the wrong pizza.
> **SliceIQ:** "I'd like to process a refund of **$16.98** for your order. Just to confirm — shall I go ahead?"
>
> **You:** Yes, please.
> **SliceIQ:** *(calls `issue_refund`)* "Done! Your refund of $16.98 has been issued. It should appear within 3–5 business days."

### Intent 5 — Order Cancellation

> **You:** Cancel my in-progress order.
> **SliceIQ:** *(calls `update_order_status`)* If status allows cancellation, updates to CANCELLED. Otherwise explains it's too late.

### Intent 6 — Complaint

> **You:** My pizza arrived cold and 45 minutes late.
> **SliceIQ:** "I'm really sorry to hear that! I'd like to offer you a full refund or a store credit. Which would you prefer?"

### Intent 7 — Human Escalation

> **You:** I want to talk to a real person.
> **SliceIQ:** *(calls `escalate_to_human`)* "I've escalated your issue. Your ticket number is **TKT-1234567890-042**. A team member will reach you within 2 hours."

---

## Project Structure

```
sliceiq/
├── .gitignore               # Excludes .env, node_modules, dist
├── .env.example             # Template for environment variables
├── LICENSE                  # MIT
├── README.md                # This file
├── docs/screenshots/        # Demo screenshots used in this README
│
├── backend/
│   ├── package.json         # Backend dependencies + scripts
│   ├── tsconfig.json        # TypeScript config
│   ├── prisma/
│   │   ├── schema.prisma    # Database schema (Customer, Order, Refund, etc.)
│   │   ├── migrations/      # Versioned schema migrations
│   │   └── seed.ts          # Test data seeder
│   └── src/
│       ├── index.ts         # Express app entry point
│       ├── types/index.ts   # Shared TypeScript types
│       ├── agent/
│       │   ├── tools.ts     # 6 tool functions (DB operations)
│       │   └── react-loop.ts # ReAct agent loop
│       ├── middleware/
│       │   └── auth.ts      # JWT verification middleware
│       └── routes/
│           ├── auth.ts      # Login + register
│           ├── orders.ts    # Order CRUD
│           ├── menu.ts      # Menu endpoint
│           └── chat.ts      # SSE streaming chat endpoint
│
└── frontend/
    ├── package.json         # Frontend dependencies
    ├── vite.config.ts       # Vite + proxy config
    ├── tailwind.config.js   # Tailwind setup
    ├── index.html           # HTML entry point
    └── src/
        ├── main.tsx         # React entry point
        ├── App.tsx          # Root component (auth gate)
        ├── index.css        # Tailwind directives
        ├── types/index.ts   # Frontend TypeScript types
        ├── api/client.ts    # API wrappers + SSE stream consumer
        └── components/
            ├── Login.tsx        # Auth form (login + register)
            ├── Chat.tsx         # Main chat UI
            ├── MessageBubble.tsx # Individual message component
            ├── ToolCallLog.tsx  # Collapsible tool call panel
            ├── TypingIndicator.tsx # Animated dots indicator
            └── Toast.tsx        # Non-blocking error toasts
```

---

## Tech Decisions

**Llama 3.3 70B via Groq (OpenAI-compatible function calling)** — Groq's free-tier inference for Llama 3.3 70B exposes an OpenAI-compatible function-calling API, which lets the agent loop be provider-agnostic — swapping to Anthropic or OpenAI is mostly renaming a handful of fields. Llama 3.3 70B is plenty capable for structured tool-calling workflows like this one.

**ReAct pattern** — Rather than a single prompt, the agent alternates between reasoning (text) and acting (tool calls) in a loop. This dramatically reduces hallucination because the model must fetch real data before stating facts like order status or amounts.

**Server-Sent Events (SSE)** — One-way streaming from server to client. Simpler than WebSockets for this use case (client sends a single message, server streams back tool call events + the final response), with native browser support and no extra libraries.

**Prisma + PostgreSQL** — Prisma's schema-first approach gives type-safe DB access with zero hand-written SQL. Migrations are versioned and reproducible. PostgreSQL provides ACID transactions needed for the atomic `issue_refund` operation, plus a `UNIQUE` constraint on `Refund.orderId` that serializes concurrent refund attempts at the database level.

**Express + TypeScript** — Lightweight, well-understood framework. TypeScript catches shape mismatches between layers (routes ↔ agent ↔ tools) at compile time.

**React + Vite + Tailwind** — Fast HMR development loop. Tailwind eliminates the CSS maintenance overhead for a focused UI. No state management library needed — React `useState` suffices for a single-screen chat app.

**JWT (stateless auth)** — Tokens are signed and verified entirely in memory; no session store required. The 7-day expiry balances convenience with security for a demo app.

---

## License

MIT — see [LICENSE](LICENSE) for full text.
