# 03 — Data Model & Data Diagram

> **Document purpose:** Define the persistent data — the entity-relationship diagram,
> table descriptions, key indexes, and data lifecycle/retention. PostgreSQL 16 + Prisma.

---

## 1. Domain overview

The schema is organized into five domains:

1. **Identity & access** — workspaces, users, roles, sessions, API keys.
2. **Content** — posts/pages, revisions, media, taxonomies, menus, comments.
3. **AI** — providers, models, skills, AI requests (usage), memory/embeddings.
4. **Billing** — wallets, ledger entries, token packages, payments/invoices.
5. **Platform** — settings, audit logs, app logs, webhook events, notifications.

> **Multi-tenancy:** A **Workspace** is the tenant boundary. Almost every row carries a
> `workspaceId` for isolation. v1 assumes one workspace per account; the model already
> supports many.

---

## 2. Entity-Relationship Diagram (core)

```mermaid
erDiagram
  WORKSPACE ||--o{ USER_WORKSPACE : has
  USER ||--o{ USER_WORKSPACE : member_of
  WORKSPACE ||--o{ ROLE : defines
  USER_WORKSPACE }o--|| ROLE : assigned

  WORKSPACE ||--o{ POST : owns
  USER ||--o{ POST : authors
  POST ||--o{ REVISION : has
  POST }o--o{ TERM : tagged_with
  TAXONOMY ||--o{ TERM : groups
  POST ||--o{ COMMENT : receives
  WORKSPACE ||--o{ MEDIA : stores
  POST }o--o{ MEDIA : embeds
  WORKSPACE ||--o{ MENU : has
  MENU ||--o{ MENU_ITEM : contains

  WORKSPACE ||--|| WALLET : owns
  WALLET ||--o{ LEDGER_ENTRY : records
  WORKSPACE ||--o{ PAYMENT : makes
  PAYMENT ||--o| LEDGER_ENTRY : credits
  TOKEN_PACKAGE ||--o{ PAYMENT : purchased_as

  WORKSPACE ||--o{ AI_REQUEST : consumes
  USER ||--o{ AI_REQUEST : initiates
  AI_MODEL ||--o{ AI_REQUEST : served_by
  AI_PROVIDER ||--o{ AI_MODEL : offers
  SKILL ||--o{ AI_REQUEST : invoked_by
  AI_REQUEST ||--o| LEDGER_ENTRY : debits

  WORKSPACE ||--o{ MEMORY_DOC : has
  MEMORY_DOC ||--o{ MEMORY_CHUNK : split_into

  WORKSPACE ||--o{ AUDIT_LOG : tracks
  WORKSPACE ||--o{ WEBHOOK_EVENT : receives
  WORKSPACE ||--o{ SETTING : configures
  USER ||--o{ SESSION : has
  WORKSPACE ||--o{ API_KEY : issues
```

---

## 3. Identity & access

### `workspace`
The tenant. Owns content, users, a wallet, and settings.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| name | text | |
| slug | citext (unique) | |
| status | enum(active, suspended) | |
| created_at / updated_at | timestamptz | |

### `user`
A person. Belongs to one or more workspaces via `user_workspace`.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| email | citext (unique) | |
| password_hash | text | Argon2id; null if OAuth-only |
| name, avatar_url | text | |
| status | enum(active, invited, disabled) | |
| last_login_at | timestamptz | |

### `role` & `user_workspace`
RBAC mapping. `role.permissions` is a JSONB array of permission strings (e.g.,
`post:publish`, `billing:topup`, `ai:use`). `user_workspace` links a user to a workspace
with a role.

| `user_workspace` column | Type | Notes |
|--------|------|-------|
| user_id | uuid (FK) | |
| workspace_id | uuid (FK) | |
| role_id | uuid (FK) | |
| PRIMARY KEY | (user_id, workspace_id) | |

**Default roles:** Owner, Admin, Editor, Author, Contributor, Viewer.

### `session` & `api_key`
Auth.js sessions; API keys are hashed, scoped, and revocable.

---

## 4. Content

### `post`
Unified content row for posts, pages, and custom types (`type` discriminates).

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| workspace_id | uuid (FK) | tenant |
| author_id | uuid (FK → user) | |
| type | enum(post, page, custom) | |
| title | text | |
| slug | citext | unique per (workspace_id, type) |
| excerpt | text | |
| content_json | jsonb | TipTap document |
| content_html | text | rendered cache |
| status | enum(draft, review, scheduled, published, archived, trash) | |
| visibility | enum(public, private, password) | |
| password | text | nullable |
| seo | jsonb | meta title/desc, OG, canonical, schema |
| featured_media_id | uuid (FK → media) | nullable |
| published_at, scheduled_for | timestamptz | |
| created_at, updated_at, deleted_at | timestamptz | soft delete |

