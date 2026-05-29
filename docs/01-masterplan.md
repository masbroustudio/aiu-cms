# 01 — Masterplan / Blueprint

> **Document purpose:** The authoritative *what we are building* — the full feature
> catalog, monetization model, release milestones, and risk register. This is the
> blueprint the rest of the docs elaborate on.

---

## 1. Product principles

1. **CMS first, AI native.** The CMS must be complete and pleasant on its own; AI augments it.
2. **Provider-agnostic.** Any OpenAI-compatible model can be plugged in; no lock-in.
3. **Every token visible.** Usage and cost are always transparent to the user.
4. **Safe by default.** RBAC, audit logs, rate limits, idempotent billing.
5. **Operator-friendly.** Self-hostable, observable, and configurable.
6. **Extensible.** A hook/plugin system and a documented API.

---

## 2. Feature catalog

### 2.1 CMS Core (WordPress-parity and beyond)

| Area | Features |
|------|----------|
| **Content types** | Posts, Pages, custom content types (config-driven), JSONB custom fields |
| **Editor** | TipTap block + rich-text editor, slash commands, drag-drop blocks, embeds, code blocks, tables, inline **AI actions** |
| **Media** | Media library, drag-drop upload, image variants/thumbnails, S3-compatible storage, **AI alt-text**, focal point |
| **Taxonomies** | Categories, Tags, custom taxonomies, hierarchical terms |
| **Navigation** | Menu builder (drag-drop), nested menus, menu locations |
| **Publishing** | Draft → Review → Scheduled → Published, **scheduling** (cron/queue), unpublish/archive |
| **Revisions** | Full revision history, diff view, restore, autosave |
| **Comments** | Threaded comments, moderation queue, spam flags, **AI moderation assist** |
| **Search** | PostgreSQL full-text (default), optional Meilisearch; admin + public search |
| **SEO** | Meta title/description, OpenGraph, sitemap.xml, robots.txt, canonical, schema.org, **AI SEO assistant** |
| **i18n** | UI localization (en/id), multi-language content, **AI translation** |
| **Themes** | **Dark / Light / System** mode, design tokens, themeable public site, custom CSS |
| **Roles** | Owner, Admin, Editor, Author, Contributor, Viewer + custom roles (RBAC) |
| **Settings** | Site identity, reading/writing, media, permalinks, integrations, AI defaults |
| **Plugins/Hooks** | Server + client hook system (actions/filters), extension registration |
| **API** | REST + GraphQL, API keys, webhooks (content events) |
| **Logs** | **Audit logs** (who did what), structured **application logs**, AI request logs, billing ledger |
| **Notifications** | In-app + email (transactional), low-balance alerts |
| **Import/Export** | WordPress WXR import, Markdown import/export, JSON backup |

### 2.2 AI Layer

| Area | Features |
|------|----------|
| **Providers** | Gemini, Groq, Cerebras, Sumopod (custom). Per-skill default + override |
| **Routing** | Model routing by skill, latency, and cost; automatic fallback on error/rate-limit |
| **Skills** | Write, Continue, Rewrite, Summarize, Expand, Change tone, SEO meta, Title ideas, Outline, Translate, Alt-text, Comment moderation, Tag suggestions (see [`06-skills.md`](./06-skills.md)) |
| **Chat** | A docked "AI Assistant" chat with content context |
| **Memory** | Brand-voice profiles, glossary/term memory, optional RAG over the site's own content (see [`07-memory.md`](./07-memory.md)) |
| **Streaming** | Token streaming into the editor |
| **Guardrails** | Prompt templates, output limits, content-safety filters, PII redaction option |
| **Metering** | Token accounting per request, normalized across providers |

### 2.3 SaaS Billing

