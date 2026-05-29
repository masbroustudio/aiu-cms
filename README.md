# AIU CMS

**AIU CMS** is an open, WordPress-like Content Management System with first-class,
multi-provider **AI (LLM)** capabilities and a SaaS-style **token billing** model.

It lets teams create, manage, and publish content while using multiple AI providers —
**Google Gemini**, **Groq**, **Cerebras**, and a **custom Sumopod** endpoint — to draft,
rewrite, translate, summarize, and optimize content. AI usage is metered in **tokens**,
and users **top up** their balance through **[Xendit](https://www.xendit.co/)** payments.

> Status: **Blueprint / pre-implementation.** This repository currently contains the
> full documentation set that defines the product, architecture, and operations. The
> application code will follow in scoped increments.

## Documentation

Start here: **[`docs/README.md`](./docs/README.md)** — the documentation index.

| Doc | Topic |
|-----|-------|
| [`docs/00-project-brief.md`](./docs/00-project-brief.md) | Problem, vision, personas, KPIs |
| [`docs/01-masterplan.md`](./docs/01-masterplan.md) | Feature catalog, token economy, roadmap, ADRs, risks |
| [`docs/02-architecture.md`](./docs/02-architecture.md) | System architecture, tech stack, security, observability |
| [`docs/03-data-model.md`](./docs/03-data-model.md) | ERD, tables, indexes, retention |
| [`docs/04-flows.md`](./docs/04-flows.md) | Sequence & state diagrams |
| [`docs/05-use-cases.md`](./docs/05-use-cases.md) | Actors, use cases, user stories |
| [`docs/06-skills.md`](./docs/06-skills.md) | AI skills catalog + team skill matrix |
| [`docs/07-memory.md`](./docs/07-memory.md) | Memory & context layer (brand voice, RAG) |
| [`docs/08-ai-providers.md`](./docs/08-ai-providers.md) | Provider abstraction, routing, token accounting |
| [`docs/09-billing-xendit.md`](./docs/09-billing-xendit.md) | Wallet, ledger, Xendit integration |
| [`docs/10-setup.md`](./docs/10-setup.md) | Local development setup |
| [`docs/11-deployment.md`](./docs/11-deployment.md) | Production deployment & operations |

## Tech stack (planned)

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS + shadcn/ui (dark/light) ·
TipTap editor · PostgreSQL 16 + Prisma (+ pgvector) · Redis + BullMQ · Auth.js v5 (RBAC) ·
Vercel AI SDK · Xendit · S3-compatible storage · pino + Sentry + OpenTelemetry.

## License

To be determined by the repository owner.