### `revision`
Immutable snapshots for history/diff/restore (also used by autosave).

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| post_id | uuid (FK) | |
| editor_id | uuid (FK → user) | |
| content_json | jsonb | snapshot |
| note | text | "autosave", "restore", etc. |
| created_at | timestamptz | |

### `taxonomy` & `term`
`taxonomy` defines a grouping (category, tag, or custom). `term` is a value within it,
with optional `parent_id` for hierarchy. `post_term` is the M:N join.

### `media`
Uploaded assets with variants and AI metadata.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| workspace_id | uuid (FK) | |
| storage_key | text | S3 object key |
| mime_type, size_bytes | text/bigint | |
| width, height | int | for images |
| alt_text | text | may be AI-generated |
| variants | jsonb | thumbnail/sizes |
| created_at | timestamptz | |

### `menu` & `menu_item`
Navigation builder; items reference posts, terms, or custom URLs; nested via `parent_id`
and `position`.

### `comment`
Threaded comments with moderation.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| post_id | uuid (FK) | |
| author_name, author_email | text | guests allowed |
| user_id | uuid (FK) | nullable (logged-in) |
| body | text | |
| status | enum(pending, approved, spam, trash) | AI-assisted |
| parent_id | uuid | thread |
| created_at | timestamptz | |

---

## 5. AI domain

### `ai_provider`
Configured providers.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| key | enum(gemini, groq, cerebras, sumopod) | |
| display_name | text | |
| base_url | text | OpenAI-compatible base |
| auth_ref | text | reference to secret, not the secret itself |
| enabled | bool | |

### `ai_model`
Model registry (config-driven; add models without code changes).

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| provider_id | uuid (FK) | |
| model_name | text | provider model id |
| display_name | text | |
| context_window | int | |
| in_rate, out_rate | numeric | provider price per 1M tokens (reference) |
| credit_multiplier | numeric | provider tokens → AIU credits factor |
| capabilities | jsonb | {chat, vision, json, tools} |
| enabled | bool | |

### `skill`
Packaged AI capabilities (see [`06-skills.md`](./06-skills.md)).

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| key | text (unique) | e.g., `rewrite_seo` |
| name, description | text | |
| prompt_template | text | with variables |
| default_model_id | uuid (FK → ai_model) | |
| max_output_tokens | int | |
| params_schema | jsonb | inputs (tone, language, length) |
| enabled | bool | |

### `ai_request`
One metered AI call (the usage record).

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| workspace_id | uuid (FK) | |
| user_id | uuid (FK) | |
| skill_id | uuid (FK) | nullable for raw chat |
| model_id | uuid (FK) | actual model used |
| status | enum(success, error, blocked, fallback) | |
| prompt_tokens, completion_tokens | int | from provider usage |
| credits_charged | bigint | normalized AIU credits |
| latency_ms | int | |
| request_meta, response_meta | jsonb | redactable; PII-safe |
| ledger_entry_id | uuid (FK) | the debit |
| created_at | timestamptz | |

### `memory_doc` & `memory_chunk`
RAG memory (see [`07-memory.md`](./07-memory.md)). `memory_chunk.embedding` uses
`vector` (pgvector) for similarity search.

| `memory_chunk` column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| doc_id | uuid (FK) | |
| content | text | chunk text |
| embedding | vector(1536) | pgvector; dimension per embed model |
| token_count | int | |

---

## 6. Billing domain

### `wallet`
One per workspace; `balance` is a fast-read cache derived from the ledger.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| workspace_id | uuid (FK, unique) | |
| balance | bigint | AIU credits (>= 0) |
| low_balance_threshold | bigint | alert level |
| monthly_cap | bigint | optional spend cap |
| updated_at | timestamptz | |

### `ledger_entry`
**Append-only** source of truth for all credit movements. Balance = sum of entries.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| wallet_id | uuid (FK) | |
| type | enum(credit, debit, adjustment, refund, grant) | |
| amount | bigint | signed (+credit / -debit) |
| balance_after | bigint | snapshot for audit |
| reason | enum(topup, ai_usage, signup_grant, refund, manual) | |
| ref_type | text | "payment" / "ai_request" / "manual" |
| ref_id | uuid | source row |
| idempotency_key | text (unique) | prevents double-credit |
| created_at | timestamptz | |

### `token_package`
Operator-defined top-up packages.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| name | text | |
| credits | bigint | granted on payment |
| price_amount | numeric | |
| currency | text | default IDR |
| active | bool | |