| Area | Features |
|------|----------|
| **Wallet** | Per-workspace token balance, append-only ledger |
| **Top-up** | Token packages (e.g., Starter/Pro/Scale) + custom amounts |
| **Payments** | Xendit Invoice (hosted) + channels: VA (BCA/Mandiri/BRI/BNI/BSI/Permata), e-wallet (OVO/DANA/LinkAja/ShopeePay), QRIS, cards, retail (Alfamart/Indomaret) |
| **Webhooks** | Xendit callbacks credit the wallet idempotently |
| **Invoices** | Downloadable invoices/receipts, tax (PPN) fields |
| **Quotas** | Per-workspace spend caps, low-balance alerts, auto-stop at zero |
| **Analytics** | Usage by skill/model/user, cost trends, exportable reports |
| **Promo** | Coupons/credits, free starter tokens on signup (config) |

---

## 3. Token economy & pricing model

AIU CMS bills in **internal tokens** (decoupled from provider tokens to allow margin and
provider switching).

### 3.1 Definitions

- **Provider tokens** — raw prompt+completion tokens reported by each provider.
- **AIU credits (tokens)** — the wallet currency the user buys and spends.
- **Multiplier** — per-model factor converting provider tokens → AIU credits (covers cost + margin).

```text
aiu_credits_charged = ceil( (provider_prompt_tokens * in_rate
                            + provider_completion_tokens * out_rate)
                            * model_multiplier )
```

### 3.2 Example package design (illustrative; configure per operator)

| Package | AIU credits | Price (IDR) | Notes |
|---------|-------------|-------------|-------|
| Free (signup) | 50,000 | 0 | One-time starter grant |
| Starter | 500,000 | 50,000 | Pay-as-you-go |
| Pro | 3,000,000 | 250,000 | ~17% bonus |
| Scale | 15,000,000 | 1,000,000 | ~25% bonus |
| Custom | any | computed | Min/max enforced |

> Prices are illustrative. Operators set packages, multipliers, and currency in Settings.
> See [`09-billing-xendit.md`](./09-billing-xendit.md) for the full money flow.

### 3.3 Cost-control levers

- Per-workspace **monthly cap** and **per-request max tokens**.
- **Low-balance** threshold alerts (in-app + email).
- **Auto-stop** AI actions at zero balance with a clear top-up prompt.
- Per-role permission to spend tokens.

---

## 4. System context (C4 — Level 1)

```mermaid
flowchart TB
  user([Content Creator / Editor])
  admin([Operator / Admin])
  dev([Developer / Integrator])

  subgraph AIUCMS["AIU CMS"]
    app[Web App: Admin + Public Site + API]
  end

  gemini[(Google Gemini API)]
  groq[(Groq API)]
  cerebras[(Cerebras API)]
  sumopod[(Sumopod custom API)]
  xendit[(Xendit Payments)]
  storage[(S3-compatible Storage)]
  email[(Email / SMTP)]

  user --> app
  admin --> app
  dev --> app

  app --> gemini
  app --> groq
  app --> cerebras
  app --> sumopod
  app --> xendit
  app --> storage
  app --> email
  xendit -. webhook .-> app
```

Detailed component view is in [`02-architecture.md`](./02-architecture.md).

---

## 5. Release plan / milestones

A phased plan that ships value early and de-risks billing and AI.

```mermaid
gantt
  title AIU CMS Roadmap (indicative)
  dateFormat  YYYY-MM-DD
  axisFormat  %b
  section M0 Foundations
  Repo, CI, DB schema, Auth, RBAC        :m0, 2026-06-01, 30d
  section M1 CMS Core
  Editor, Posts/Pages, Media, Taxonomies :m1, after m0, 45d
  Revisions, Scheduling, Public site     :m1b, after m1, 20d
  section M2 AI Layer
  Provider abstraction + token metering  :m2, after m1b, 25d
  Skills library + inline editor actions :m2b, after m2, 20d
  section M3 SaaS Billing
  Wallet + ledger                        :m3, after m2b, 15d
  Xendit top-up + webhooks + invoices    :m3b, after m3, 20d
  section M4 Hardening
  Logs, analytics, observability, docs   :m4, after m3b, 20d
  Beta launch                            :milestone, after m4, 0d
```

### Milestone exit criteria

