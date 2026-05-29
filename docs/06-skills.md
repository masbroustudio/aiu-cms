# 06 — Skills

> **Document purpose:** Define what an AI "skill" is in AIU CMS, catalog the built-in
> skills, specify their prompt contracts and parameters, and document how new skills are
> added. A short **team skill matrix** is included at the end for delivery planning.

There are two senses of "skills" in this project:

1. **Product/AI skills** — the packaged AI capabilities users invoke (the bulk of this doc).
2. **Team skills** — the human competencies needed to build it (section 8).

---

## 1. What is a skill?

A **skill** is a reusable, prompt-engineered AI capability with a stable contract:

```text
Skill = {
  key,                # stable identifier, e.g. "rewrite_seo"
  inputs,             # validated parameters (Zod/JSON schema)
  prompt_template,    # system + user template with variables
  default_model,      # from the model registry (provider + model)
  fallback_chain,     # ordered providers/models if default fails
  output_contract,    # text | structured JSON (schema)
  limits,             # max_output_tokens, temperature, timeout
  guardrails          # safety, PII handling, length caps
}
```

Skills are **config-driven** (stored in the `skill` table) so they can be edited and new
ones added without code changes. They are executed by the AI module through the provider
abstraction (see [`08-ai-providers.md`](./08-ai-providers.md)) and every execution is
**metered** (see [`04-flows.md`](./04-flows.md), Flow 3).

```mermaid
flowchart LR
  inp[Inputs + selection] --> tmpl[Render prompt_template]
  mem[(Memory: brand voice,\nglossary, RAG)] --> tmpl
  tmpl --> route[Resolve model + fallback]
  route --> call[Provider call - streaming]
  call --> parse[Validate output contract]
  parse --> meter[Meter tokens -> debit credits]
  meter --> out[Return to editor]
```

---

## 2. Skill catalog (built-in)

| Key | Name | Input | Output | Default class | Typical model |
|-----|------|-------|--------|---------------|---------------|
| `write_draft` | Draft from brief | topic, outline?, tone, length, language | rich text | Quality | Gemini |
| `continue_writing` | Continue | preceding text, length | text | Fast | Groq |
| `rewrite` | Rewrite | text, tone, instructions | text | Quality | Gemini |
| `rewrite_seo` | Rewrite for SEO | text, keywords, language | text | Quality | Gemini |
| `summarize` | Summarize | text/long doc, length | text/bullets | Long-form | Cerebras |
| `expand` | Expand | text, target length | text | Quality | Gemini |
| `change_tone` | Change tone | text, tone | text | Fast | Groq |
| `outline` | Generate outline | topic, audience | structured list | Quality | Gemini |
| `title_ideas` | Title ideas | topic/excerpt, count | string[] | Fast | Groq |
| `meta_description` | SEO meta description | content, ≤155 chars | string | Fast | Groq |
| `tags_suggest` | Suggest tags/categories | content, existing terms | string[] | Fast | Groq |
| `translate` | Translate | text, target_language | text | Quality | Gemini |
| `alt_text` | Image alt text | image (vision) / caption | string | Vision | Gemini |
| `moderate_comment` | Moderate comment | comment body | {label, score} | Fast | Groq |
| `proofread` | Grammar/spell fix | text, language | text + change list | Fast | Groq |
| `chat_assistant` | Docked assistant | message + content context | streamed text | Fast | Groq |

> Defaults are configurable per workspace. "Class" maps to the routing policy in
> [`04-flows.md`](./04-flows.md) §4.

---

## 3. Skill specifications (selected)

### 3.1 `rewrite_seo`

- **Purpose:** Rewrite a passage to be clearer and search-optimized for target keywords.
- **Inputs:**
  | Param | Type | Required | Notes |
  |-------|------|----------|-------|
  | `text` | string | yes | the selection |
  | `keywords` | string[] | no | target keywords |
  | `language` | string | no | defaults to content language |
  | `tone` | enum | no | neutral/professional/friendly/… |
- **Output contract:** plain text (same language), no markdown wrappers.
- **Prompt template (sketch):**
  ```text
  [system] You are an expert SEO editor for {{site_name}}. Preserve meaning and facts.
  Follow the brand voice: {{brand_voice}}. Use the glossary: {{glossary}}.
  Write in {{language}}. Naturally include keywords: {{keywords}}. Do not keyword-stuff.
  [user] Rewrite the following for clarity and SEO:
  ---
  {{text}}
  ```
- **Limits:** `max_output_tokens` ~ input×1.5, temperature 0.4, timeout 30s.
- **Guardrails:** reject if `text` > skill max input; redact PII if enabled.