### `payment`
A top-up attempt tracked against Xendit.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| workspace_id | uuid (FK) | |
| user_id | uuid (FK) | initiator |
| package_id | uuid (FK) | nullable for custom |
| credits | bigint | to grant on success |
| amount | numeric | charged amount |
| currency | text | IDR |
| provider | text | "xendit" |
| external_id | text (unique) | our reference sent to Xendit |
| xendit_invoice_id | text | returned id |
| invoice_url | text | hosted payment page |
| channel | text | VA/e-wallet/QRIS/card/retail |
| status | enum(pending, paid, expired, failed, refunded) | |
| paid_at, expires_at | timestamptz | |
| raw_callback | jsonb | last webhook payload (redacted) |
| created_at, updated_at | timestamptz | |

---

## 7. Platform domain

### `setting`
Key/value (JSONB) configuration scoped to a workspace (or global when `workspace_id` is null).

### `audit_log`
Append-only sensitive-action trail.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| workspace_id | uuid (FK) | |
| actor_id | uuid (FK → user) | nullable (system) |
| action | text | e.g., `post.publish`, `role.update`, `wallet.topup` |
| target_type, target_id | text/uuid | |
| metadata | jsonb | before/after diff |
| ip, user_agent | text | |
| created_at | timestamptz | |

### `app_log`
Optional persisted structured logs for in-app log viewer (most logs go to stdout/Sentry).

### `webhook_event`
Inbound webhook receipts for idempotency + replay.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| source | text | "xendit" |
| event_type | text | |
| external_id | text (unique) | dedupe key |
| payload | jsonb | redacted |
| status | enum(received, processed, failed, ignored) | |
| processed_at | timestamptz | |
| created_at | timestamptz | |

### `notification`
In-app notifications (low balance, payment success, comment awaiting moderation).

---

## 8. Key indexes & constraints

| Table | Index / constraint | Why |
|-------|--------------------|-----|
| post | `(workspace_id, type, slug)` unique | slug uniqueness per type |
| post | `(workspace_id, status, published_at desc)` | public listing & admin queues |
| post | GIN on `content_json`, `seo` | flexible querying |
| revision | `(post_id, created_at desc)` | history list |
| comment | `(post_id, status, created_at)` | moderation queue |
| media | `(workspace_id, created_at desc)` | media library paging |
| ledger_entry | `idempotency_key` unique | no double credit/debit |
| ledger_entry | `(wallet_id, created_at)` | balance recompute / statements |
| payment | `external_id` unique, `xendit_invoice_id` | webhook matching |
| ai_request | `(workspace_id, created_at desc)`, `(model_id)`, `(skill_id)` | usage analytics |
| webhook_event | `external_id` unique | idempotent processing |
| memory_chunk | ivfflat/hnsw on `embedding` | vector similarity search |
| audit_log | `(workspace_id, created_at desc)` | audit browsing |

**Integrity rules**

- Wallet `balance` must always equal the signed sum of its `ledger_entry` rows
  (verified by the nightly reconciliation job).
- Every `payment` that becomes `paid` produces **exactly one** `credit` ledger entry,
  keyed by an idempotency key derived from the Xendit id.
- Every successful `ai_request` produces **exactly one** `debit` ledger entry.

---

## 9. Data lifecycle & retention

| Data | Retention | Mechanism |
|------|-----------|-----------|
| Content (trash) | 30 days then purge | scheduled job; `deleted_at` |
| Revisions | configurable (e.g., last 50 / 90 days) | pruning job |
| AI request meta (prompts) | configurable (e.g., 30–90 days); PII redactable | retention job |
| Ledger & payments | retained long-term (financial record) | never auto-deleted |
| Audit logs | 1+ year (configurable) | archive then prune |
| Webhook events | 90 days | prune after reconciliation |
| Sessions | per Auth.js expiry | automatic |

Backups: nightly logical dump of PostgreSQL + object-storage versioning. See
[`11-deployment.md`](./11-deployment.md).

---

## 10. Example Prisma sketch (illustrative)

```prisma
model LedgerEntry {
  id             String   @id @default(uuid())
  walletId       String
  wallet         Wallet   @relation(fields: [walletId], references: [id])
  type           LedgerType
  amount         BigInt          // signed
  balanceAfter   BigInt
  reason         LedgerReason
  refType        String?
  refId          String?
  idempotencyKey String   @unique
  createdAt      DateTime @default(now())

  @@index([walletId, createdAt])
}

enum LedgerType { credit debit adjustment refund grant }
enum LedgerReason { topup ai_usage signup_grant refund manual }
```

> This is a sketch to illustrate intent; the full schema lives in `packages/db` during
> implementation.

---

## Changelog

- **v0.1** — Initial data model: ERD, tables, indexes, retention, Prisma sketch.
