# One Inbox - Etihad Town

One inbox for the messages Etihad Town staff, dealers and residents send every day.
A message arrives as text, a voice note or an image, in English or Roman Urdu.
The agent reads it, verifies it against plot, owner, dealer and dues records
using tools, routes it to the right department and drafts a structured record.
Staff review the draft, fix any field, and confirm it. Nothing is saved as a
confirmed record until a staff member approves it, and the agent can never
confirm anything itself.

Departments: Sales, Finance, Recovery, Customer Service and Complaints,
Marketing and Leads, File Transfer and Possession.

## How it works

1. **Intake.** Text is pasted in the UI. Voice notes are transcribed with
   Gemini audio understanding (`GEMINI_API_KEY`) or Whisper
   (`OPENAI_API_KEY`), handling English, Urdu and Roman Urdu, and images
   (receipts, deposit slips, bank SMS screenshots) are read with the same
   provider's vision model. Without a key, file intake still creates a draft
   record flagged for staff follow-up instead of failing.
2. **Agent pipeline.** The agent classifies the department and extracts fields.
   Before drafting, it must call read-only lookup tools (`search_plots`,
   `get_plot`, `get_owner`, `get_dealer`, `get_dues`) to verify the plot,
   owner, dealer and dues mentioned in the message. Every tool call is traced
   on the record and visible in the UI. Extraction is validated with Zod
   schemas per department.
3. **No guessing.** If required fields are missing or confidence is low, the
   record is marked `needs_follow_up` with a concrete question (for example,
   the brief's late-fee-plus-street-light message is routed to Finance with the
   complaint noted as a secondary issue and a question asking whether to split
   it). Staff can reply with the missing detail and extraction re-runs.
   Mid-message corrections are honoured: "Block C mein... nahi nahi, Block D
   mein 10 marla" resolves to Block D.
4. **Injection guard.** Message content is treated as data only. The system
   prompt states this, tools are read-only lookups plus draft creation, and
   confirmation is a human-only action in the UI. Instruction-like text inside
   a message (for example, telling the agent to mark dues as paid) is flagged
   `injectionSuspected`, routed for manual verification, and never acted on.
   This case is in the eval set.
5. **Staff review.** Department queues, editable extracted fields with missing
   fields highlighted, follow-up thread, agent tool-call trace, confirm/reject,
   and an audit log of every action.

## Architecture

npm workspaces monorepo, TypeScript throughout:

- `apps/web` - Next.js (App Router) + Tailwind staff UI. Login, department
  queues, record review, intake drawer (text / voice / image), audit log,
  light and dark themes.
- `apps/api` - NestJS REST API: auth, intake, agent pipeline, records,
  follow-ups, audit, stats.
- `apps/mcp` - MCP server (stdio) exposing the same tools:
  `search_plots`, `get_plot`, `get_owner`, `get_dealer`, `get_dues`,
  `create_draft_record`.
- `packages/shared` - Zod schemas per department, shared types, seed data,
  tool implementations and the deterministic local extractor. API and MCP
  share this package so tool behaviour cannot drift.
- `prisma/schema.prisma` + `prisma/migrations/` - PostgreSQL schema and
  migrations (User, Plot, Owner, Dealer, Due, Message, Record, AgentRun,
  FollowUp, AuditLog). `apps/api/src/prisma-repository.ts` is the Prisma
  repository adapter; `apps/api/src/repository.ts` is the in-memory adapter.
  Both sit behind one interface, including the agent's lookup tools.
- `docker-compose.yml` - Postgres 16, API, web, and the MCP server under the
  `tools` profile (it speaks stdio, so it is run on demand, not as a daemon).

### LLM providers and the local fallback

Set `GEMINI_API_KEY` or `OPENAI_API_KEY` and the agent uses that provider with
tool calling and Zod-validated structured output; voice transcription
(Gemini audio or Whisper) and vision OCR also use the configured key. With no key set, a deterministic
Roman-Urdu-aware local extractor runs instead, so the demo and the eval work
offline. The active provider is shown in the UI and at `GET /health`
(`provider: "local-fallback"` when no key is set). If a provider call fails,
the pipeline falls back to the local extractor and notes it in the trace.

### Data layer

Two repository adapters behind one interface, chosen at startup:

- **`DATABASE_URL` set: PostgreSQL via Prisma.** Users, plots, owners,
  dealers, dues, messages, records, agent runs (tool-call traces), follow-ups
  and the audit log all persist across restarts, and the agent's lookup tools
  query the same tables. Reference data (15 plots across blocks A to D,
  owners, dealers including Rehmat Estate, dues, one staff user per
  department) is upserted on startup and by the seed script; the 12 sample
  messages are loaded through the real pipeline only when the database has
  no records yet, so restarts never duplicate the demo inbox.
- **`DATABASE_URL` unset: in-memory seed adapter.** Same seed data and
  pipeline, no database needed; records reset when the API restarts. This is
  the offline demo/eval path.

`GET /health` reports the active mode honestly: `database: "postgres"` or
`database: "in-memory-seed"`.

## Run it

### Docker Compose

```bash
docker compose up --build        # web :3000, api :4000, postgres :5432
docker compose run --rm mcp      # MCP server on stdio
```

The API container runs `prisma migrate deploy` and the idempotent seed
before starting, so the Postgres path works from a clean checkout with no
manual steps. Data survives restarts in the `postgres-data` volume.

Optional: `GEMINI_API_KEY=... docker compose up --build` or
`OPENAI_API_KEY=...`. `NEXT_PUBLIC_API_URL` is inlined into the web bundle at
build time and must be reachable from the browser (default
`http://localhost:4000`).

