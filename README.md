# PACLIPS (Website)

Next.js App Router platform for paid creator campaigns. Production release still requires the owner inputs and deployment checks in `OWNER_INPUTS.md` and `docs/DEPLOYMENT.md`.

## Requirements
- Node.js 22 LTS, npm
- PostgreSQL database

## Quick start (local)
1. Copy `.env.example` to `.env` and fill required values.
2. Install dependencies: `npm ci`
3. Generate Prisma client: `npm run db:generate`
4. Apply migrations: `npm run db:migrate` (dev) or `npm run db:deploy` (prod)
5. (Local development only) Seed demo data: `npm run db:seed`. Never run the demo seed against production.
6. Start dev server: `npm run dev`

## Production build and checks
- `npm run launch:check` (validates required production environment variables without printing their values)
- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run test:e2e` (after installing Playwright Chromium and its OS dependencies)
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
