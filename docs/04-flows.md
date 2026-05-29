# 04 — Flows (Sequence & Process Diagrams)

> **Document purpose:** Show the end-to-end behavior of the most important journeys as
> sequence and state diagrams. These complement the architecture (components) and data
> model (storage) docs.

---

## Index of flows

1. [Sign-up & onboarding (with starter grant)](#1-sign-up--onboarding)
2. [Authoring: create → AI assist → publish](#2-authoring-create--ai-assist--publish)
3. [AI skill execution with token metering](#3-ai-skill-execution-with-token-metering)
4. [Provider routing & fallback](#4-provider-routing--fallback)
5. [Token top-up via Xendit](#5-token-top-up-via-xendit)
6. [Xendit webhook → wallet credit (idempotent)](#6-xendit-webhook--wallet-credit)
7. [Scheduled publishing](#7-scheduled-publishing)
8. [Comment moderation with AI assist](#8-comment-moderation-with-ai-assist)
9. [Payment status state machine](#9-payment-status-state-machine)
10. [Content status state machine](#10-content-status-state-machine)
11. [Reconciliation job](#11-reconciliation-job)

---

## 1. Sign-up & onboarding

```mermaid
sequenceDiagram
  autonumber
  participant U as New User
  participant App as AIU CMS
  participant DB as PostgreSQL
  participant Mail as Email
  U->>App: Register (email, password)
  App->>DB: create user + workspace + default Owner role
  App->>DB: create wallet
  App->>DB: ledger grant (+50,000 credits, reason=signup_grant, idem=signup:{wallet})
  App->>Mail: send verification email
  App-->>U: redirect to onboarding (theme pick, site name)
  U->>App: verify email
  App->>DB: mark user active
  App-->>U: dashboard (balance visible)
```

---

## 2. Authoring: create → AI assist → publish

```mermaid
sequenceDiagram
  autonumber
  participant E as Editor (browser)
  participant App as Next.js
  participant AI as AI module
  participant DB as PostgreSQL
  E->>App: New post (autosave draft)
  App->>DB: insert post(status=draft) + revision(autosave)
  E->>App: Select text → "Rewrite for SEO"
  App->>AI: run skill(rewrite_seo, text, params)
  Note over AI: see Flow 3 (metering) & Flow 4 (routing)
  AI-->>App: streamed suggestion
  App-->>E: inline diff (accept/reject)
  E->>App: Accept → save
  App->>DB: update content_json + new revision
  E->>App: Publish
  App->>DB: status=published, published_at=now (transaction)
  App->>DB: audit_log(post.publish)
  App-->>E: published; public URL ready (ISR revalidate)
```

---

## 3. AI skill execution with token metering

This is the core metered path. Credits are checked **before** and debited **after** the call.

```mermaid
sequenceDiagram
  autonumber
  participant E as Editor
  participant App as AI module
  participant W as Wallet/Ledger
  participant P as Provider (via abstraction)
  participant DB as PostgreSQL

  E->>App: invoke skill (skillKey, input, modelOverride?)
  App->>W: check balance >= estimated_cost
  alt insufficient balance
    W-->>App: too low
    App-->>E: blocked → prompt to top up (see Flow 5)
  else ok
    App->>App: assemble prompt (template + memory + input)
    App->>P: chat.completions (stream=true)
    P-->>App: stream tokens + usage(prompt, completion)
    App-->>E: stream into editor
    App->>App: credits = normalize(usage, model.multiplier)
    App->>W: debit credits (idempotency_key = ai_request.id)
    App->>DB: insert ai_request(success, tokens, credits, latency)
    W-->>App: balance_after
    App-->>E: done (show credits used + new balance)
  end
```

> **Estimation vs. actual:** Before the call we estimate cost from input length and the
> skill's `max_output_tokens`. After the call we debit the **actual** normalized credits
> from provider-reported usage. If usage is missing, we fall back to a tokenizer estimate.

---

## 4. Provider routing & fallback

```mermaid
flowchart TD
  start([Skill invoked]) --> pick{Model resolved?}
  pick -->|override| use[Use chosen model]
  pick -->|default| def[Use skill.default_model]
  use --> call[Call provider]
  def --> call
  call --> ok{Success?}
  ok -->|yes| done([Return result + usage])
  ok -->|rate-limited / 5xx / timeout| cb{Circuit open?}
  cb -->|yes| nextp[Select next provider in fallback chain]
  cb -->|no| retry[Retry with backoff x N]
  retry --> ok2{Success?}
  ok2 -->|yes| done
  ok2 -->|no| nextp
  nextp --> any{Fallback available?}
  any -->|yes| call
  any -->|no| fail([Return error; no debit; log ai_request=error])
```

**Routing policy (configurable):**

| Skill class | Primary | Fallback order |
|-------------|---------|----------------|
| Fast/interactive (chat, continue, title ideas) | Groq | Gemini → Cerebras → Sumopod |
| Quality/reasoning (SEO, outline, rewrite) | Gemini | Cerebras → Groq → Sumopod |
| Long-form/batch (summarize big docs) | Cerebras | Gemini → Groq → Sumopod |
| Private/regional | Sumopod | Gemini → Groq |

---

## 5. Token top-up via Xendit

```mermaid
sequenceDiagram
  autonumber
  participant U as User
  participant App as Billing module
  participant X as Xendit
  participant DB as PostgreSQL
  U->>App: choose package (or custom amount)
  App->>DB: create payment(status=pending, external_id, credits, amount)
  App->>X: create Invoice(external_id, amount, payer, channels)
  X-->>App: invoice_id + invoice_url
  App->>DB: save invoice_id + invoice_url
  App-->>U: redirect to Xendit hosted page
  U->>X: pay (VA / e-wallet / QRIS / card / retail)
  Note over X,App: settlement confirmed asynchronously via webhook (Flow 6)
  U-->>App: returns to success/return URL (status may still be pending)
  App-->>U: "Processing payment…" (polls payment status)
```

---

## 6. Xendit webhook → wallet credit

The **authoritative** crediting path. Idempotent and signature-verified.

```mermaid
sequenceDiagram
  autonumber
  participant X as Xendit
  participant WH as /api/webhooks/xendit
  participant DB as PostgreSQL
  participant W as Wallet/Ledger
  participant Mail as Email
  X->>WH: POST callback (invoice paid)
  WH->>WH: verify callback token / signature
  alt invalid signature
    WH-->>X: 401 (ignored, logged)
  else valid
    WH->>DB: upsert webhook_event(external_id) -- dedupe
    alt already processed
      WH-->>X: 200 (idempotent no-op)
    else new
      WH->>DB: find payment by external_id/invoice_id
      WH->>DB: payment.status = paid, paid_at
      WH->>W: credit(credits, idempotency_key = "xendit:{invoice_id}")
      W->>DB: ledger_entry(credit) + wallet.balance += credits
      WH->>DB: audit_log(wallet.topup)
      WH->>Mail: send receipt + balance
      WH-->>X: 200 OK
    end
  end
```

**Idempotency guarantees**

- `webhook_event.external_id` is unique → duplicate callbacks are no-ops.
- `ledger_entry.idempotency_key = "xendit:{invoice_id}"` → wallet credited at most once.
- Retries from Xendit are safe; the reconciliation job (Flow 11) catches any gaps.

---

## 7. Scheduled publishing

```mermaid
sequenceDiagram
  autonumber
  participant Cron as Scheduler (BullMQ repeat)
  participant Q as Queue
  participant Wk as Worker
  participant DB as PostgreSQL
  Cron->>Q: enqueue "publish-due" (every minute)
  Q->>Wk: process job
  Wk->>DB: select posts where status=scheduled and scheduled_for <= now
  loop each due post
    Wk->>DB: status=published, published_at=now
    Wk->>DB: audit_log(post.publish, actor=system)
    Wk->>Wk: trigger ISR revalidate + webhooks(content.published)
  end
  Wk-->>Q: complete
```

---

## 8. Comment moderation with AI assist

```mermaid
sequenceDiagram
  autonumber
  participant V as Visitor
  participant App as CMS
  participant AI as AI module
  participant DB as PostgreSQL
  V->>App: submit comment
  App->>DB: insert comment(status=pending)
  App->>AI: skill(moderate_comment, body)
  AI-->>App: {label: spam|toxic|ok, score}
  alt clearly spam/toxic
    App->>DB: status=spam
  else ok
    App->>DB: status=approved (if auto-approve enabled) else pending
  end
  App-->>V: "Comment received"
  Note over App: moderators see queue with AI labels to confirm
```

---

## 9. Payment status state machine

```mermaid
stateDiagram-v2
  [*] --> pending: invoice created
  pending --> paid: webhook (paid) verified
  pending --> expired: invoice expiry / webhook(expired)
  pending --> failed: webhook(failed)
  paid --> refunded: manual/refund flow
  expired --> [*]
  failed --> [*]
  refunded --> [*]
  paid --> [*]
  note right of paid
    Exactly one credit ledger entry
    keyed by xendit invoice id
  end note
```

---

## 10. Content status state machine

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> review: submit for review
  review --> draft: request changes
  review --> scheduled: approve + set date
  draft --> scheduled: schedule
  scheduled --> published: time reached (worker)
  draft --> published: publish now
  review --> published: approve + publish
  published --> archived: archive
  published --> draft: unpublish
  draft --> trash
  published --> trash
  archived --> trash
  trash --> draft: restore
  trash --> [*]: purge after retention
```

---

## 11. Reconciliation job

Runs nightly to guarantee money/credit integrity.

```mermaid
flowchart TD
  start([Nightly job]) --> a[Recompute each wallet balance = sum of ledger]
  a --> b{balance == cached?}
  b -->|yes| c[OK]
  b -->|no| d[Flag + alert operator; write adjustment if rule allows]
  c --> e[Fetch Xendit invoices in window]
  d --> e
  e --> f{paid invoice without credit ledger?}
  f -->|yes| g[Replay credit idempotently + alert]
  f -->|no| h[OK]
  g --> done([Report: mismatches, replays, totals])
  h --> done
```

---

## Changelog

- **v0.1** — Initial flows: onboarding, authoring, AI metering, routing/fallback, top-up,
  webhook crediting, scheduling, moderation, state machines, reconciliation.
