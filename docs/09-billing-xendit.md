# 09 — Billing & Xendit Integration

> **Document purpose:** Specify the SaaS money flow — the token wallet, the append-only
> ledger, top-up packages, and the **Xendit** integration (invoice creation, payment
> channels, webhooks, idempotency, and reconciliation).

> **Note:** Verify exact endpoints, field names, and channel availability against the
> current [Xendit docs](https://docs.xendit.co/) and the [`xendit-node` SDK](https://github.com/xendit/xendit-node).
> Content was rephrased for compliance with licensing restrictions.

---

## 1. Money model overview

```mermaid
flowchart LR
  pkg[Token package / custom amount] --> pay[Payment - Xendit invoice]
  pay -->|paid webhook| credit[Ledger credit]
  credit --> wallet[(Wallet balance)]
  ai[AI usage] --> debit[Ledger debit]
  debit --> wallet
  wallet --> view[Usage & invoices dashboard]
```

- The **wallet** holds AIU credits per workspace.
- The **ledger** is the append-only source of truth; `wallet.balance` is a cached sum.
- **Top-ups** credit; **AI usage** debits. Everything is idempotent and auditable.

See data shapes in [`03-data-model.md`](./03-data-model.md) (§6 Billing).

---

## 2. Why Xendit Invoice API

Xendit's hosted **Invoice** gives one integration that exposes many Indonesian channels —
Virtual Accounts (BCA, Mandiri, BRI, BNI, BSI, Permata), e-wallets (OVO, DANA, LinkAja,
ShopeePay), **QRIS**, cards, and retail outlets (Alfamart/Indomaret) — with a hosted
payment page and **webhook** notifications. This is the fastest, PCI-safe path for v1.

> Direct VA/e-wallet/QRIS APIs can be adopted later for a fully embedded checkout; the
> ledger/webhook design here already accommodates that.

---

## 3. Top-up sequence (create → pay → credit)

```mermaid
sequenceDiagram
  autonumber
  participant U as User (Owner/Admin)
  participant App as Billing module
  participant DB as PostgreSQL
  participant X as Xendit
  participant WH as Webhook handler
  participant W as Wallet/Ledger
  participant Mail as Email

  U->>App: Select package (or custom amount)
  App->>App: validate min/max, permission billing:topup
  App->>DB: payment(status=pending, external_id, credits, amount, currency=IDR)
  App->>X: POST /v2/invoices {external_id, amount, payer_email, success/failure URLs}
  X-->>App: {id, invoice_url, status: PENDING}
  App->>DB: save xendit_invoice_id + invoice_url
  App-->>U: redirect to invoice_url (hosted)
  U->>X: pay via chosen channel
  X-->>WH: POST webhook (invoice paid) + callback token
  WH->>W: credit wallet (idempotent) [see §5]
  WH-->>X: 200 OK
  W->>Mail: receipt + new balance
  U-->>App: returns to success URL; UI polls payment.status
```

---

## 4. Creating an invoice (shape)

Request (illustrative fields):

```jsonc
// POST https://api.xendit.co/v2/invoices   (Basic auth: SECRET_KEY as username)
{
  "external_id": "topup_{workspaceId}_{ulid}",   // our unique reference
  "amount": 50000,                                 // IDR
  "currency": "IDR",
  "payer_email": "owner@example.com",
  "description": "AIU CMS top-up: Starter (500,000 credits)",
  "success_redirect_url": "https://app.example.com/billing/success?ref={external_id}",
  "failure_redirect_url": "https://app.example.com/billing/failed?ref={external_id}",
  "invoice_duration": 86400,                       // seconds until expiry
  "metadata": { "workspaceId": "...", "credits": 500000, "packageId": "..." }
}
```

Response (relevant fields): `id`, `invoice_url`, `status` (`PENDING`), `expiry_date`.

We persist `id` → `payment.xendit_invoice_id` and `invoice_url`. The `external_id` is our
correlation key; `metadata.credits` is the amount to grant on success.

---

## 5. Webhook handling (authoritative crediting)

The webhook is the **only** place a top-up credits the wallet. It must be idempotent and
verified.

```mermaid
flowchart TD
  recv[POST /api/webhooks/xendit] --> verify{Valid callback token / signature?}
  verify -->|no| reject[401 + log; ignore]
  verify -->|yes| dedupe{webhook_event.external_id seen?}
  dedupe -->|yes| noop[200 OK - idempotent no-op]
  dedupe -->|no| store[Insert webhook_event - received]
  store --> match[Find payment by external_id / invoice id]
  match --> status{event = paid?}
  status -->|paid| credit[Set payment.paid + credit ledger\nidem key = xendit:invoice_id]
  status -->|expired/failed| mark[Set payment.expired/failed]
  credit --> notify[Email receipt + audit log]
  mark --> done[200 OK]
  notify --> done
```

### Verification
- Validate the Xendit **callback token** (header) against the configured
  `XENDIT_CALLBACK_TOKEN`; reject mismatches. For APIs that sign payloads, verify the
  signature too.

### Idempotency (two layers)
1. `webhook_event.external_id` **unique** → duplicate deliveries become no-ops.
2. `ledger_entry.idempotency_key = "xendit:{invoice_id}"` **unique** → wallet credited
   at most once even across retries/races.

### Crediting (transaction)

```text
BEGIN;
  UPDATE payment SET status='paid', paid_at=now, raw_callback=:payload WHERE id=:id;
  INSERT INTO ledger_entry(type='credit', amount=:credits, reason='topup',
     ref_type='payment', ref_id=:paymentId, idempotency_key='xendit:'||:invoiceId,
     balance_after = wallet.balance + :credits);
  UPDATE wallet SET balance = balance + :credits;
  INSERT INTO audit_log(action='wallet.topup', ...);
COMMIT;
```

> Always return `200` quickly for received-and-recognized events (even no-ops) so Xendit
> stops retrying; do heavy work asynchronously if needed.

---

## 6. Debiting for AI usage

AI debits are covered in [`08-ai-providers.md`](./08-ai-providers.md) §5 and
[`04-flows.md`](./04-flows.md) Flow 3:

- Pre-check balance before the call (block if insufficient — no partial charge).
- Debit the **actual** normalized credits after success, keyed by `ai_request.id`.
- Failures/blocked calls are not charged (still logged).

---

## 7. Packages, pricing & quotas

- **Packages** (`token_package`): operator-defined credits + price (default IDR). Custom
  amounts allowed within min/max.
- **Signup grant**: optional one-time free credits (`reason=signup_grant`).
- **Quotas/caps**: per-workspace `monthly_cap` and per-request max tokens; `auto-stop` at
  zero balance; `low_balance_threshold` triggers alerts.
- **Coupons/credits**: optional promotional grants via `adjustment`/`grant` ledger entries.

Illustrative packages (configure per operator):

| Package | Credits | Price (IDR) |
|---------|---------|-------------|
| Free (signup) | 50,000 | 0 |
| Starter | 500,000 | 50,000 |
| Pro | 3,000,000 | 250,000 |
| Scale | 15,000,000 | 1,000,000 |

---

## 8. Invoices, receipts & tax

- Generate a downloadable **invoice/receipt** per paid payment (PDF/HTML) with workspace
  details, package, amount, currency, timestamp, and Xendit reference.
- **Tax (PPN)** fields are supported on the invoice template; automation level is an open
  question in [`01-masterplan.md`](./01-masterplan.md) §9.
- Receipts are emailed on successful crediting and listed in the billing dashboard.

---

## 9. Reconciliation & integrity

A nightly job (see [`04-flows.md`](./04-flows.md) Flow 11) guarantees correctness:

1. **Balance check**: `wallet.balance == SUM(ledger_entry.amount)`; flag/alert mismatches.
2. **Payment sweep**: list Xendit invoices in a window; for any **paid** invoice lacking a
   credit ledger entry, **replay** the credit idempotently and alert.
3. **Stale pending**: expire local `pending` payments past their `expiry_date`.
4. **Report**: mismatches, replays, totals → operator dashboard.

A manual **"replay webhook"** tool lets operators reprocess a specific invoice safely
(idempotency protects against double credit).

---

## 10. Refunds & adjustments

- **Refund**: if a payment is refunded, record a `refund` ledger entry (negative) and set
  `payment.status='refunded'`; never mutate the original credit entry.
- **Manual adjustment**: support `adjustment` entries (positive/negative) with a reason and
  audit trail (admin-only, permission-gated).

---

## 11. Configuration (env)

```bash
# Xendit
XENDIT_SECRET_KEY=xnd_production_or_development_...
XENDIT_CALLBACK_TOKEN=...           # verify on every webhook
XENDIT_WEBHOOK_URL=https://app.example.com/api/webhooks/xendit  # set in Xendit dashboard
BILLING_CURRENCY=IDR
BILLING_MIN_TOPUP=10000
BILLING_MAX_TOPUP=10000000
SIGNUP_FREE_CREDITS=50000
```

- Use **development** keys + Xendit test channels in non-production.
- Set the **webhook URL** in the Xendit dashboard to the deployed handler.

---

## 12. Testing the billing flow

| Test | How |
|------|-----|
| Create invoice | Use dev key; assert `invoice_url` + persisted `payment(pending)` |
| Paid webhook | Simulate Xendit callback (with valid token) → assert single credit + balance |
| Duplicate webhook | Send same callback twice → assert no second ledger entry |
| Expired invoice | Trigger expiry → assert `payment.expired`, no credit |
| Insufficient balance | Run AI with low balance → assert blocked, no debit |
| Reconciliation | Seed a paid-without-credit case → assert job replays once |

---

## Changelog

- **v0.1** — Initial billing model, Xendit invoice/webhook integration, idempotency,
  reconciliation, refunds/adjustments, configuration, and tests.