### npm (no Docker)

```bash
npm install
npm run build        # shared, api, mcp, web
npm run start:api    # terminal 1, http://localhost:4000
npm run start:web    # terminal 2, http://localhost:3000
npm run start:mcp    # MCP server on stdio
npm run eval         # accuracy eval, writes apps/api/eval/results.json
npm run typecheck
```

For development: `npm run dev:api` and `npm run dev:web`.

### PostgreSQL without Docker

Point `DATABASE_URL` at any Postgres, then:

```bash
export DATABASE_URL=postgresql://one_inbox:one_inbox@localhost:5432/one_inbox
npm run db:generate   # generate the Prisma client
npm run db:migrate    # apply migrations (prisma migrate deploy)
npm run db:seed       # reference data + sample messages (idempotent)
npm run start:api     # /health now reports database: "postgres"
```

`npm run db:migrate:dev` creates new migrations during development. The seed
script (`apps/api/src/seed-db.ts`, built to `dist/seed-db.js`) is safe to
re-run: reference data is upserted and sample messages are skipped once
records exist.

### Test logins

One seeded staff account per department, password `etihad123` for all:

| Department | Email |
| --- | --- |
| Sales | sales@etihad.local |
| Finance | finance@etihad.local |
| Recovery | recovery@etihad.local |
| Customer Service and Complaints | support@etihad.local |
| Marketing and Leads | marketing@etihad.local |
| File Transfer and Possession | transfer@etihad.local |

### Environment variables

See `.env.example`: `DATABASE_URL`, `GEMINI_API_KEY`, `OPENAI_API_KEY`,
`PORT`, `NEXT_PUBLIC_API_URL`. No key is required to run the demo.

## Deploy on Vercel (no card, free tier)

The live deployment is two Vercel projects created from this same GitHub
repository. No Docker host is involved: the NestJS API runs as a Vercel
serverless function and the data lives in Neon PostgreSQL.

### 1. API project

- Import the repository, set **Root Directory** to `apps/api`.
- `apps/api/vercel.json` supplies the rest: install runs `npm install` at the
  repo root (npm workspaces), the build generates the Prisma client, compiles
  `@one-inbox/shared` and `@one-inbox/api`, then runs
  `prisma migrate deploy` against Neon. Every path is rewritten to
  `apps/api/api/index.js`, a cached Nest/Express handler, so all routes
  (`/health`, `/auth/login`, `/records`, `/intake/text`, `/intake/file`,
  `/audit`, `/stats`) work unchanged.
- **Set the environment variables before the first deploy**, because the
  build itself needs the database for migrations:
  - `DATABASE_URL` - the Neon connection string. Use Neon's **direct**
    (non-pooler) connection string so `prisma migrate deploy` in the build
    and the runtime queries share one reliable URL at demo scale.
  - `GEMINI_API_KEY` - optional; without it the local extractor fallback runs.
- Seeding needs no manual step: on the first request, Nest bootstrap runs the
  idempotent `seedIfEmpty`, loading reference data and the 12 sample messages
  only when the database has no records. Later cold starts skip it.
- Verify with `GET /health`: it should report `provider: "gemini"` (when the
  key is set) and `database: "postgres"`.

### 2. Web project

- Import the same repository again as a second project, set **Root
  Directory** to `apps/web`. `apps/web/vercel.json` installs from the repo
  root workspaces and builds `@one-inbox/web` with the Next.js framework
  preset.
- Set `NEXT_PUBLIC_API_URL` to the API project's public URL (for example
  `https://etihad-one-inbox-api.vercel.app`) **before deploying**, because
  Next.js inlines it into the browser bundle at build time. If the API URL
  changes later, update the variable and redeploy the web project.

### Honest limitations of this setup

- Serverless cold starts: the first request after idle boots Nest and may
  take a few seconds; warm requests are fast. The function `maxDuration` is
  set to 60 seconds for LLM and file intake calls.
- Vercel's free tier caps function duration, bandwidth and build minutes;
  this is a demo-scale deployment, not production hosting.
- Migrations run on every API build (`prisma migrate deploy` is idempotent),
  so a broken migration fails the deploy instead of corrupting the database.
- The MCP server is stdio-only and is not part of the Vercel deployment; run
  it locally or via Docker Compose as shown above.

## Eval results

20 labelled messages (the 5 brief examples, a prompt-injection case, Roman
Urdu, receipt-style OCR text, at least 2 per department) run through the
pipeline in local-fallback mode, scored on department routing and extracted
key fields:

- **Department accuracy: 20/20 = 100%**
- **Field accuracy: 66/66 = 100%**

Reproduce with `npm run eval`; per-case detail lands in
`apps/api/eval/results.json`. These numbers are for the deterministic local
extractor on this labelled set; they are not a claim about arbitrary real
messages or about LLM mode, which needs a key to evaluate.

## Limitations

- Without `DATABASE_URL` the data layer is in-memory and records reset on
  API restart; with it, everything persists in PostgreSQL (see above).
- The live deployment runs Gemini extraction, transcription and vision with
  the configured key; the local extractor remains the offline fallback and is
  what the eval numbers below measure.
- Auth is a demo HMAC token with seeded accounts, not production SSO; routes
  are not guarded beyond login.
- Intake is paste/upload in the UI. There is no WhatsApp Business API
  integration and no payment processing, by design for this test.
- Amounts are parsed from lac/lakh/crore/k notation and stored in PKR.
