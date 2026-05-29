# 02 — Architecture

> **Document purpose:** Describe *how* AIU CMS is built — the components, their
> responsibilities, the technology choices, and the cross-cutting concerns (security,
> performance, observability).

---

## 1. Architectural style

AIU CMS is a **modular monolith** built on **Next.js 15 (App Router)**. A single
deployable application serves three surfaces:

1. **Public site** — server-rendered (SSR/ISR) pages for published content.
2. **Admin** — authenticated dashboard (React Server Components + client islands).
3. **API** — REST + GraphQL endpoints and webhooks under `/api`.

Heavy or asynchronous work (AI batch jobs, scheduled publishing, webhook processing,
email) is offloaded to a **worker** process using **BullMQ** on **Redis**.

> Why a modular monolith? It maximizes delivery speed for v1 while keeping clear module
> boundaries (`ai`, `billing`, `db`, `ui`) so services can be extracted later if needed.

---

## 2. Component diagram (C4 — Level 2)

```mermaid
flowchart TB
  subgraph Client["Browser"]
    UI[Admin UI + Public Site<br/>React 19 / Tailwind / shadcn-ui<br/>next-themes dark-light]
  end

  subgraph App["Next.js 15 Application"]
    direction TB
    RSC[Server Components & Routing]
    REST[REST API /api/v1]
    GQL[GraphQL /api/graphql]
    WH[Webhooks /api/webhooks/xendit]
    AUTH[Auth.js v5 + RBAC]
    subgraph Modules["Domain Modules"]
      CMS[CMS module<br/>content, media, taxonomy]
      AICORE[AI module<br/>router, skills, metering]
      BILL[Billing module<br/>wallet, ledger, Xendit]
      LOGS[Audit & Logging]
    end
  end

  subgraph Worker["Worker (BullMQ)"]
    JOBS[Jobs: AI batch, schedule publish,<br/>webhook retries, email, reconcile]
  end

  subgraph Data["Stateful Services"]
    PG[(PostgreSQL 16<br/>+ optional pgvector)]
    REDIS[(Redis<br/>cache / queue / rate-limit)]
    OBJ[(S3-compatible<br/>media storage)]
  end

  subgraph External["External Services"]
    GEM[(Gemini)]
    GRQ[(Groq)]
    CRB[(Cerebras)]
    SUM[(Sumopod)]
    XEN[(Xendit)]
    SMTP[(Email/SMTP)]
  end

  UI -->|HTTPS| RSC
  UI --> REST
  UI --> GQL
  RSC --> AUTH
  REST --> AUTH
  GQL --> AUTH

  CMS --> PG
  AICORE --> PG
  BILL --> PG
  LOGS --> PG
  AICORE --> REDIS
  App --> REDIS
  CMS --> OBJ

  AICORE --> GEM & GRQ & CRB & SUM
  BILL --> XEN
  XEN -. webhook .-> WH
  WH --> BILL
  Worker --> PG
  Worker --> REDIS
  Worker --> SMTP
  JOBS --> AICORE
```

---

## 3. Module responsibilities

| Module | Responsibility | Key collaborators |
|--------|----------------|-------------------|
| **Auth & RBAC** | Sessions, login (credentials/OAuth), permission checks, API keys | All modules |
| **CMS** | Content CRUD, revisions, media, taxonomies, menus, rendering, search, SEO | DB, Storage |
| **AI** | Provider routing, skill execution, prompt assembly, streaming, token metering | Providers, Billing, Memory |
| **Memory** | Brand voice, glossary, RAG retrieval/embeddings | DB (pgvector), AI |
| **Billing** | Wallet, ledger, packages, Xendit invoices, webhook crediting, reconciliation | Xendit, DB |
| **Logging/Audit** | Structured app logs, audit trail, AI request logs | DB, Sentry/OTel |
| **Jobs** | Async/scheduled tasks | Redis/BullMQ, all modules |

