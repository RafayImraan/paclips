# PACLIPS (Website)

Production-ready Next.js app (App Router) for paid creator campaigns.

## Requirements
- Node.js 22 LTS, npm
- PostgreSQL database

## Quick start (local)
1. Copy `.env.example` to `.env` and fill required values.
2. Install dependencies: `npm ci`
3. Generate Prisma client: `npm run db:generate`
4. Apply migrations: `npm run db:migrate` (dev) or `npm run db:deploy` (prod)
5. (Optional) Seed data: `npm run db:seed`
6. Start dev server: `npm run dev`

## Production build
- `npm run build`
- `npm run start`

## Docs (for client/team)
- `docs/DATABASE_SETUP.md` — database setup
- `docs/DEPLOYMENT.md` — deployment guide
- `docs/PROJECT_REPORT.md` — project report
- `OWNER_INPUTS.md` — required owner inputs checklist

## Notes
- This repo is configured for light-only UI (blue/yellow branding). No dark theme.
- Real payments, email sending, and view verification depend on provider env vars (see `.env.example`).
