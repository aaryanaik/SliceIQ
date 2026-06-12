# SliceIQ — Customer Support Agent

A full-stack AI customer support agent for a pizza delivery company. Powered by Claude claude-sonnet-4-6 using the ReAct (Reason + Act) prompting pattern, with a streaming React chat UI, JWT authentication, and a PostgreSQL database.

---

## Prerequisites

| Requirement | Version |
|---|---|
| Node.js | v18 or higher |
| PostgreSQL | v14 or higher |
| Anthropic API key | Any valid `sk-ant-...` key |

---

## Setup Instructions

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd sliceiq
```

### 2. Copy environment variables and fill in values

```bash
cp .env.example backend/.env
```

Open `backend/.env` and fill in:
- `DATABASE_URL` — your PostgreSQL connection string
- `ANTHROPIC_API_KEY` — your key from [console.anthropic.com](https://console.anthropic.com)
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
├── README.md                # This file
├── CODEBASE_GUIDE.md        # Deep annotated walkthrough of every file
│
├── backend/
│   ├── package.json         # Backend dependencies + scripts
│   ├── tsconfig.json        # TypeScript config
│   ├── prisma/
│   │   ├── schema.prisma    # Database schema (Customer, Order, Refund, etc.)
│   │   └── seed.ts          # Test data seeder
│   └── src/
│       ├── index.ts         # Express app entry point
│       ├── types/index.ts   # Shared TypeScript types
│       ├── agent/
│       │   ├── tools.ts     # 6 tool functions (DB operations)
│       │   └── react-loop.ts # Claude ReAct loop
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

**Claude claude-sonnet-4-6 via `@anthropic-ai/sdk`** — The most capable mid-tier Claude model balances quality and speed for conversational support. The official SDK handles retries, streaming, and type safety out of the box.

**ReAct pattern** — Rather than a single prompt, the agent alternates between reasoning (text) and acting (tool calls) in a loop. This dramatically reduces hallucination because the model must fetch real data before stating facts like order status or amounts.

**Server-Sent Events (SSE)** — One-way streaming from server to client. Simpler than WebSockets for this use case (client sends a single message, server streams back tool call events + the final response), with native browser support and no extra libraries.

**Prisma + PostgreSQL** — Prisma's schema-first approach gives type-safe DB access with zero hand-written SQL. Migrations are versioned and reproducible. PostgreSQL provides ACID transactions needed for the atomic `issue_refund` operation.

**Express + TypeScript** — Lightweight, well-understood framework. TypeScript catches shape mismatches between layers (routes ↔ agent ↔ tools) at compile time.

**React + Vite + Tailwind** — Fast HMR development loop. Tailwind eliminates the CSS maintenance overhead for a focused UI. No state management library needed — React `useState` suffices for a single-screen chat app.

**JWT (stateless auth)** — Tokens are signed and verified entirely in memory; no session store required. The 7-day expiry balances convenience with security for a demo app.