### 3.2 `meta_description`

- **Output contract (structured):**
  ```json
  { "meta_description": "string (<= 155 chars)" }
  ```
- **Validation:** enforce length; truncate-with-care fallback if exceeded.

### 3.3 `moderate_comment`

- **Output contract (structured):**
  ```json
  { "label": "ok | spam | toxic", "score": 0.0, "reasons": ["..."] }
  ```
- **Use:** drives Flow 8 (comment moderation). Low temperature; deterministic.

### 3.4 `alt_text` (vision)

- **Input:** image reference (uses a vision-capable model, e.g., Gemini).
- **Output:** concise, descriptive alt text (≤125 chars) in the content language.
- **Routing note:** only models with `capabilities.vision = true` are eligible.

---

## 4. Prompt-engineering conventions

- **System prompt** carries identity, brand voice, glossary, language, and safety rules.
- **Variables** use `{{double_braces}}`; missing optional vars render empty, not "undefined".
- **Determinism** for structured skills (moderation, tags): low temperature + JSON mode.
- **Grounding**: when RAG is enabled, retrieved snippets are injected with provenance and a
  "use only the provided context for facts" instruction (see [`07-memory.md`](./07-memory.md)).
- **No leakage**: never include secrets, other tenants' data, or full system prompt in output.
- **Output discipline**: structured skills must return only JSON (validated with Zod); on
  invalid JSON, one repair retry then fail gracefully.

---

## 5. Structured output & tool-calling

For skills with machine-consumed output (meta description, tags, moderation), we request
**JSON mode / structured outputs** and validate against the skill's `params_schema`/output
schema. If the provider/model does not support strict JSON, the abstraction falls back to a
"return only JSON" instruction plus a parse-and-repair step.

```mermaid
flowchart TD
  call[Call model with JSON mode] --> ok{Valid JSON\nmatches schema?}
  ok -->|yes| done([Return parsed object])
  ok -->|no| repair[1x repair prompt: 'return valid JSON only']
  repair --> ok2{Valid now?}
  ok2 -->|yes| done
  ok2 -->|no| fail([Fail skill: error, no malformed write])
```

---

## 6. Adding a new skill

1. Insert a row in `skill` (key, name, template, default model, schema, limits).
2. (Optional) Add a UI affordance (editor menu item / slash command).
3. Set routing: choose `default_model_id` and the fallback chain.
4. Define the output contract (text or JSON schema) and guardrails.
5. Add an eval case (input → expected properties) to the skill test suite.
6. Enable the skill; it appears for roles with `ai:use`.

> No redeploy is required for prompt/template/model changes since skills are data.

---

## 7. Quality, evaluation & safety

- **Golden set**: each skill ships with example inputs and assertion-style expectations
  (e.g., "meta description ≤ 155 chars", "translation preserves entities").
- **Regression checks**: run the golden set against candidate models before changing a
  default.
- **Safety**: provider safety settings on; optional self-moderation pass for user-generated
  content; PII redaction toggle; output length caps to control cost.
- **Cost guardrails**: `max_output_tokens` per skill; per-request estimate before calling.

---

## 8. Team skill matrix (human competencies)

To deliver and operate AIU CMS, the following competencies are needed. (R = required,
N = nice-to-have.)

| Competency | Frontend | Backend | AI Eng | DevOps | QA |
|------------|:--------:|:-------:|:------:|:------:|:--:|
| Next.js 15 / React 19 / TypeScript | R | R | N | N | N |
| Tailwind + shadcn/ui + accessibility | R | N | — | — | N |
| TipTap / ProseMirror | R | N | N | — | N |
| PostgreSQL + Prisma + SQL tuning | N | R | N | N | N |
| Redis + BullMQ (queues/jobs) | — | R | N | N | — |
| Auth.js + RBAC + security (OWASP) | N | R | — | N | N |
| LLM integration (OpenAI-compatible APIs) | N | R | R | — | — |
| Prompt engineering & evals | — | N | R | — | N |
| RAG / embeddings / pgvector | — | N | R | — | — |
| Xendit / payments / ledgers | — | R | — | N | N |
| Docker / CI-CD / IaC | — | N | — | R | — |
| Observability (logs/traces/metrics) | N | N | N | R | N |
| Test automation (unit/e2e) | N | N | N | — | R |

---

## Changelog

- **v0.1** — Initial skills catalog, specs, prompt conventions, structured-output strategy,
  add-a-skill guide, evaluation/safety, and team skill matrix.
