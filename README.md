# AIU CMS

AI-powered Content Management System with multi-provider LLM capabilities and SaaS-style token billing.

## Features

- **CMS**: Posts, pages, media, taxonomies, menus, comments with a rich TipTap editor
- **AI**: Multi-provider AI (Gemini, Groq, Cerebras, Sumopod) for drafting, rewriting, translating, and summarizing content
- **Billing**: Token-based usage metering with Xendit payment integration and wallet top-up
- **Observability**: Structured logging (pino), Sentry error tracking, OpenTelemetry tracing, audit logs

## Prerequisites

- Node.js 22+
- pnpm 9+
- Docker / Docker Compose (for PostgreSQL, Redis, MinIO)

## Getting Started

```bash
# Clone the repository
git clone <repo-url> && cd aiu-cms

# Install dependencies
pnpm install

# Set up environment variables
cp .env.example .env
# Edit .env with your values

# Start infrastructure services
docker compose -f infra/docker-compose.dev.yml up -d

# Run database migrations
pnpm db:migrate

# Seed the database
pnpm db:seed

# Start the development server
pnpm dev
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start the Next.js development server |
| `pnpm build` | Build the web application for production |
| `pnpm typecheck` | Run TypeScript type checking across all packages |
| `pnpm lint` | Run linting across all packages |
| `pnpm db:migrate` | Run Prisma database migrations |
| `pnpm db:seed` | Seed the database with initial data |
| `pnpm db:studio` | Open Prisma Studio for database inspection |

## Architecture

This is a monorepo managed with pnpm workspaces:

```
apps/
  web/          Next.js 15 application (App Router, RSC, Server Actions)
packages/
  db/           Prisma schema, generated client, migrations
  ai/           AI provider router, skills, token metering
  billing/      Xendit client, webhook handler, wallet, alerts
  ui/           Shared UI components (shadcn/ui)
infra/          Docker Compose for local development services
docs/           Detailed project documentation
```

## Documentation

See [`docs/README.md`](./docs/README.md) for detailed documentation including architecture decisions, data model, deployment guides, and more.

## License

To be determined by the repository owner.
