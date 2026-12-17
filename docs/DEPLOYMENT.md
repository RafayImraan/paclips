# Deployment and release guide

PACLIPS currently targets Vercel + Supabase for a low-cost managed deployment. A standard Node.js host is also possible. Keep all credentials in the host's secret manager or an ignored local `.env.local`; never commit or paste secret values.

## Before production deployment

1. Copy `.env.example` to `.env.local` for local work. Use the host's environment-variable settings in production.
2. Configure `DATABASE_URL`, a fresh `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_CONTACT_EMAIL`, and one Auth.js provider (`AUTH_GOOGLE_*` or Resend). Use the Supabase transaction pooler URL for Vercel serverless runtime.
3. Before accepting payout details, create a persistent 32-byte base64 `PAYOUT_METHOD_ENCRYPTION_KEY` (for example, generate it locally with `openssl rand -base64 32`). Back it up separately. Losing or rotating it without re-encrypting saved methods makes those destinations unreadable.
4. Run `npm run launch:check` with the intended production environment loaded. This validates required variable presence and format; it does not prove that the database, email sender, payment provider, or view provider actually works.
5. Run `npm ci`, `npm run db:generate`, `npm run db:deploy`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Run `npm run test:e2e` on a machine with Playwright's Chromium system dependencies installed (`npx playwright install --with-deps chromium` on Linux).
6. Keep the default manual-funding and manual-view modes until the real provider and operator workflow are verified. `AUTO_APPROVE_SUBMISSIONS` should stay `false` for human QA.
7. Never run `npm run db:seed` against production; it creates demo/test records. The PACLIPS launch seed puts house campaigns into `PENDING_REVIEW`. Admins must record real funds and approve campaign terms before creators can join.

## Vercel + Supabase

- Set Vercel's root directory to the project and use the normal Next.js build. Apply reviewed Prisma migrations with `npm run db:deploy` as an explicit release step; do not point a preview deployment at the production database.
- Add `CRON_SECRET` as a Vercel environment variable. `vercel.json` schedules `/api/jobs/campaigns/maintenance` once daily. Vercel Hobby cron has daily-only cadence and timing jitter; it cannot satisfy hourly or six-hour view-sync schedules. For more frequent jobs, use a separate scheduler or a plan that supports the required interval.
- The maintenance endpoint accepts the Vercel `Authorization: Bearer $CRON_SECRET` header. `CAMPAIGN_MAINTENANCE_SECRET` remains available for a separately operated scheduler.
- `VIEW_PROVIDER` defaults to `manual`. YouTube requires the YouTube Data API key; TikTok/Instagram require a separately vetted Apify actor and token. Verify platform terms, actor output fields, costs, and rate limits before enabling automatic checks. A health ping to `/api/health` does not run view sync or campaign maintenance.
- Draft video upload is capped at 4 MB to stay below the Vercel Function request-body limit. Draft bytes are stored in Postgres for now; keep usage small and choose private object storage plus a retention policy before scaling uploads.
- Supabase Free has a 500 MB database-size limit. Free projects need an operator-managed off-site export and a tested restore procedure. Do not assume the Vercel deploy or UptimeRobot check is a database backup.
- Health check: `/api/health` returns 503 when the database is unreachable.

## First administrator

1. Sign in once through the configured provider using the intended owner email.
2. Promote that existing verified account only after confirming the exact email and database:

   ```bash
   ADMIN_BOOTSTRAP_CONFIRM=yes npm run admin:grant -- owner@your-domain.com
   ```

The command will not create an account, promote a suspended or unverified account, or run without the explicit confirmation variable. It records an audit event.

## Campaign funding and launch

- A prize pool is not payable merely because a campaign has a displayed target. The campaign must have confirmed funding, reviewed terms, and a final admin approval before it is published.
- PACLIPS House campaigns remain in review and are excluded from public listings under the current wait-for-client plan. Do not record internal funding or publish them until a real funding source is chosen and the full pool is actually reserved.
- Campaign-linked brand funding has a 10% platform fee deducted before the net amount is credited to the prize pool. The brand form shows the estimated net credit. Creator fees default to 0% for new campaigns; any nonzero per-campaign fee is shown on the campaign card and detail page.
- Third-party campaigns remain external links. Do not import or present another company's budget as PACLIPS funding.

## Manual views and settlement

- When `VIEW_PROVIDER=manual`, admins must verify and record view snapshots from an evidence URL in `/admin/views`.
- Final payouts require a fully funded campaign, campaign closeout, final checks, and completed earning calculations. The scheduled maintenance route handles due campaign status/SLA work, but does not replace the human funding, review, or payout actions.
- For Free-tier deployments, document who checks views, who records funding, how often the queue is reviewed, and how creators are told about delays.

## Backup and recovery

- Export Supabase Free database data regularly to encrypted off-site storage using an operator-controlled process.
- Test restoring an export into a separate non-production database before launch and after material schema changes.
- Keep the decryption identity and payout encryption key separate from the database backup. Do not store the only copy on the app host.

## Legal, privacy, and support readiness

Before taking real campaigns or payout data, have the owner/legal reviewer confirm the contracting entity, governing law, data processors, retention/deletion policy, supported countries, tax handling, payout timing, campaign rights, and a monitored privacy/support contact. The site copy is not a substitute for legal review.
