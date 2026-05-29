# 05 — Use Cases & User Stories

> **Document purpose:** Enumerate the actors, the use cases they perform, and the user
> stories with acceptance criteria that QA and engineering can build and verify against.

---

## 1. Actors

| Actor | Description |
|-------|-------------|
| **Visitor** | Unauthenticated reader of the public site |
| **Contributor** | Can write drafts, cannot publish |
| **Author** | Can write and publish own content |
| **Editor** | Can manage all content, comments, taxonomies |
| **Admin** | Manages users, settings, billing, AI config |
| **Owner** | Full control of the workspace (billing owner) |
| **Developer** | Uses REST/GraphQL API and webhooks |
| **Operator** | Platform/infra owner (self-host) |
| **System** | Automated jobs (scheduler, webhooks, reconciliation) |
| **Xendit** | External payment provider (actor in billing flows) |
| **AI Provider** | Gemini/Groq/Cerebras/Sumopod (external actor) |

---

## 2. Use-case diagram

```mermaid
flowchart LR
  visitor([Visitor])
  contributor([Contributor])
  author([Author])
  editor([Editor])
  admin([Admin])
  owner([Owner])
  dev([Developer])

  subgraph System["AIU CMS"]
    uc1((Read published content))
    uc2((Write & edit content))
    uc3((Use AI skills))
    uc4((Publish / schedule))
    uc5((Manage media))
    uc6((Moderate comments))
    uc7((Manage taxonomies & menus))
    uc8((Manage users & roles))
    uc9((Configure AI providers))
    uc10((Top up tokens))
    uc11((View usage & invoices))
    uc12((Use REST/GraphQL API))
    uc13((Toggle dark/light theme))
    uc14((View audit & logs))
  end

  visitor --> uc1
  contributor --> uc2
  contributor --> uc3
  author --> uc2
  author --> uc3
  author --> uc4
  editor --> uc2
  editor --> uc4
  editor --> uc5
  editor --> uc6
  editor --> uc7
  admin --> uc8
  admin --> uc9
  admin --> uc11
  admin --> uc14
  owner --> uc10
  owner --> uc11
  dev --> uc12
  contributor --> uc13
```

---

## 3. Use-case specifications (key)

### UC-01 — Read published content (Visitor)
- **Goal:** View a published post/page.
- **Pre:** Content is `published` and `public`.
- **Main:** Visitor requests URL → server renders themed page with SEO tags → respects
  dark/light/system preference.
- **Alt:** Private/password content prompts for access; drafts return 404.
- **Post:** Page served (ideally from cache).

### UC-02 — Write & edit content (Contributor/Author/Editor)
- **Goal:** Create and edit a post/page in the block editor.
- **Pre:** Authenticated with `post:create`.
- **Main:** Create draft → edit blocks → autosave creates revisions → save.
- **Alt:** Concurrent edit → optimistic concurrency warning; restore from revision.
- **Post:** Draft persisted with revision history.

### UC-03 — Use an AI skill (Contributor+)
- **Goal:** Improve content using AI (e.g., rewrite, summarize, SEO).
- **Pre:** `ai:use` permission **and** sufficient wallet balance.
- **Main:** Select text/skill → AI streams suggestion → accept/reject → credits debited.
- **Alt:** Insufficient balance → blocked with top-up CTA (UC-10). Provider error →
  automatic fallback; if all fail, no debit + error shown.
- **Post:** `ai_request` recorded; wallet debited on success.

### UC-04 — Publish or schedule (Author/Editor)
- **Goal:** Make content live now or at a future time.
- **Pre:** `post:publish`.
- **Main:** Publish now → status `published`; or set date → status `scheduled` → worker
  publishes at time.
- **Post:** Audit entry; public cache revalidated; `content.published` webhook fired.

### UC-05 — Manage media (Author/Editor)
- **Goal:** Upload and reuse images/files; generate alt text.
- **Main:** Upload → variants generated → optional AI alt-text → insert into content.
- **Post:** Media stored in S3-compatible storage with metadata.

### UC-06 — Moderate comments (Editor)
- **Goal:** Approve/reject comments with AI assistance.
- **Main:** AI labels each comment (spam/toxic/ok) → moderator confirms in queue.
- **Post:** Comment status updated; audit recorded.

### UC-07 — Manage taxonomies & menus (Editor)
- **Goal:** Organize content with categories/tags and build navigation.
- **Main:** Create terms → assign to posts → drag-drop menu items.
- **Post:** Public site reflects updated navigation/taxonomy.

### UC-08 — Manage users & roles (Admin)
- **Goal:** Invite users, assign roles, revoke access.
- **Main:** Invite by email → assign role → user accepts.
- **Alt:** Disable/remove user; rotate API keys.
- **Post:** RBAC updated; audit recorded.

### UC-09 — Configure AI providers & models (Admin)
- **Goal:** Enable providers, set keys, register models, set multipliers and routing.
- **Main:** Add provider key (stored as secret reference) → enable models → set per-skill
  defaults and fallback order.
- **Post:** Model registry updated without redeploy.

### UC-10 — Top up tokens (Owner/Admin)
- **Goal:** Increase wallet balance via Xendit.
- **Pre:** `billing:topup`.
- **Main:** Choose package → Xendit invoice created → pay via channel → webhook credits
  wallet → receipt emailed.
- **Alt:** Invoice expires/fails → payment marked accordingly; user may retry.
- **Post:** Wallet credited exactly once; invoice/receipt available.

