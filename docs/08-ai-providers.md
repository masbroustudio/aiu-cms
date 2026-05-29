# 08 — AI Providers, Routing & Token Accounting

> **Document purpose:** Specify the provider abstraction that unifies **Gemini**, **Groq**,
> **Cerebras**, and **Sumopod**; how models are registered and routed; and how usage is
> normalized into billable AIU credits.

> **Important:** Model names and pricing change frequently. AIU CMS treats models as
> **data** (the `ai_model` registry), not code. The names below are examples to validate
> against each provider's live model list at setup time. Links are provided for verification.

---

## 1. Design principle: one interface, many providers

All four providers expose an **OpenAI-compatible** chat-completions interface, so AIU CMS
talks to them through a single adapter shape (base URL + API key + model name). This is the
core of ADR-003/ADR-004 (see [`01-masterplan.md`](./01-masterplan.md)).

```mermaid
flowchart TB
  skill[Skill / Assistant] --> abs[Provider Abstraction\nchat(model, messages, opts)]
  abs --> gem[Gemini adapter]
  abs --> grq[Groq adapter]
  abs --> crb[Cerebras adapter]
  abs --> sum[Sumopod adapter]
  gem --> gemapi[(generativelanguage.googleapis.com/v1beta/openai)]
  grq --> grqapi[(api.groq.com/openai/v1)]
  crb --> crbapi[(api.cerebras.ai/v1)]
  sum --> sumapi[(SUMOPOD_BASE_URL - configurable)]
```

Implementation uses the **Vercel AI SDK** provider adapters (or a thin OpenAI-client
wrapper) so streaming, tool-calling, and structured output work uniformly.

---

## 2. Provider reference

