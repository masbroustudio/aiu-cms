# 07 — Memory & Context Layer

> **Document purpose:** Define how AIU CMS gives AI *memory* and *context* — brand voice,
> glossary/terminology, conversation memory, and Retrieval-Augmented Generation (RAG) over
> the workspace's own content — plus how memory is stored, retrieved, governed, and billed.

---

## 1. Why memory?

Without memory, every AI call starts cold: generic tone, inconsistent terminology, and no
awareness of the site's existing content. AIU CMS adds a **memory layer** so AI output is:

- **On-brand** — consistent voice and style per workspace.
- **Consistent** — uses the workspace glossary and preferred terms.
- **Grounded** — can cite the site's own posts/pages via RAG instead of hallucinating.
- **Contextual** — the docked assistant remembers the current conversation.

```mermaid
flowchart LR
  subgraph Memory["Memory layer (per workspace)"]
    BV[Brand voice profile]
    GL[Glossary / term bank]
    CM[Conversation memory]
    RAG[(RAG store: docs + chunks + embeddings)]
  end
  skill[Skill execution] --> assemble[Prompt assembler]
  BV --> assemble
  GL --> assemble
  CM --> assemble
  RAG --> assemble
  assemble --> model[LLM call]
```

---

## 2. Types of memory

| Type | Scope | Lifetime | Storage | Used by |
|------|-------|----------|---------|---------|
| **Brand voice** | Workspace | Until edited | `setting` (JSONB) | All writing skills |
| **Glossary / terms** | Workspace | Until edited | `setting` / table | Writing, translation |
| **Conversation memory** | Session/thread | Short (rolling window) | Redis + optional DB | Docked chat assistant |
| **Semantic memory (RAG)** | Workspace | Synced with content | `memory_doc` + `memory_chunk` (pgvector) | Grounded skills, chat |
| **Skill defaults/preferences** | Workspace/user | Until changed | `setting` | Routing & UX |

---

## 3. Brand voice & glossary

### Brand voice profile (example)

```json
{
  "tone": ["friendly", "concise", "expert"],
  "person": "second",                 
  "avoid": ["jargon", "hype words", "ALL CAPS"],
  "reading_level": "general audience",
  "examples": ["Short, punchy sentences.", "We explain, we don't lecture."]
}
```

### Glossary / term bank (example)

```json
[
  { "term": "AIU CMS", "use": "always capitalized as 'AIU CMS'" },
  { "term": "top up", "use": "two words as verb; 'top-up' as noun" },
  { "term": "token",  "definition": "internal billing credit, not provider token" }
]
```

Both are injected into the **system prompt** by the prompt assembler so every writing skill
stays on-brand. They are small and always included (low token cost).

---

## 4. Conversation memory (docked assistant)

The assistant keeps a **rolling window** of recent turns plus a periodically refreshed
**summary** of older turns to stay within the context window.

```mermaid
sequenceDiagram
  autonumber
  participant U as User
  participant A as Assistant
  participant R as Redis (thread state)
  U->>A: message N
  A->>R: load recent turns + running summary
  A->>A: build context (summary + last K turns + current page)
  A-->>U: streamed reply
  A->>R: append turn; if window exceeded, summarize oldest -> update summary
```

- **Window**: last *K* turns kept verbatim; older turns compressed into a summary.
- **Context injection**: the current post/selection can be attached as ephemeral context.
- **Privacy**: conversation memory is per user+thread and never crosses workspaces.

---

## 5. Semantic memory (RAG)

RAG lets skills ground answers in the workspace's **own** published content (and optionally
uploaded docs), reducing hallucination and enabling "answer from my site" use cases.

### 5.1 Ingestion pipeline

```mermaid
flowchart TD
  src[Published post/page or uploaded doc] --> norm[Normalize to text]
  norm --> chunk[Chunk - ~500-800 tokens, overlap]
  chunk --> embed[Embed each chunk]
  embed --> store[(memory_chunk: content + embedding + ref)]
  store --> index[Vector index - ivfflat/hnsw]
```

- **Trigger**: on publish/update (queued job), and on manual "reindex".
- **Chunking**: size with overlap to preserve context across boundaries.
- **Embeddings**: produced by an embedding-capable model (provider-configurable); the
  `vector` dimension is set per embedding model.
