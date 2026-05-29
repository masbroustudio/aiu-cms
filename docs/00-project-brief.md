# 00 — Project Brief

> **Document purpose:** Capture the *why* behind AIU CMS — the problem, the vision,
> the target users, what we will and won't build first, and how we measure success.

---

## 1. Summary

**AIU CMS** is a self-hostable, WordPress-like content management system enhanced with
multiple AI language models. Content teams use it to plan, draft, edit, optimize, and
publish content. AI assistance is available everywhere it matters (editor, bulk tools,
SEO, translation), powered by four interchangeable providers:

- **Google Gemini** — primary generative model (multimodal, strong reasoning).
- **Groq** — ultra-low-latency inference for fast drafting and chat.
- **Cerebras** — high-throughput inference for long-form and batch jobs.
- **Sumopod (custom)** — a configurable OpenAI-compatible endpoint for private/regional models.

Because AI inference costs money, AIU CMS runs as a **SaaS**: every AI action consumes
**tokens** from a per-account **wallet**. Users **top up** their wallet through
**Xendit** (Indonesia-first payments: Virtual Account, e-wallet, QRIS, cards, retail outlets).

---

## 2. Problem statement

Traditional CMS platforms (e.g., WordPress) are excellent at managing content but treat
AI as a bolt-on plugin. That leads to three pains:

1. **Fragmented AI** — every plugin integrates one model with its own billing, keys, and UX.
2. **Opaque cost** — teams cannot see or control how much AI they consume.
3. **Vendor lock-in** — switching models means re-wiring the whole editor.

**AIU CMS** solves this by making **multi-provider AI a native, metered, first-class
capability** with transparent token accounting and a clean provider abstraction, while
preserving the familiar, complete CMS experience teams already expect.

---

## 3. Vision

> *A content platform where switching AI models is a dropdown, the cost of every word
> is visible, and topping up takes 30 seconds — without leaving the editor.*

AIU CMS aims to be the **"AI-native WordPress"**: open, extensible, and operator-friendly,
with a SaaS billing layer that makes it viable to run for individuals, agencies, and SMBs.

---

## 4. Goals and non-goals

### 4.1 Goals (v1)

- A **complete CMS**: posts, pages, media, taxonomies, menus, revisions, comments, roles,
  settings, search, and a public rendered site.
- **Dark/Light mode** with a polished, accessible admin UI.
- **Multi-provider AI** with per-model routing and graceful fallback.
- A library of **AI skills** (write, rewrite, summarize, SEO, translate, alt-text, etc.).
- **Token wallet + metering**: every AI call debits tokens; balances and history are visible.
- **Xendit top-up** with invoices, receipts, and webhook-driven crediting.
- **Audit logs** and structured application logs.
- **REST + GraphQL API** for headless usage.

### 4.2 Non-goals (v1)

- Building our own foundation models (we consume provider APIs only).
- A public plugin marketplace (we ship a plugin/hook *system*, not a marketplace).
- Multi-currency billing beyond IDR + a USD display option (kept simple in v1).
- Native mobile apps (responsive web only in v1).
- Fine-tuning/training pipelines (RAG and prompt-engineering only in v1).

---

## 5. Target users (personas)

| Persona | Role | Needs | Key AIU CMS features |
|---------|------|-------|----------------------|
| **Nadia** | Solo content creator / blogger | Write faster, rank on search, low cost | AI writing skills, SEO assistant, pay-as-you-go tokens |
| **Raka** | Agency editor (manages clients) | Multiple sites, team roles, predictable spend | RBAC, workspaces, usage analytics, wallet caps |
| **Sari** | Marketing lead at an SMB | Consistent brand voice, translations, scheduling | Brand-voice memory, translation skill, scheduling |
| **Budi** | Developer / integrator | Headless content, custom providers | REST/GraphQL API, custom Sumopod provider, webhooks |
| **Admin/Operator** | Platform owner | Reliability, cost control, compliance | Audit logs, observability, provider keys, rate limits |

---

## 6. Value proposition

- **For creators:** Write and optimize content with the best model for the job, paying
  only for what you use.
- **For agencies:** Control spend per client, manage teams with roles, and keep an audit trail.
- **For developers:** A clean, OpenAI-compatible provider layer and a documented API.
- **For operators:** Predictable infrastructure, transparent costs, and Indonesia-ready payments.

---

## 7. Scope overview (v1 feature pillars)

```mermaid
flowchart LR
  subgraph CMS["CMS Core"]
    A1[Posts & Pages]
    A2[Media Library]
    A3[Taxonomies & Menus]
    A4[Revisions & Scheduling]
    A5[Comments & Moderation]
    A6[Roles & Permissions]
    A7[Themes: Dark/Light]
    A8[Settings & Plugins]
  end
  subgraph AI["AI Layer"]
    B1[Provider Routing]
    B2[Skills Library]
    B3[Token Metering]
    B4[Memory / RAG]
  end
  subgraph SAAS["SaaS Billing"]
    C1[Token Wallet]
    C2[Xendit Top-up]
    C3[Invoices & Receipts]
    C4[Usage Analytics]
  end
  CMS --> AI --> SAAS
```

---

## 8. Success metrics (KPIs)

| Category | Metric | v1 Target |
|----------|--------|-----------|
| Activation | % of new accounts that publish 1 post in 7 days | ≥ 40% |
| AI adoption | % of posts using ≥ 1 AI skill | ≥ 60% |
| Monetization | % of active accounts that top up at least once | ≥ 15% |
| Reliability | Core CMS API availability | ≥ 99.9% |
| Latency | p95 AI "fast" response (Groq) | < 2.5s first token |
| Cost integrity | Billing/usage reconciliation mismatch | < 0.1% |
| Quality | Editor crash-free sessions | ≥ 99.5% |

---

## 9. Constraints and assumptions

- **Indonesia-first payments** via Xendit; IDR is the primary settlement currency.
- AI providers are consumed via their **OpenAI-compatible** or official SDK endpoints.
- The operator supplies provider API keys; per-account "bring your own key" is a v2 option.
- Self-hostable with Docker; managed cloud is supported but optional.
- Data residency and PII handling must be configurable for compliance.

---

## 10. High-level risks (see masterplan for mitigations)

- **Provider drift** — model names/pricing change frequently → strong abstraction + config-driven models.
- **Token-cost mismatch** — provider token accounting differs → normalize and reconcile.
- **Payment edge cases** — webhook retries, partial payments, expiry → idempotent ledger.
- **Abuse/cost runaway** — prompt floods → rate limits, wallet caps, quotas.

---

## 11. Glossary

| Term | Meaning |
|------|---------|
| **Skill** | A packaged, prompt-engineered AI capability (e.g., "Rewrite for SEO"). |
| **Token** | The internal billing unit consumed by AI actions (normalized across providers). |
| **Wallet** | A per-account balance of tokens. |
| **Top-up** | A purchase that credits the wallet, paid via Xendit. |
| **Provider** | An AI vendor (Gemini, Groq, Cerebras, Sumopod). |
| **Ledger** | Append-only record of all token credits/debits. |
| **Workspace** | A tenant boundary (an account that owns sites, users, and a wallet). |

---

## Changelog

- **v0.1** — Initial project brief.
