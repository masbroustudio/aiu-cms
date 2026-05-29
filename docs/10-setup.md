# 10 — Setup Manual (Local Development)

> **Document purpose:** Get a developer from a clean machine to a running AIU CMS dev
> environment, with all services, environment variables, and seed data.

> **Status:** The application code is not part of this initial documentation drop. This
> guide describes the intended developer workflow so implementation can follow it. Commands
> marked _(target)_ assume the app scaffolding from [`02-architecture.md`](./02-architecture.md) §10 exists.

---

## 1. Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| **Node.js** | 20 LTS or 22 LTS | Runtime for Next.js + worker |
| **pnpm** | 9+ | Package manager (monorepo workspaces) |
| **Docker** + Compose | latest | PostgreSQL, Redis, MinIO (local services) |
| **Git** | latest | Version control |
| (optional) **mkcert** | latest | Local HTTPS for webhook testing |
| (optional) **ngrok**/**cloudflared** | latest | Public tunnel for Xendit webhooks |

Accounts/keys you will need (test/sandbox is fine):

- **Gemini** API key, **Groq** API key, **Cerebras** API key, **Sumopod** endpoint + key.
- **Xendit** development secret key + callback token.

---

## 2. Clone & install

```bash
git clone https://github.com/masbroustudio/aiu-cms.git
cd aiu-cms
pnpm install            # (target) installs all workspace packages
```

Monorepo layout (target) — see [`02-architecture.md`](./02-architecture.md) §10:

```text
apps/web  packages/{db,ai,billing,ui}  worker  infra  docs
```

---

## 3. Start local services (Docker Compose)

A compose file under `infra/` provides PostgreSQL (with pgvector), Redis, and MinIO
(S3-compatible). Example `infra/docker-compose.dev.yml`:

```yaml
services:
  db:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_USER: aiu
      POSTGRES_PASSWORD: aiu
      POSTGRES_DB: aiu_cms
    ports: ["5432:5432"]
    volumes: ["dbdata:/var/lib/postgresql/data"]
  redis:
    image: redis:7
    ports: ["6379:6379"]
  minio:
    image: minio/minio
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: minio
      MINIO_ROOT_PASSWORD: minio12345
    ports: ["9000:9000", "9001:9001"]
    volumes: ["miniodata:/data"]
volumes:
  dbdata: {}
  miniodata: {}
```

Start them:

```bash
docker compose -f infra/docker-compose.dev.yml up -d
```

Create the media bucket in MinIO (console at `http://localhost:9001`, or use `mc`):
`aiu-media`.

---

## 4. Environment variables

Copy the example and fill it in:

```bash
cp .env.example .env.local     # (target)
```

### `.env.local` reference

```bash
# --- App ---
NODE_ENV=development
APP_URL=http://localhost:3000
AUTH_SECRET=use_a_long_random_string        # Auth.js session encryption

# --- Database ---
DATABASE_URL=postgresql://aiu:aiu@localhost:5432/aiu_cms

# --- Redis (cache, queue, rate limit) ---
REDIS_URL=redis://localhost:6379

# --- Object storage (S3-compatible / MinIO locally) ---
S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_BUCKET=aiu-media
S3_ACCESS_KEY_ID=minio
S3_SECRET_ACCESS_KEY=minio12345
S3_FORCE_PATH_STYLE=true

# --- AI providers (see 08-ai-providers.md) ---
GEMINI_API_KEY=
GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
GROQ_API_KEY=
GROQ_BASE_URL=https://api.groq.com/openai/v1
CEREBRAS_API_KEY=
CEREBRAS_BASE_URL=https://api.cerebras.ai/v1
SUMOPOD_API_KEY=
SUMOPOD_BASE_URL=
SUMOPOD_DEFAULT_MODEL=

# Embeddings for RAG memory
EMBEDDING_PROVIDER=gemini
EMBEDDING_MODEL=

# --- Billing / Xendit (see 09-billing-xendit.md) ---
XENDIT_SECRET_KEY=xnd_development_...
XENDIT_CALLBACK_TOKEN=
XENDIT_WEBHOOK_URL=http://localhost:3000/api/webhooks/xendit
BILLING_CURRENCY=IDR
BILLING_MIN_TOPUP=10000
BILLING_MAX_TOPUP=10000000
SIGNUP_FREE_CREDITS=50000

# --- Email (dev: use Mailpit/Mailhog or a test SMTP) ---
SMTP_URL=smtp://localhost:1025
EMAIL_FROM="AIU CMS <no-reply@localhost>"

# --- Observability (optional in dev) ---
SENTRY_DSN=
OTEL_EXPORTER_OTLP_ENDPOINT=
LOG_LEVEL=debug
```

> All variables are validated at boot (Zod). The app refuses to start with missing/invalid
> required values and prints exactly which ones.

---

## 5. Database: migrate & seed

```bash
pnpm --filter @aiu/db prisma migrate dev      # (target) create/apply migrations
pnpm --filter @aiu/db run seed                # (target) seed roles, demo workspace, models
```

The seed (target) creates:

- Default **roles** (Owner/Admin/Editor/Author/Contributor/Viewer) with permission sets.
- A **demo workspace** + an **Owner** user (`owner@demo.test` / printed temp password).
- A **wallet** with the signup grant credits.
- The **AI model registry** rows for any providers whose keys are present.
- A couple of sample **posts**, **categories**, and a **menu**.

---

## 6. Run the app & worker

In two terminals (or via a process manager):

```bash
# Terminal 1 — web app (Next.js)
pnpm --filter @aiu/web dev          # http://localhost:3000

# Terminal 2 — background worker (BullMQ jobs)
pnpm --filter @aiu/worker dev
```

> Use the **worker** for scheduled publishing, AI batch jobs, webhook retries, email, and
> reconciliation. The web app handles interactive requests and inbound webhooks.

Sign in at `http://localhost:3000/admin` with the seeded Owner account. Toggle **dark/light**
from the top bar to verify theming.

---

## 7. Verifying integrations

### 7.1 AI providers
- Open **Settings → AI**, confirm enabled providers (those with keys).
- Run a quick **provider smoke test** (a 1-token ping) from the UI.
- In the editor, select text and run **Rewrite for SEO**; confirm credits decrease and an
  `ai_request` is recorded under **Usage**.

### 7.2 Billing (Xendit) — local webhooks
Xendit must reach your machine to deliver webhooks. Expose the app:

```bash
# Example with cloudflared (or ngrok):
cloudflared tunnel --url http://localhost:3000
# set the printed https URL + /api/webhooks/xendit in the Xendit dashboard
# and update XENDIT_WEBHOOK_URL accordingly
```

Then in the app: **Billing → Top up → Starter**, pay via a Xendit **test** channel, and
confirm the wallet is credited once (and a receipt email appears in Mailpit).

### 7.3 Storage
Upload an image in the **Media** library; confirm the object lands in the `aiu-media`
MinIO bucket and variants/thumbnail are generated.

---

## 8. Useful scripts (target)

| Command | Purpose |
|---------|---------|
| `pnpm dev` | Run web + worker concurrently |
| `pnpm lint` / `pnpm typecheck` | ESLint + TypeScript checks |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | Playwright end-to-end tests |
| `pnpm db:studio` | Prisma Studio (browse DB) |
| `pnpm db:reset` | Drop, migrate, reseed (dev only) |
| `pnpm ai:eval` | Run skill golden-set evals (see `06-skills.md`) |

---

## 9. Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| App won't boot, lists env vars | Missing/invalid env | Fill required vars in `.env.local` |
| `ECONNREFUSED 5432/6379` | Docker services down | `docker compose ... up -d`; check ports |
| AI calls fail with 401 | Wrong/absent provider key | Re-check key + base URL in Settings/`.env` |
| AI "insufficient balance" | Wallet empty | Run a top-up or increase `SIGNUP_FREE_CREDITS` and reseed |
| Webhook never arrives | No public tunnel / wrong URL | Start tunnel; set URL in Xendit dashboard + `XENDIT_WEBHOOK_URL` |
| Wallet not credited | Callback token mismatch | Ensure `XENDIT_CALLBACK_TOKEN` matches dashboard |
| Uploads fail | Bucket missing | Create `aiu-media` bucket in MinIO |
| pgvector errors | Wrong image | Use `pgvector/pgvector:pg16` |

---

## 10. Next steps

- Read [`08-ai-providers.md`](./08-ai-providers.md) and [`09-billing-xendit.md`](./09-billing-xendit.md)
  to understand metering and money flow.
- For production, continue to [`11-deployment.md`](./11-deployment.md).

---

## Changelog

- **v0.1** — Initial local setup: prerequisites, services, env reference, migrate/seed,
  run, integration verification, troubleshooting.
