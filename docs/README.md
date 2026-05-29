# AIU CMS — Documentation

> **AIU CMS** is an open, WordPress-like Content Management System with first-class
> AI (LLM) capabilities and a SaaS-style token billing model. It lets teams create,
> manage, and publish content while using multiple AI providers — **Google Gemini**,
> **Groq**, **Cerebras**, and a **custom Sumopod** endpoint — to draft, rewrite,
> translate, summarize, and optimize content. Usage is metered in **AI tokens**, and
> users **top up** their balance through **Xendit** payments.

This `docs/` folder is the single source of truth (the "blueprint") for the project:
its vision, architecture, data model, flows, and operational runbooks.

---

## How to read this documentation

Read top-to-bottom for a full picture, or jump to the document that matches your role.

| # | Document | What it covers | Primary audience |
|---|----------|----------------|------------------|
| — | [`README.md`](./README.md) | This index | Everyone |
| 00 | [`00-project-brief.md`](./00-project-brief.md) | The "why": problem, vision, goals, personas, success metrics | Founders, PMs |
| 01 | [`01-masterplan.md`](./01-masterplan.md) | The "what" + roadmap: full feature catalog, monetization, milestones, risks | Founders, PMs, Leads |
| 02 | [`02-architecture.md`](./02-architecture.md) | The "how": system architecture, components, tech stack, security | Architects, Engineers |
| 03 | [`03-data-model.md`](./03-data-model.md) | Entity-relationship diagram, tables, indexes, retention | Backend Engineers, DBAs |
| 04 | [`04-flows.md`](./04-flows.md) | End-to-end sequence/flow diagrams (auth, publish, AI, billing) | Engineers, QA |
| 05 | [`05-use-cases.md`](./05-use-cases.md) | Actor/use-case catalog, user stories, acceptance criteria | PMs, QA, Engineers |
| 06 | [`06-skills.md`](./06-skills.md) | AI "skills" catalog (prompt-engineered capabilities) + team skill matrix | AI Engineers |
| 07 | [`07-memory.md`](./07-memory.md) | Memory & context layer (RAG, conversation memory, brand voice) | AI Engineers |
| 08 | [`08-ai-providers.md`](./08-ai-providers.md) | Provider abstraction, model routing, token accounting | AI/Backend Engineers |
| 09 | [`09-billing-xendit.md`](./09-billing-xendit.md) | Token economy, Xendit integration, webhooks, reconciliation | Backend Engineers |
| 10 | [`10-setup.md`](./10-setup.md) | Local development setup, environment variables, seed data | All Engineers |
| 11 | [`11-deployment.md`](./11-deployment.md) | Production deployment (Docker, VPS, Cloud), CI/CD, observability | DevOps/SRE |

> **Diagrams**: All diagrams use [Mermaid](https://mermaid.js.org/), which renders
> natively on GitHub. If a diagram does not render, view the file on GitHub or use a
> Mermaid-aware Markdown viewer.

---

## Product at a glance

```mermaid
mindmap
  root((AIU CMS))
    Content
      Posts and Pages
      Block and Rich-text editor
      Media library
      Categories and Tags
      Menus
      Revisions
    AI
      Multi-provider routing
      Gemini
      Groq
      Cerebras
      Sumopod custom
      AI skills (write, rewrite, SEO, translate)
      Token metering
    SaaS Billing
      Token wallet
      Xendit top-up
      Invoices and receipts
      Usage analytics
    Platform
      Roles and permissions
      Themes (dark/light)
      Plugins and hooks
      Settings
      Audit logs
      REST and GraphQL API
```

---

## Tech stack (summary)

| Layer | Choice | Notes |
|-------|--------|-------|
| Framework | **Next.js 15 (App Router)** + React 19 + TypeScript | Full-stack; SSR/ISR for public site, RSC for admin |
| UI | **Tailwind CSS** + **shadcn/ui** + `next-themes` | Built-in **dark/light** mode + design tokens |
| Editor | **TipTap** (ProseMirror) | Block + rich-text editing with AI inline actions |
| Database | **PostgreSQL 16** + **Prisma ORM** | Relational core + JSONB for flexible content |
| Cache/Queue | **Redis** + **BullMQ** | Sessions, rate limits, background jobs |
| Auth | **Auth.js (NextAuth v5)** | Credentials + OAuth, RBAC, sessions |
| AI | **Vercel AI SDK** + provider adapters | Unifies Gemini/Groq/Cerebras/Sumopod (OpenAI-compatible) |
| Payments | **Xendit** (`xendit-node`) | Invoice API, VA, e-wallet, QRIS + webhooks |
| Storage | **S3-compatible** (AWS S3 / Cloudflare R2 / MinIO) | Media library and uploads |
| Observability | **pino** logs + DB audit log + **Sentry** + OpenTelemetry | Structured logging, tracing, errors |
| Deploy | **Docker** + Compose; Vercel / VPS / Kubernetes options | See deployment doc |

---

## Repository layout (target)

The documentation describes the intended application. When implementation begins,
the repository is expected to follow this layout:

```text
aiu-cms/
├── docs/                  # ← you are here (blueprint & runbooks)
├── apps/
│   └── web/               # Next.js app (admin + public site + API routes)
├── packages/
│   ├── db/                # Prisma schema, migrations, seed
│   ├── ai/                # Provider abstraction, skills, token metering
│   ├── billing/           # Xendit client, wallet, webhooks
│   └── ui/                # Shared UI components / design system
├── infra/                 # Docker, compose, IaC, CI/CD
└── README.md
```

> Note: the application code is **not** included in this initial documentation drop.
> These docs define the plan so implementation can proceed in well-scoped increments.

---

## Status & conventions

- **Status**: Blueprint / pre-implementation.
- **Versioning**: Docs are versioned with the repository. Material changes should be
  noted in each document's _Changelog_ section.
- **Language**: Documentation is written in English with Indonesian-friendly examples
  (currency in IDR, Xendit channels for Indonesia).
- **Source attribution**: External API behavior referenced in these docs links to the
  relevant provider documentation. Content was rephrased for compliance with licensing
  restrictions.
