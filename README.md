# MediStore v2

Online pharmacy: a pnpm + Turborepo monorepo with a Next.js 16 web app and a NestJS 11 API on PostgreSQL (Prisma 7).

| Path | What |
|---|---|
| `apps/web` | Next.js 16 (App Router, Tailwind v4): shop, product pages (ISR), auth pages, seller and admin dashboards. Rewrites `/api/*` to the API, so everything is same-origin. |
| `apps/api` | NestJS 11: Better Auth at `/api/auth/*`, REST API at `/api/v1/*`, Swagger UI at `/api/docs`. |
| `packages/db` | Prisma schema, migrations and client (`@medistore/db`). |
| `packages/auth` | Better Auth config (server) and React client, plus the role definitions. |
| `packages/validators` | Zod schemas shared by the API (validation, OpenAPI) and the web forms; money helpers. |
| `packages/api-client` | Typed `openapi-fetch` client generated from the API's OpenAPI document. |
| `packages/ui` | shadcn/ui components and the Tailwind theme. |
| `packages/config` | Shared tsconfig bases. |

## Getting started

Requires Node 24+, pnpm (`corepack enable pnpm`) and Docker.

```sh
cp .env.example .env
docker compose up -d --wait   # postgres :5433, redis :6380, S3 (RustFS) :9000/:9001, mailpit :1025/:8025
pnpm install
pnpm db:migrate
pnpm db:seed                  # buckets, demo users, 13 categories, ~100 products
pnpm dev                      # web http://localhost:3100, api http://localhost:4000
```

Demo accounts (from the seed; emails land in Mailpit at http://localhost:8025):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@medistore.local` | `SEED_ADMIN_PASSWORD` in `.env` |
| Seller | `seller1@medistore.local` (also 2, 3) | `Seller12345!` |
| Customer | `customer@medistore.local` | `Customer12345!` |
| Pharmacist | `pharmacist@medistore.local` | `Pharmacist12345!` |

New sign-ups must verify their email. Customers apply to sell from **My account**; an admin approves them under **Dashboard → Seller applications**.

Orders with prescription (Rx) items wait as *Awaiting prescription*: the customer uploads one on the order page, and a pharmacist or admin approves or rejects it under **Dashboard → Prescriptions**. Sellers see the order only once it's approved. Files go to the private bucket and open through short-lived signed links.

## Scripts

| Command | Does |
|---|---|
| `pnpm dev` | Runs web and api in watch mode. |
| `pnpm build` / `pnpm typecheck` / `pnpm test` | Across all packages, through Turborepo. |
| `pnpm lint` / `pnpm format` | Biome check / Biome fix. |
| `pnpm db:migrate` | `prisma migrate dev` (create and apply migrations). |
| `pnpm db:seed` | Idempotent dev seed (needs Docker services running). |
| `pnpm api:client` | Re-emits `openapi.json` from the API and regenerates the typed client. Run after changing any controller; CI fails if it is stale. |

## Testing

`pnpm test` runs the Vitest suites. The API's e2e tests (`apps/api/test/e2e`) start a throwaway Postgres with Testcontainers, so Docker must be running.

## Notes

- Adding shadcn components: run `npx shadcn@<version> add <name>` in `packages/ui`, then check the new files import `cn` from `@medistore/ui/lib/utils` (the CLI has written `from "cn"` and added an unrelated `cn` package).
- With local storage (RustFS) product images are served unoptimized; the Next image optimizer refuses private hosts.
