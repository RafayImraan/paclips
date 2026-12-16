# Deployment guide

PACLIPS supports a managed Node.js service or a self-managed Ubuntu VPS. Neither option uses Docker or Vercel. Choose one host and one production PostgreSQL provider, then keep secrets in the host's secret store.

## Shared release preparation

1. Replace all entries in `OWNER_INPUTS.md`; set `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS domain and `NEXT_PUBLIC_CONTACT_EMAIL` to a monitored support address. Public values must be present before `npm run build` because they are baked into metadata, robots, sitemap, and client bundles. Use the domain for Auth.js OAuth callback URLs.
2. Provision PostgreSQL and set `DATABASE_URL` and a newly generated `AUTH_SECRET` in the production environment.
3. Configure only the providers that are ready for production. Defaults are manual funding, manual view verification, and mock LLM behavior. Before accepting payout methods, set a persistent base64 32-byte `PAYOUT_METHOD_ENCRYPTION_KEY`; back it up separately and retain it through all encrypted payout data's lifetime. Losing or rotating it without re-encryption makes saved payout details unreadable.
4. Install dependencies, generate Prisma Client, apply the checked-in migrations with `npm run db:deploy`, and build with `npm run build`. Production startup now refuses to run without a real HTTPS site URL, monitored contact email, 32-byte payout encryption key, and at least one Auth.js provider. Run `npm run launch:check` with the production environment loaded to catch missing values before deployment; never set `ALLOW_INSECURE_LAUNCH_ENV` on a public deployment.
5. Run `npm test`, `npm run test:e2e`, and the responsive manual review before accepting traffic.
6. Create a separately backed-up production database. Never run the demo seed against production.
7. Sign in once with the owner email through the configured Auth.js provider, then grant the first administrator with `npm run admin:grant -- owner@your-domain.com`. The email must match exactly; the command never creates an account and is safe to re-run.

Prisma `migrate dev` is for development only; production should use `prisma migrate deploy` through `npm run db:deploy`.

## Managed Node host

Use Render or Railway as a standard Node service (not a Docker service). Set the repository's root directory and these commands:

- Build: `npm ci && npm run db:generate && npm run build`
- Start: `npm run start`
- Health check path: `/api/health` (returns 503 when the database is unreachable)

Provision PostgreSQL separately or use the host's managed PostgreSQL. Add the environment values from `.env.example` in the host dashboard. Apply migrations as a release/pre-deploy command if supported: `npm run db:deploy`. Do not put database passwords or OAuth/API keys in build arguments or committed files. Enable automatic deploys only after CI is green and the owner has chosen the provider and branch.

## Ubuntu VPS (no containers)

Provision a supported Ubuntu LTS machine, Node.js 22 LTS, npm, PostgreSQL or a managed database, Caddy, PM2, `age`, and standard PostgreSQL client utilities. Use a dedicated non-root service account, SSH keys only, a firewall exposing SSH/HTTP/HTTPS, unattended security updates, and fail2ban. Terminate HTTPS in Caddy and keep the app bound to localhost.

1. Clone the repository to `/srv/paclips/current` and install with `npm ci`.
2. Put production environment values in a root-readable environment file outside the repository (for example `/etc/paclips/paclips.env`). Load it into the service account's shell before starting/reloading PM2 (`set -a; . /etc/paclips/paclips.env; set +a`). PM2 receives the exported variables; the file is not copied into the repository.
3. Run `npm run db:generate`, then `npm run db:deploy` with that environment loaded. Run `npm run launch:check` before building.
4. Build and start with the provided `ops/ecosystem.config.cjs` using PM2. Store the PM2 process list with `pm2 save` and configure PM2 startup for the service account.
5. Install `ops/Caddyfile.example` as the site's Caddy config after replacing the example hostname.
6. Schedule `ops/backup-postgres.sh` nightly with the encrypted off-site backup destination configured. Test a restore into a separate database before launch and quarterly thereafter.
7. Monitor uptime and application errors with the selected external service. The repo does not ship a monitoring vendor integration.

For a release, fetch the selected commit, install from lockfile, run migrations, build, then use `pm2 reload ops/ecosystem.config.cjs --update-env`. Keep the previous release directory until the new process responds on localhost; roll back to the previous commit and reload if the health check fails. Run `npm run db:deploy` only for reviewed, backward-compatible migrations and take a verified backup first.

### Caddy reverse proxy

`ops/Caddyfile.example` demonstrates automatic HTTPS and proxying to the local Next.js port. Replace the hostname and configure DNS before enabling it.

### Encrypted database backups

`ops/backup-postgres.sh` writes a custom-format `pg_dump` encrypted to an `age` recipient and removes local backups older than the retention window. Set `DATABASE_URL`, `BACKUP_AGE_RECIPIENT`, and `BACKUP_DIR` in the root-owned environment. Copy the resulting `.dump.age` files to a separate off-site location. Keep the age identity needed for restore separately from the server. To test recovery, decrypt a copy to a protected temporary path and restore it into a newly created non-production PostgreSQL database with `pg_restore`; verify expected tables and sample counts, then remove the temporary plaintext dump and database.

### Scheduled view sync

When YouTube view sync is enabled, the protected route is `POST /api/jobs/views/sync` and requires `Authorization: Bearer $VIEW_SYNC_SECRET`. A system cron may call it on a schedule. The endpoint returns 503 until the secret is set. Other scheduled worker capabilities are not installed in this repository and must not be configured as if available.

### Campaign maintenance

Schedule `POST /api/jobs/campaigns/maintenance` (for example, hourly) with `Authorization: Bearer $CAMPAIGN_MAINTENANCE_SECRET`. It completes active or paused campaigns that have passed their end date or exhausted their budget, then records a milestone, audit event, and notifications. The endpoint returns 503 until the secret is configured. View sync can also complete a campaign immediately when recalculated earnings exhaust its budget.

### TikTok and Instagram view provider

The optional Apify adapter runs only when `VIEW_PROVIDER=apify`, with an owner-selected `APIFY_ACTOR_ID` and secret `APIFY_API_TOKEN`. Configure `APIFY_URL_FIELD` and `APIFY_VIEWS_FIELD` to match that actor's input/output contract. `APIFY_MAX_TOTAL_CHARGE_USD` is sent as the per-run Apify charge limit and `APIFY_TIMEOUT_SECONDS` bounds the request. Confirm that the actor accepts one post URL per run, returns an authorized view count, and honors its own item limits before enabling it. Actor behavior, pricing, platform terms, and output schemas are third-party dependencies; this repository does not include an actor or promise a monthly spend ceiling.

### Shared lead rate limiting and replay protection

Lead request limits are stored in PostgreSQL and shared by app instances. Inbound mail transforms must provide a stable `x-inbound-email-id`; duplicate IDs are idempotently ignored. The endpoint has a 64 KB request-body limit and the configured shared secret. Configure vendor signature verification in a trusted relay if your email provider supports it.

### Agent webhook delivery

For the external Hermes integration, set `AGENT_WEBHOOK_ENCRYPTION_KEY` (base64-encoded 32 random bytes), `AGENT_WEBHOOK_ALLOWED_HOSTS` (exact approved DNS hostnames), and `AGENT_WEBHOOK_DISPATCH_SECRET` in the host secret manager. Issue API keys from `/admin/agents`; sandbox-only keys are the default and are accepted only when `AGENT_SANDBOX_MODE=true`. Keep sandbox mode off in production. Disable the sandbox restriction only for a reviewed production key. If using IP restrictions, set `AGENT_TRUST_PROXY_HEADERS=true` only when the reverse proxy overwrites the IP headers.

Configure the separate system scheduler to POST to `/api/jobs/agent-webhooks/dispatch` every minute with `Authorization: Bearer <AGENT_WEBHOOK_DISPATCH_SECRET>`. The global Agent API kill switch also pauses webhook delivery. Delivery attempts and failures appear in `/admin/agents`. Hermes itself should run on a separate machine, use the PACLIPS HTTPS API (never a direct database connection), and store its model credentials and Telegram/Slack gateway credentials in Hermes' own secret/config store. See [AGENT_API.md](../AGENT_API.md) for event verification and retry details.

## Rollback and incident response

For a failed app release, restore the previous application commit and reload the service. For data incidents, stop writes, preserve logs, identify a verified backup, and restore to a separate database first. Do not roll back destructive schema changes by improvising SQL; restore the database backup or prepare a reviewed forward migration. Rotate any secret that may have entered a log or repository.

The workflow-parity migration `20261125150000_paclips_workflow_parity` adds enum values, draft/wallet/team tables, earning phases, payout freeze fields, and a one-time wallet balance backfill. It is backward-compatible for application code that has been regenerated with `npm run db:generate`, but production must take a verified backup before `npm run db:deploy`. Keep `PAYOUT_METHOD_ENCRYPTION_KEY` stable after launch because saved payout details depend on it.


