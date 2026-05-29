# 11 — Deployment & Operations

> **Document purpose:** Take AIU CMS to production reliably — deployment topologies
> (Docker/VPS, managed cloud, Kubernetes), CI/CD, configuration, observability, backups,
> scaling, and an operational runbook.

---

## 1. Deployment options at a glance

| Option | Best for | Pros | Cons |
|--------|----------|------|------|
| **Docker Compose on a VPS** | Self-hosters, SMBs | Simple, cheap, full control | Single host; manual scaling |
| **Managed PaaS** (Vercel/Render/Fly) + managed DB/Redis | Teams wanting low ops | Easy deploys, autoscale web | Long AI/batch jobs need a separate worker host |
| **Kubernetes** | Larger scale, multi-tenant | Horizontal scale, resilience | Highest operational complexity |

All options share the same building blocks: **web app**, **worker**, **PostgreSQL (+pgvector)**,
**Redis**, **S3-compatible storage**, and **egress** to AI providers + Xendit.

---

## 2. Production topology

```mermaid
flowchart TB
  cdn[CDN / Edge cache]
  lb[Load balancer / Reverse proxy + TLS + WAF]
  subgraph Compute
    web1[Web app N replicas]
    wrk1[Worker M replicas]
  end
  pg[(PostgreSQL primary + replica\n+ pgvector)]
  pgb[(PgBouncer pooler)]
  redis[(Redis - managed)]
  obj[(Object storage - S3/R2)]
  subgraph External
    ai[(AI providers)]
    xen[(Xendit)]
    smtp[(Email)]
  end

  cdn --> lb --> web1
  web1 --> pgb --> pg
  wrk1 --> pgb
  web1 --> redis
  wrk1 --> redis
  web1 --> obj
  web1 --> ai
  web1 --> xen
  xen -. webhook .-> lb
  wrk1 --> smtp
```

**Key points**

- **Web** is stateless → scale horizontally behind the LB.
- **Worker** is separate so long AI/batch/cron jobs don't block web requests.
- **PgBouncer** pools connections (serverless/many-replica friendly).
- **CDN** fronts the public site (ISR HTML + static assets).
- The **webhook** endpoint must be publicly reachable for Xendit.

---

## 3. Containerization

Multi-stage Dockerfile (sketch) producing a small Next.js standalone image:

```dockerfile
# build
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm --filter @aiu/web build

# run
FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
```

The **worker** uses a similar image with `CMD ["node", "worker/index.js"]`.

### Production compose (single VPS, sketch)

```yaml
services:
  web:
    image: ghcr.io/masbroustudio/aiu-cms-web:latest
    env_file: .env.production
    depends_on: [db, redis]
    restart: unless-stopped
  worker:
    image: ghcr.io/masbroustudio/aiu-cms-worker:latest
    env_file: .env.production
    depends_on: [db, redis]
    restart: unless-stopped
  db:
    image: pgvector/pgvector:pg16
    env_file: .env.production
    volumes: ["dbdata:/var/lib/postgresql/data"]
    restart: unless-stopped
  redis:
    image: redis:7
    restart: unless-stopped
  proxy:
    image: caddy:2          # TLS + reverse proxy (or nginx/traefik)
    ports: ["80:80", "443:443"]
    volumes: ["./Caddyfile:/etc/caddy/Caddyfile", "caddydata:/data"]
    depends_on: [web]
    restart: unless-stopped
volumes: { dbdata: {}, caddydata: {} }
```

> For production, prefer **managed PostgreSQL/Redis** and **S3/R2** over self-hosted
> containers when possible; keep `web`/`worker` containerized.

---

## 4. Database migrations in production

- Run `prisma migrate deploy` as a **release step** (CI/CD job or init container) before
  starting new app instances.
- Use **expand/contract** (backwards-compatible) migrations to enable zero-downtime deploys.
- Always **back up** before destructive migrations (see §8).

```mermaid
flowchart LR
  build[Build images] --> migrate[Run prisma migrate deploy]
  migrate --> deploy[Roll out web + worker]
  deploy --> verify[Health checks + smoke tests]
  verify --> done[Promote / done]
  verify -->|fail| rollback[Roll back to previous image]
```

---

## 5. CI/CD pipeline

```mermaid
flowchart LR
  pr[PR opened] --> ci[CI: lint + typecheck + unit + e2e]
  ci --> build[Build & scan images]
  build --> stg[Deploy to staging]
  stg --> smoke[Staging smoke + AI/billing sandbox tests]
  smoke --> appr[Manual approval]
  appr --> prod[Deploy to production]
  prod --> mig[migrate deploy + health checks]
```

- **Gates**: lint, typecheck, unit, e2e (Playwright), image vulnerability scan.
- **Secrets**: injected from the platform secret store; never in the repo.
- **Artifacts**: tagged container images (`web`, `worker`) in a registry (e.g., GHCR).
- **Environments**: `staging` mirrors prod with Xendit/AI **sandbox** keys.

---

## 6. Configuration & secrets