### UC-11 — View usage & invoices (Admin/Owner)
- **Goal:** Understand spend and download financial documents.
- **Main:** Dashboard shows credits used by skill/model/user, trends, low-balance alerts;
  download invoices/receipts.
- **Post:** Exportable reports (CSV/PDF).

### UC-12 — Use the API (Developer)
- **Goal:** Headless content + AI access.
- **Pre:** Valid scoped API key.
- **Main:** Call REST/GraphQL for content; subscribe to webhooks; optionally invoke AI
  skills (metered).
- **Post:** Rate-limited, audited API usage.

### UC-13 — Toggle dark/light theme (any user)
- **Goal:** Switch UI theme.
- **Main:** Toggle dark/light/system → preference persisted (no flash on reload).
- **Post:** Admin and (optionally) public site respect the theme.

### UC-14 — View audit & logs (Admin/Operator)
- **Goal:** Investigate actions and issues.
- **Main:** Browse audit log (who/what/when), AI request logs, and app logs with filters.
- **Post:** Traceability for compliance and debugging.

---

## 4. User stories with acceptance criteria (sample backlog)

> Format: **As a** _role_, **I want** _capability_, **so that** _benefit_. AC in Given/When/Then.

### Content
- **US-101 (Author)** — As an Author, I want autosave, so that I never lose work.
  - **AC:** Given I'm editing, when 5s pass after a change, then a revision is saved and a
    "Saved" indicator appears; when I reload, then my latest content is restored.
- **US-102 (Editor)** — As an Editor, I want to restore a previous revision, so that I can
  undo bad changes.
  - **AC:** Given revision history, when I pick a revision and click Restore, then content
    is replaced and a new revision "restore" is recorded.

### AI
- **US-201 (Author)** — As an Author, I want to "Rewrite for SEO" selected text, so that
  it ranks better.
  - **AC:** Given selected text and enough balance, when I run the skill, then a suggestion
    streams in, I can accept/reject, and on accept my credits decrease by the actual amount
    and the new balance shows.
  - **AC (no balance):** Given balance below estimate, when I run the skill, then it is
    blocked with a "Top up" button and **no** debit occurs.
- **US-202 (Admin)** — As an Admin, I want to switch a skill's default model, so that I can
  trade cost vs. quality.
  - **AC:** Given the AI settings, when I set a skill's default to Groq, then subsequent
    runs use Groq unless a user overrides per-request.
- **US-203 (Author)** — As an Author, I want automatic fallback when a provider is down, so
  that my work isn't interrupted.
  - **AC:** Given the primary provider returns 5xx/429, when I run a skill, then the system
    retries/falls back and the response indicates which model served it.

### Billing
- **US-301 (Owner)** — As an Owner, I want to top up with QRIS, so that I can pay quickly.
  - **AC:** Given I select a package, when I pay via QRIS, then after Xendit confirms, my
    wallet is credited once and I receive a receipt email.
- **US-302 (Owner)** — As an Owner, I want a low-balance alert, so that I can top up before
  running out.
  - **AC:** Given balance crosses the threshold, when an AI action completes, then I get an
    in-app + email alert with a top-up link.
- **US-303 (Admin)** — As an Admin, I want duplicate webhooks to be safe, so that I'm never
  double-credited.
  - **AC:** Given Xendit retries the same callback, when it's processed again, then no
    additional ledger entry is created.

### Platform
- **US-401 (any)** — As a user, I want dark mode, so that I can work comfortably at night.
  - **AC:** Given I choose dark, when I reload, then the UI stays dark with no flash and my
    choice persists across sessions.
- **US-402 (Admin)** — As an Admin, I want an audit log, so that I can see who published or
  changed roles.
  - **AC:** Given sensitive actions occur, when I open the audit log, then I see actor,
    action, target, timestamp, and IP, filterable by user/date.
- **US-403 (Developer)** — As a Developer, I want a scoped API key, so that I can integrate
  safely.
  - **AC:** Given I create an API key with `content:read`, when I call a write endpoint,
    then I get 403; when I call an allowed endpoint, then it works and is rate-limited.

---

## 5. Non-functional acceptance (cross-cutting)

| NFR | Target / criterion |
|-----|--------------------|
| Performance | p95 public page TTFB < 300ms (cached); p95 Groq first token < 2.5s |
| Reliability | Core CMS availability ≥ 99.9%; webhook processing success ≥ 99.99% (with retries) |
| Security | All mutations permission-checked; secrets never reach the client; OWASP Top 10 mitigations |
| Accessibility | WCAG 2.1 AA for admin; keyboard-navigable editor; sufficient contrast in both themes |
| Billing integrity | Reconciliation mismatch < 0.1%; zero double-credits |
| Observability | Every AI request and payment traceable via logs/audit |
| Privacy | PII redaction option before provider calls; configurable retention |

---

## 6. Traceability matrix (use case → flow → data)

| Use case | Flow(s) | Primary tables |
|----------|---------|----------------|
| UC-02 Write/edit | Flow 2 | post, revision |
| UC-03 AI skill | Flow 3, 4 | ai_request, ai_model, skill, ledger_entry |
| UC-04 Publish/schedule | Flow 2, 7, 10 | post, audit_log |
| UC-06 Moderate | Flow 8 | comment, ai_request |
| UC-10 Top up | Flow 5, 6, 9 | payment, ledger_entry, wallet, webhook_event |
| UC-11 Usage/invoices | — | ai_request, payment, ledger_entry |
| UC-14 Audit/logs | Flow 11 | audit_log, app_log, webhook_event |

---

## Changelog

- **v0.1** — Initial actors, use-case diagram, specifications, user stories with AC, NFRs,
  traceability matrix.
