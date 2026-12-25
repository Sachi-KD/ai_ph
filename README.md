# MediChainAI

Pharmacy management system: screens, API and business rules. The design is in `../docs/SYSTEM_DESIGN.md`.

## First run

Needs Node.js 24 and Docker Desktop.

```bash
cp .env.example .env
npm install
npm run db:up        # starts PostgreSQL in Docker
npm run db:migrate   # creates the tables
npm run db:seed      # adds demo pharmacies and accounts
npm run dev          # http://localhost:3000
```

The seed command lists the demo accounts. Their password is `SEED_PASSWORD` in `.env`.

## Checks

| Command | What it does |
|---|---|
| `npm test` | Unit and database tests. Uses a separate `_test` database |
| `npm run test:e2e` | Builds the app and tests signing in with a real browser (Microsoft Edge). Needs the demo data |
| `npm run typecheck`, `npm run lint` | Code checks |

## Where things are

| Folder | Contents |
|---|---|
| `src/app` | Screens and thin API routes |
| `src/modules` | Business rules, one folder per module |
| `src/lib` | Sessions, permissions, pharmacy separation, the API wrapper |
| `prisma` | Database schema, migrations, demo data |

## Rules for new code

- Create every API route with a function from `src/lib/route.ts`. A test fails otherwise.
- Use `ctx.db` for pharmacy data. It limits every query to the signed-in user's pharmacy. The plain `db` client and raw SQL do not.
- Look up every ID that comes from the browser through `ctx.db` before saving it on another record.
- Call `requireUser(permission)` at the top of every signed-in page.
- Call `writeAudit` in the same transaction as the change it records.