| Item | Where |
|------|-------|
| App config (12-factor env) | Platform env / secret manager |
| Provider keys (Gemini/Groq/Cerebras/Sumopod) | Secret manager; injected at runtime |
| `XENDIT_SECRET_KEY` / `XENDIT_CALLBACK_TOKEN` | Secret manager |
| `AUTH_SECRET`, DB/Redis URLs, S3 creds | Secret manager |
| Model registry, packages, routing | Database (admin-managed) |

- Rotate keys without redeploy where possible (DB-backed config + secret references).
- Validate all env at boot (Zod) — fail fast with a clear message.
- Set the **Xendit webhook URL** in the dashboard to the production
  `/api/webhooks/xendit` and keep the callback token in sync.

---

## 7. Observability in production

| Signal | Tooling | Notes |
|--------|---------|-------|
| Logs | `pino` JSON → log aggregator | Include request id, workspace id (no secrets/PII unless allowed) |
| Errors | Sentry | Release tagging + source maps |
| Traces | OpenTelemetry → collector | request → DB → provider spans |
| Metrics | Prometheus/OTel | latency, error rate, queue depth, token spend, webhook lag |
| Uptime | External monitor | Hit `/api/health` (DB/Redis/storage readiness) |
| Audit | DB `audit_log` | Sensitive actions, immutable |

**Alerts to configure**

- Webhook processing lag/failures; reconciliation mismatches.
- AI provider error-rate / circuit breaker opens.
- Wallet/ledger integrity mismatch (nightly job).
- Queue backlog growth; DB connection saturation; high 5xx rate.

---

## 8. Backups & disaster recovery

| Asset | Strategy | Target |
|-------|----------|--------|
| PostgreSQL | Nightly logical dump + PITR (WAL) on managed DB | RPO ≤ 24h (dump) / minutes (PITR); RTO ≤ 1h |
| Object storage | Versioning + lifecycle; cross-region optional | RPO ~0 with versioning |
| Secrets | Stored in secret manager; documented recovery | n/a |
| Config (DB) | Captured in DB backups | — |

- **Test restores** regularly (a backup you can't restore isn't a backup).
- Keep **financial data** (payments, ledger) on the long-retention path; never auto-prune.

---

## 9. Scaling guidance

| Pressure | Action |
|----------|--------|
| High public traffic | More CDN caching + web replicas; longer ISR windows |
| Heavy AI usage | More worker replicas; per-provider concurrency caps; route fast skills to Groq |
| DB CPU/connections | PgBouncer; read replicas for public reads; index review |
| Queue backlog | Scale workers; raise concurrency within provider rate limits |
| Cost spikes | Tighten wallet caps/quotas; adjust model multipliers; cache deterministic skills |

Autoscaling: scale **web** on CPU/RPS; scale **worker** on queue depth.

---

## 10. Security hardening (production)

- HTTPS everywhere; HSTS; strict CSP; secure, httpOnly, SameSite cookies.
- WAF / rate limiting at the edge; stricter limits on `/api/ai/*` and auth routes.
- Verify Xendit callback token/signature on every webhook; allowlist provider egress.
- Principle of least privilege for DB/storage credentials.
- Regular dependency and image scanning; patch cadence.
- PII redaction policy + configurable retention enforced by jobs.

---

## 11. Release & rollback runbook

**Deploy**
1. CI green on `main` → build + scan images.
2. Deploy to **staging**; run smoke + sandbox AI/billing tests.
3. Approve → run `prisma migrate deploy` → roll out **web** then **worker**.
4. Verify `/api/health`, run production smoke (login, render, 1 AI ping, webhook replay tool).

**Rollback**
- App: redeploy previous image tag (migrations are backward-compatible by design).
- DB: if a migration is bad, apply the prepared down/contract step or restore from backup
  (last resort) — coordinate during a maintenance window.

**Incident basics**
- Check health endpoint, error dashboard (Sentry), traces, and queue depth.
- For provider outages: confirm fallback/circuit breaker engaged; consider disabling the
  unhealthy provider in the registry.
- For billing issues: use the **reconciliation report** and **replay webhook** tool.

---

## 12. Go-live checklist

- [ ] Production secrets set (AUTH, DB, Redis, S3, all AI keys, Xendit live key + token).
- [ ] Xendit **webhook URL** configured + callback token verified.
- [ ] TLS + domain + CDN configured; HSTS/CSP headers verified.
- [ ] Migrations applied; seed of roles/model registry/packages done.
- [ ] Health checks, logging, error tracking, tracing, and alerts wired.
- [ ] Backups scheduled and a **test restore** completed.
- [ ] Rate limits and wallet caps configured.
- [ ] Load test passed for target traffic; worker autoscaling verified.
- [ ] Runbook shared with on-call; reconciliation job scheduled.

---

## Changelog

- **v0.1** — Initial deployment doc: topologies, containerization, migrations, CI/CD,
  config/secrets, observability, backups/DR, scaling, hardening, runbook, go-live checklist.