---

## 4. Technology choices (with rationale)

### 4.1 Frontend & application

- **Next.js 15 / React 19 / TypeScript** — unified SSR + API; RSC reduces client JS.
- **Tailwind CSS + shadcn/ui** — accessible primitives, design tokens, theming.
- **next-themes** — `dark` / `light` / `system` with no flash; persisted preference.
- **TipTap (ProseMirror)** — structured content with inline AI actions and JSON storage.
- **TanStack Query** — client data fetching/caching for interactive admin views.
- **Zod** — runtime validation shared across API boundaries.

### 4.2 Backend & data

- **PostgreSQL 16** — relational integrity (critical for billing) + JSONB for flexible content.
- **Prisma ORM** — type-safe schema, migrations, and queries.
- **pgvector** (optional) — embeddings for RAG memory without a separate datastore.
- **Redis** — sessions cache, rate limiting, and the BullMQ job queue.
- **BullMQ** — reliable background jobs with retries/backoff.

### 4.3 AI

- **Vercel AI SDK** — provider adapters, streaming, tool-calling, and a uniform API.
- **OpenAI-compatible abstraction** — Gemini, Groq, Cerebras, and Sumopod all speak the
  OpenAI chat-completions style, so one interface drives all four. See [`08-ai-providers.md`](./08-ai-providers.md).

### 4.4 Payments

- **Xendit** (`xendit-node`) — Indonesia-first channels via the hosted **Invoice API** +
  **webhooks**. See [`09-billing-xendit.md`](./09-billing-xendit.md).

### 4.5 Storage & email

- **S3-compatible** (AWS S3 / Cloudflare R2 / MinIO) — media uploads and variants.
- **SMTP / transactional email** — receipts, alerts, notifications.

---

## 5. Request lifecycles

### 5.1 Public page render (cache-first)

```mermaid
sequenceDiagram
  autonumber
  participant V as Visitor
  participant N as Next.js (SSR/ISR)
  participant C as Redis cache
  participant DB as PostgreSQL
  V->>N: GET /blog/my-post
  N->>C: lookup rendered/ISR cache
  alt cache hit
    C-->>N: cached HTML/data
  else miss
    N->>DB: fetch published content + SEO
    DB-->>N: content
    N->>C: store (revalidate window)
  end
  N-->>V: HTML (themed, SEO tags)
```

### 5.2 Authenticated admin action

```mermaid
sequenceDiagram
  autonumber
  participant U as User (Editor)
  participant N as Next.js (RSC/API)
  participant A as Auth.js + RBAC
  participant DB as PostgreSQL
  participant L as Audit log
  U->>N: Action (e.g., publish post)
  N->>A: validate session + permission
  A-->>N: allowed
  N->>DB: mutate (transaction)
  N->>L: append audit entry
  DB-->>N: ok
  N-->>U: result (optimistic UI confirmed)
```

> AI and billing lifecycles are detailed in [`04-flows.md`](./04-flows.md).

---

## 6. Security architecture

| Concern | Approach |
|---------|----------|
| **AuthN** | Auth.js v5; credentials (Argon2id hashes) + optional OAuth; secure, httpOnly cookies |
| **AuthZ** | RBAC: role → permissions matrix; server-side checks on every mutation; API keys scoped |
| **Secrets** | Provider/Xendit keys in env or secret manager; never sent to the browser |
| **Input** | Zod validation on all inputs; output encoding; sanitized rich text (allowlist) |
| **CSRF/XSS** | SameSite cookies, CSRF tokens for form posts, CSP headers, HTML sanitization |
| **Webhooks** | Verify Xendit callback token/signature; idempotency keys; replay protection |
| **Rate limiting** | Redis-backed limits per IP/user/route, stricter for AI + auth |
| **PII** | Optional redaction before sending to providers; provider allowlist; configurable retention |
| **Transport** | HTTPS only; HSTS; TLS termination at proxy/load balancer |
| **Audit** | Append-only audit log for sensitive actions (publish, role change, billing) |

