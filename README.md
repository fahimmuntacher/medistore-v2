# MediStore v2

Online pharmacy: a pnpm + Turborepo monorepo with a Next.js 16 web app and a NestJS 11 API on PostgreSQL (Prisma 7).

| Path | What |
|---|---|
| `apps/web` | Next.js 16 (App Router, Tailwind v4): shop, product pages (ISR), auth pages, seller and admin dashboards. Rewrites `/api/*` to the API, so everything is same-origin. |
| `apps/api` | NestJS 11: Better Auth at `/api/auth/*`, REST API at `/api/v1/*`, Swagger UI at `/api/docs`. |
| `apps/ai` | FastAPI (Python 3.13): reads prescription photos into structured lines. Stateless; only the API calls it. |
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
docker compose up -d --wait   # postgres :5433, redis :6380, S3 (RustFS) :9000/:9001, mailpit :1025/:8025, ai :8100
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

## Prescription scanning

A customer scans a prescription before ordering, and it becomes a cart they can check:

1. The web app uploads the photo to the private bucket with a presigned URL.
2. The API records the scan, answers at once, and sends the file to `apps/ai` in the background. The page polls until it's ready.
3. `apps/ai` returns each line as written: name, strength, form, directions and a confidence.
4. The API matches every line to the catalog (`apps/api/src/scans/match.ts`). Postgres trigram similarity makes a shortlist; plain, unit-tested rules decide.
5. At checkout the scan goes along with the order. The pharmacist sees the photo beside the lines, corrects them, and approves or rejects.

Mistakes here can hurt someone, so:

- A misread brand name still matches, but another strength is never suggested, and look-alike generics (omeprazole, esomeprazole) are never offered for each other.
- Uncertain lines are flagged and never preselected. When several brands fit, the customer chooses.
- Ordered medicines that aren't on the prescription are flagged to the pharmacist, and nothing ships without their approval.
- Corrections are stored beside the reader's values, so its accuracy can be measured.

The reader is a demo one for now: it replays recorded readings of three made-up samples and refuses any other file, rather than inventing medicines. A model-backed reader implements the same `Reader` protocol in `apps/ai/medistore_ai/readers.py`.

Scans in progress are lost if the API restarts; they are marked failed and the customer can try again.

To work on the service outside Docker (from `apps/ai`):

```sh
python -m venv .venv && .venv/bin/pip install -e ".[dev]"   # Windows: .venv\Scripts\pip
.venv/bin/pytest
```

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