| Provider | OpenAI-compatible base URL | Auth | Notes |
|----------|----------------------------|------|-------|
| **Google Gemini** | `https://generativelanguage.googleapis.com/v1beta/openai/` | `GEMINI_API_KEY` | Multimodal (text/vision), strong reasoning; also has a native SDK. [Docs](https://ai.google.dev/gemini-api/docs/openai) |
| **Groq** | `https://api.groq.com/openai/v1` | `GROQ_API_KEY` | Very low latency (LPU); great for interactive skills. [Base URL](https://community.groq.com/t/what-is-the-base-url-path-for-groq-api/487) |
| **Cerebras** | `https://api.cerebras.ai/v1` | `CEREBRAS_API_KEY` | High throughput; dedicated Python/TS SDKs available. [OpenAI compat](https://inference-docs.cerebras.ai/resources/openai) |
| **Sumopod (custom)** | `SUMOPOD_BASE_URL` (operator-set) | `SUMOPOD_API_KEY` | Treated as a generic OpenAI-compatible endpoint for private/regional models |

> Content was rephrased for compliance with licensing restrictions; verify exact endpoints,
> headers, and available models in each provider's current documentation.

### Example model candidates (verify at setup)

| Provider | Example models (illustrative) |
|----------|-------------------------------|
| Gemini | `gemini-2.5-pro`, `gemini-2.5-flash`, `gemini-2.5-flash-lite` (newer previews configurable) |
| Groq | `llama-3.3-70b-versatile`, `llama-3.1-8b-instant`, `llama-4-scout`, `openai/gpt-oss-*` |
| Cerebras | `llama-3.3-70b`, `qwen-3-*`, `gpt-oss-120b` |
| Sumopod | operator-defined model id(s) |

Pull the live list via each provider's `GET /models` endpoint during onboarding and store
results in `ai_model`.

---

## 3. The abstraction contract

A single function signature drives all providers:

```ts
type ChatRequest = {
  model: ModelRef            // resolved from registry (provider + model_name)
  messages: ChatMessage[]    // system/user/assistant
  stream?: boolean
  temperature?: number
  maxOutputTokens?: number
  responseFormat?: 'text' | { json: JSONSchema }   // structured output
  tools?: ToolDef[]          // optional tool-calling
  signal?: AbortSignal       // cancellation/timeout
}

type ChatResult = {
  text: string
  usage: { promptTokens: number; completionTokens: number; totalTokens: number }
  modelUsed: ModelRef        // may differ from requested (fallback)
  finishReason: string
}
```

- **Streaming**: yields text deltas; final event carries `usage`.
- **Cancellation**: `AbortSignal` cancels in-flight requests (editor close, timeout).
- **Normalization**: each adapter maps provider-specific fields into `ChatResult`.

---

## 4. Model registry & routing

### 4.1 Registry (`ai_model`)
Each model stores: `provider_id`, `model_name`, `context_window`, reference price
(`in_rate`/`out_rate` per 1M tokens), `credit_multiplier`, `capabilities`, and `enabled`.
Admins manage this in the UI (UC-09).

### 4.2 Resolution order

```mermaid
flowchart TD
  start([Skill invoked]) --> ov{Per-request\noverride?}
  ov -->|yes & allowed| m1[Use override model]
  ov -->|no| sd{Skill default set?}
  sd -->|yes| m2[Use skill.default_model]
  sd -->|no| wd[Use workspace default model]
  m1 --> chk[Check enabled + capability fit]
  m2 --> chk
  wd --> chk
  chk -->|ok| run[Run with fallback chain]
  chk -->|model disabled / missing capability| pickfb[Pick first eligible fallback]
  pickfb --> run
```

### 4.3 Fallback chain
Configured per skill class (see [`04-flows.md`](./04-flows.md) §4). On `429`/`5xx`/timeout,
the abstraction retries with backoff, then advances to the next provider. A **circuit
breaker** per provider avoids hammering an unhealthy endpoint.

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: errors > threshold in window
  Open --> HalfOpen: cooldown elapsed
  HalfOpen --> Closed: trial success
  HalfOpen --> Open: trial fails
  note right of Open
    Requests skip this provider
    and use the next in chain
  end note
```

---

## 5. Token accounting & normalization

The wallet bills in **AIU credits**, derived from provider-reported usage and the model's
multiplier (see [`01-masterplan.md`](./01-masterplan.md) §3).

```text
credits = ceil( (promptTokens * in_rate + completionTokens * out_rate) * credit_multiplier )
```

```mermaid
sequenceDiagram
  autonumber
  participant Abs as Abstraction
  participant Prov as Provider
  participant Meter as Metering
  participant Led as Ledger
  Abs->>Prov: chat (stream)
  Prov-->>Abs: deltas ... + usage{prompt, completion}
  Abs->>Meter: usage + model rates + multiplier
  alt usage missing
    Meter->>Meter: estimate via tokenizer (prompt) + counted output
  end
  Meter->>Led: debit(credits, idem=ai_request.id)
  Led-->>Meter: balance_after
  Meter-->>Abs: credits_charged
```

**Rules**

- **Pre-check**: estimate cost (input length + skill `max_output_tokens`) and verify balance
  *before* calling. Block if insufficient (no partial charges).
- **Post-debit**: charge **actual** normalized credits from provider `usage`.
- **Missing usage**: if a provider omits `usage`, estimate with a tokenizer for the prompt
  and count streamed output tokens.
- **Idempotency**: debit keyed by `ai_request.id` so retries never double-charge.
- **Errors**: failed/blocked requests are **not** charged; they are still logged.

---

## 6. Configuration (env)

```bash
# Gemini
GEMINI_API_KEY=...
GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/

# Groq
GROQ_API_KEY=...
GROQ_BASE_URL=https://api.groq.com/openai/v1

# Cerebras
CEREBRAS_API_KEY=...
CEREBRAS_BASE_URL=https://api.cerebras.ai/v1

# Sumopod (custom OpenAI-compatible)
SUMOPOD_API_KEY=...
SUMOPOD_BASE_URL=https://<your-sumopod-endpoint>/v1
SUMOPOD_DEFAULT_MODEL=<model-id>

# Embeddings (for RAG memory)
EMBEDDING_PROVIDER=gemini      # or groq/cerebras/sumopod/openai-compatible
EMBEDDING_MODEL=<embedding-model-id>
```

A provider is **enabled** only when its key is present and `ai_provider.enabled = true`.
Disabled providers are skipped in routing/fallback.

---

## 7. Reliability & limits

| Concern | Approach |
|---------|----------|
| Timeouts | Per-request timeout via `AbortSignal`; configurable per skill |
| Retries | Exponential backoff on 429/5xx, capped attempts |
| Circuit breaker | Per provider; opens on error spikes, half-open trial recovery |
| Concurrency | Per-provider concurrency caps (BullMQ + semaphore) to respect rate limits |
| Rate limiting | Per workspace/user (Redis) to prevent floods and cost runaway |
| Caching | Optional cache for deterministic skills (same input + model → cached output) |
| Cancellation | Abort streams on editor close/navigation |

---

## 8. Safety & privacy at the provider boundary

- **Safety settings** enabled where the provider supports them.
- **PII redaction** (optional) scrubs sensitive data before egress (see [`07-memory.md`](./07-memory.md)).
- **Provider allowlist** lets operators restrict which providers may receive content.
- **Logging**: prompts/responses are redactable; only metadata (tokens, latency, model) is
  retained when full-text logging is disabled.

---

## 9. Testing providers

- **Smoke test** per provider on key save: a 1-token "ping" chat to validate auth + base URL.
- **Model discovery**: call `GET /models` and reconcile with the registry.
- **Eval harness**: run skill golden sets (see [`06-skills.md`](./06-skills.md)) before
  switching a default model.
- **Fallback drill**: simulate 429/5xx to confirm the chain and circuit breaker behave.

---

## Changelog

- **v0.1** — Initial provider abstraction, registry/routing, normalization/metering, config,
  reliability, safety, and testing.