| Milestone | Definition of done |
|-----------|--------------------|
| **M0** | Auth + RBAC working; CI green; migrations run; seed data |
| **M1** | Create/edit/publish posts & pages; media uploads; public site renders; revisions |
| **M2** | At least 6 skills working across all 4 providers; token metering accurate; fallback works |
| **M3** | Top-up via Xendit (sandbox) credits wallet via webhook; invoices generated; reconciliation report |
| **M4** | Audit + app logs; usage analytics; Sentry/OTel wired; load test passed; docs complete |

---

## 6. Architecture decision records (ADRs, condensed)

| ID | Decision | Rationale | Alternatives considered |
|----|----------|-----------|--------------------------|
| ADR-001 | **Next.js 15 full-stack** | One codebase for admin, public site, and API; RSC + ISR | Separate React SPA + NestJS API |
| ADR-002 | **PostgreSQL + Prisma** | Relational integrity for billing + JSONB for flexible content | MySQL, MongoDB |
| ADR-003 | **OpenAI-compatible provider abstraction** | All four providers expose OpenAI-style chat APIs → one interface | Per-provider SDK branching |
| ADR-004 | **Vercel AI SDK** | Streaming, tool-calling, provider adapters out of the box | LangChain, custom fetch layer |
| ADR-005 | **Xendit Invoice API** | Fastest path to all Indonesian channels with hosted pages + webhooks | Direct VA/e-wallet APIs, Midtrans |
| ADR-006 | **Internal token currency** | Decouples billing from provider pricing; enables margin & switching | Bill raw provider tokens |
| ADR-007 | **BullMQ + Redis jobs** | Reliable async for AI batch, scheduling, webhook processing | DB-polling cron, serverless cron only |
| ADR-008 | **Append-only ledger** | Auditable, reconcilable money/credits | Mutable balance column only |
| ADR-009 | **shadcn/ui + next-themes** | Accessible components + first-class dark/light | MUI, Chakra |

> Full ADR detail and trade-offs live in [`02-architecture.md`](./02-architecture.md).

---

## 7. Risk register

| ID | Risk | Likelihood | Impact | Mitigation |
|----|------|-----------|--------|------------|
| R1 | Provider model/pricing changes | High | Med | Config-driven model registry; multipliers in DB; alerts on unknown models |
| R2 | Token accounting mismatch across providers | Med | High | Normalize via usage fields; estimate when missing; reconcile nightly |
| R3 | Xendit webhook missed/duplicated | Med | High | Idempotency keys; signature verify; reconciliation job; manual replay tool |
| R4 | Runaway AI cost / abuse | Med | High | Rate limits, wallet caps, per-request max, auto-stop at zero |
| R5 | Editor data loss | Low | High | Autosave + revisions + optimistic concurrency |
| R6 | PII leakage to providers | Med | High | Optional PII redaction; data-processing config; provider allowlist |
| R7 | Vendor outage | Med | Med | Automatic fallback provider; circuit breaker; cached skills |
| R8 | Self-host misconfiguration | Med | Med | Sensible defaults; setup validation; health checks |

---

## 8. Compliance & policy considerations

- **Payments**: follow Xendit's webhook verification and PCI-safe hosted flows; never store raw card data.
- **Data**: configurable retention for AI request logs; redaction option; export/delete (GDPR/UU PDP-friendly).
- **Content safety**: provider safety settings + optional moderation skill on user-generated content.
- **Auditability**: append-only audit + billing ledgers.

---

## 9. Open questions (to resolve during build)

1. Multi-tenancy depth: one workspace per account (v1) vs. multiple workspaces (v2)?
2. "Bring your own provider key" per workspace — v1 or v2?
3. RAG storage: `pgvector` in the same Postgres vs. a dedicated vector DB?
4. Tax handling (PPN) automation level for invoices.
5. Plugin distribution: in-repo only vs. external packages.

---

## Changelog

- **v0.1** — Initial masterplan with feature catalog, token economy, roadmap, ADRs, and risks.