Trust boundaries:

```mermaid
flowchart LR
  subgraph Public["Untrusted: Internet"]
    visitor([Visitor]); attacker([Threat])
  end
  subgraph Edge["Edge: Proxy/WAF/TLS"]
    proxy[Reverse proxy + rate limit]
  end
  subgraph Trusted["Trusted: App + Data"]
    app[Next.js app]; db[(PostgreSQL)]; redis[(Redis)]
  end
  subgraph Vendors["Third parties (egress only)"]
    providers[(AI providers)]; xendit[(Xendit)]
  end
  visitor --> proxy --> app
  attacker -. blocked .-> proxy
  app --> db
  app --> redis
  app --> providers
  app --> xendit
```

---

## 7. Performance & scalability

- **Public site**: ISR + Redis caching; CDN in front of static assets and HTML.
- **Admin**: RSC streaming; pagination + cursor queries; indexes on hot paths (see [`03-data-model.md`](./03-data-model.md)).
- **AI**: stream tokens to reduce perceived latency; route "fast" skills to Groq; batch
  long jobs to Cerebras via the worker; per-model concurrency limits + circuit breakers.
- **Scale-out**: stateless app + worker behind a load balancer; scale workers independently;
  Postgres read replicas and connection pooling (PgBouncer) when needed.
- **Backpressure**: BullMQ rate limiters and queue concurrency caps protect providers and DB.

---

## 8. Observability

| Signal | Tool | What we capture |
|--------|------|-----------------|
| **Logs** | `pino` (JSON) | Structured app logs with request IDs and user/workspace context |
| **Audit** | DB table | Sensitive actions, immutable |
| **AI request logs** | DB + logs | Provider, model, tokens, latency, cost, status (prompt/PII redactable) |
| **Errors** | Sentry | Exceptions with breadcrumbs and release tags |
| **Tracing** | OpenTelemetry | Spans across request → DB → provider → response |
| **Metrics** | OTel/Prometheus | Latency, error rate, queue depth, token spend, webhook lag |
| **Health** | `/api/health` | Liveness/readiness for DB, Redis, storage |

---

## 9. Configuration & environments

- **Environments**: `local` → `staging` → `production`.
- **Config source**: environment variables (12-factor), validated at boot with Zod.
- **Feature flags**: simple DB/env flags for risky features (RAG, new providers).
- **Model registry**: provider/model definitions, multipliers, and limits stored in DB so
  models can be added/disabled without redeploys.

See [`10-setup.md`](./10-setup.md) for the full environment variable reference.

---

## 10. Folder structure (target implementation)

```text
apps/web/
├── app/
│   ├── (public)/            # public themed site (SSR/ISR)
│   ├── (admin)/             # authenticated dashboard
│   └── api/                 # REST, GraphQL, webhooks
├── components/              # UI (shadcn/ui based)
├── lib/                     # shared utils, auth, rate-limit
└── styles/
packages/
├── db/                      # Prisma schema, migrations, seed
├── ai/                      # providers, router, skills, metering, memory
├── billing/                 # wallet, ledger, Xendit client, webhooks
└── ui/                      # design system / shared components
infra/                       # docker, compose, IaC, CI/CD
worker/                      # BullMQ processors
```

---

## 11. Cross-cutting decisions summary

- **Idempotency** everywhere money/credits move (ledger entries keyed by external id).
- **Transactions** wrap multi-row mutations (publish, credit/debit).
- **Soft deletes** for content (trash → restore); hard delete via retention jobs.
- **Versioning** of content (revisions) and of the public API (`/api/v1`).
- **Config-driven AI** so provider changes don't require code changes.

---

## Changelog

- **v0.1** — Initial architecture: modules, diagrams, security, performance, observability.