- **Provenance**: each chunk keeps `ref_type`/`ref_id` so citations link back to the source.

### 5.2 Retrieval & generation

```mermaid
sequenceDiagram
  autonumber
  participant S as Skill / Assistant
  participant Q as Query embedder
  participant V as pgvector
  participant M as LLM
  S->>Q: embed user query
  Q->>V: similarity search (top-k, workspace-scoped)
  V-->>S: top-k chunks + sources
  S->>S: build prompt: instruction + retrieved context (with sources)
  S->>M: generate grounded answer
  M-->>S: answer
  S-->>S: attach citations to sources
```

- **Top-k** retrieval is **workspace-scoped** (hard tenant filter on `workspace_id`).
- The prompt instructs the model to **use only provided context for facts** and to say
  when the answer isn't in the context.
- Answers can render **citations** linking to the originating post/page.

---

## 6. Prompt assembly order

The assembler composes the final prompt deterministically:

```mermaid
flowchart TD
  a[1. System: identity + safety] --> b[2. Brand voice + glossary]
  b --> c[3. Retrieved RAG context + sources - if enabled]
  c --> d[4. Conversation summary + recent turns - chat only]
  d --> e[5. Skill instruction + user input/selection]
  e --> f[Token budget check + truncation policy]
  f --> g[Send to model]
```

**Token budgeting:** a budget is allocated across sections (e.g., system+voice small,
RAG medium, history medium, input remainder). If over budget, the assembler trims in this
priority: oldest history → lowest-scoring RAG chunks → never trims safety/voice.

---

## 7. Storage model (recap)

From [`03-data-model.md`](./03-data-model.md):

- `memory_doc` — a source document (post, page, or upload) registered for RAG.
- `memory_chunk` — chunk `content`, `embedding vector(N)`, `token_count`, and source refs.
- Brand voice / glossary / preferences — `setting` (JSONB), workspace-scoped.
- Conversation state — Redis (fast, expiring) with optional DB persistence for history.

Vector index uses pgvector (`ivfflat` or `hnsw`) for approximate nearest-neighbor search.

---

## 8. Governance, privacy & cost

| Concern | Policy |
|---------|--------|
| **Tenant isolation** | All retrieval filtered by `workspace_id`; no cross-tenant context |
| **PII** | Optional redaction before embedding/generation; configurable |
| **Right to delete** | Deleting a post removes its `memory_doc`/chunks (cascade + reindex) |
| **Retention** | Conversation memory expires (TTL); RAG synced to live content |
| **Consent/source** | Only the workspace's own content (or explicitly uploaded docs) is indexed |
| **Cost** | Embeddings + retrieved context consume tokens → metered like any AI call |
| **Determinism** | RAG instructions reduce hallucination; citations enable verification |

### Memory-related billing

- **Embedding** during ingestion is metered (cheap per chunk) and shown in usage.
- **Retrieved context** increases prompt tokens at generation time → reflected in credits.
- Operators can cap RAG context size per skill to control cost.

---

## 9. Configuration knobs (per workspace)

| Setting | Default | Effect |
|---------|---------|--------|
| `rag.enabled` | off | Turn semantic memory on/off |
| `rag.top_k` | 5 | Chunks retrieved per query |
| `rag.max_context_tokens` | 1500 | Cap on injected context |
| `chat.window_turns` | 10 | Verbatim turns kept before summarizing |
| `memory.pii_redaction` | off | Redact PII before provider calls |
| `embedding.model` | configured | Which model produces embeddings |
| `brand_voice` | empty | JSON profile injected into prompts |
| `glossary` | empty | Term bank injected into prompts |

---

## 10. Failure & fallback behavior

- **No RAG hits** → proceed without context, note "not found in your content" for grounded
  skills.
- **Vector store unavailable** → skill runs without RAG (degraded, logged), never blocks.
- **Embedding failure during ingest** → job retried with backoff; doc marked `pending`.
- **Over-budget context** → trimmed per priority (section 6), never drops safety/voice.

---

## Changelog

- **v0.1** — Initial memory layer: brand voice, glossary, conversation memory, RAG pipeline,
  prompt assembly, governance, cost, configuration, and fallback behavior.
