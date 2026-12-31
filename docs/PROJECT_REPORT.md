# PACLIPS Project Report

Report date: 2026-11-18  
Repository: PACLIPS (`ZAN` in the available project records)  
Checked-out branch and latest local commit: `master` — `c1ac4b6` (`Complete Group A+B acceptance QA`, 2026-11-15). No Git remote is configured in this checkout, so a current pushed-remote state could not be verified. This report file is untracked in the current working tree.

## Current snapshot and evidence boundary

This report is based on source and project records present in the workspace on 2026-11-18. The latest recorded end-to-end acceptance evidence is still the 2026-11-15 Group A+B run. It passed seven public discovery and business-inquiry scenarios plus a screenshot-capture test against the guarded local `party_qa` database. The recorded lint, typecheck, Vitest, and production-build checks passed in that run. These are historical recorded results; no commands or tests were run to prepare this report.

The separate `QA_REPORT.md` describes a broader QA effort as **partial**, with incomplete isolated-database/seed verification and substantial untested role, security, accessibility, integration, and deployment areas. That status does not conflict with Group A+B passing: the acceptance report covers a narrow, specified slice, not full product acceptance. User-reported checks in `PROGRESS.md` are identified as owner-reported there and should not be treated as fresh independent evidence.

The checkout is on `master` at `c1ac4b6`; the only untracked path observed was this report. The configured Git remote list was empty. No `.env` values were inspected or reproduced in this report.

## Executive summary

PACLIPS is a Next.js creator marketplace for clipping and UGC campaigns. It includes public campaign discovery, creator and brand workspaces, an admin console, manual campaign funding and creator payout workflows, lead outreach/CRM, view and earnings calculations, and a scoped Agent API with human review for consequential proposals.

The main application implementation spans all 13 planned milestones. The latest acceptance run completed Group A (visitor/campaign discovery) and Group B (business inquiry/lead workflow) against the guarded local PostgreSQL database `party_qa`, using fictional records and mock adapters. All seven scenarios in those groups passed. The test run also passed lint, TypeScript, 25 unit tests, a production build, and eight Playwright tests (seven scenario specs plus screenshot capture). Eighteen responsive screenshots were saved for human review.

This is not a production sign-off. Creator, brand, admin, and Agent API end-to-end coverage is incomplete. Real mail, payment, social-platform, and webhook integrations were not exercised. Legal and owner-specific setup remains incomplete, and visual design quality was explicitly left for human review.

## Full functionality guide

This section describes what a person can do in the current application, how the major flows move through the system, and where the code/data model has groundwork without a complete user-facing workflow. The distinction matters: a database table, adapter interface, or admin queue does not by itself mean that an end-to-end feature is operational.

### 1. Public website and visitor journey

- `/` is the marketing home page. It introduces the managed creator marketplace, links visitors to campaign discovery and creator/brand information, displays sample dashboard/campaign/reel content, includes FAQs and a business inquiry entry point, and provides calls to action. Sample perspectives and metrics are illustrative; they are not customer testimonials or verified live analytics.
- `/campaigns` is the public campaign board. It queries currently eligible campaign records and supports campaign type tabs (all, clipping, UGC), text search, category/platform filters, sorting, pagination, and URL-backed filter state. It also has Trending, New campaigns, and reference reel shelves. Inactive/draft campaigns are not intended to appear in public discovery.
- `/campaigns/[slug]` shows an active campaign’s brand, title, creative brief, do/don’t rules, supported platforms, category, rate, budget/spend progress, dates, optional brand asset link, and approved creator examples. It offers a join route; logged-out visitors are sent through login back to the campaign. Brand content links are restricted to safe HTTPS URLs.
- `/for-creators` and `/for-brands` explain the managed workflows. `/for-brands` lets a visitor open the business inquiry form and see active campaign discovery.
- `/contact` gives contact information from `content/site.config.ts`. The configured email is currently a placeholder (`hello@example.com`); social, WhatsApp, booking, and community links are blank until supplied by the owner.
- `/terms`, `/privacy`, `/content-guidelines`, and `/data-deletion` are informational policy pages. Their text is draft product content; owner/legal review and real contact details are still needed. The deletion page describes contacting the team rather than an automated account deletion function.
- The shared UI supports light/dark theme, responsive layouts, reduced-motion preferences, keyboard-oriented controls, route loading/error states, and designed image fallbacks. Public campaign imagery includes fictional campaign illustrations. Missing owner-provided real campaign media remains a content task.

### 2. Sign-in, roles, and access

- Auth.js v5 uses a Prisma adapter and database sessions. Google sign-in appears only when both Google credentials are configured; email magic links require Resend credentials. When neither provider is configured, real sign-in is intentionally unavailable. There are no seeded passwords.
- First sign-in creates a creator by default. Brand access and brand-profile linkage are managed by the PACLIPS team; a signed-in brand-role account without a linked brand sees a setup/contact state. Admin roles must be assigned through owner-controlled setup, not public signup.
- Server-side `requireUser` and `requireRole` guards protect the creator, brand, and admin surfaces. Wrong-role users are redirected away. The separate Agent API uses API keys and scopes rather than browser sessions.
- Shared navigation displays the role-appropriate workspace and sign-out when authenticated. Signup explains creator onboarding and that brand access is reviewed.
- Seed records are fictional and use `.test` email addresses. They do not authenticate; controlled OAuth or email-provider credentials/test sessions are needed for role testing.

### 3. Creator workflow (`/dashboard`)

1. **Discover:** browse public campaign briefs, rates, dates, budget progress, formats, and supported platforms.
2. **Join:** an authenticated CREATOR can join a campaign only while its status/date window is open. Membership is upserted, an audit record is written, and the campaign becomes available in the creator workspace.
3. **Submit a post:** choose a joined campaign and provide a public HTTPS post URL. The server recognizes supported TikTok video, Instagram post/reel, and YouTube video/Short URLs; canonicalizes URL fragments/tracking query, checks the campaign supports the platform and remains active, requires membership, and prevents duplicate URLs (including concurrent duplicates through a database uniqueness constraint).
4. **Review:** each clip starts PENDING. Admins can approve, reject with a reason, or flag it for follow-up. The creator dashboard shows recent submissions and their review status/rejection reason; a creator cannot approve their own clip.
5. **Views and earnings:** the dashboard shows campaign membership, submission status, the latest available snapshot views, an approximate recent views history, and pending/approved/paid earning totals. These numbers depend on snapshots and admin approval; they do not guarantee payment.

The creator server actions currently implement joining and clip submission. **There is no creator-facing action in the current dashboard/actions that creates a payout request, and no creator payout-method management form was found.** The payout schema, admin queue, and admin processing flow exist, but should be understood as backend/admin infrastructure rather than a complete creator cash-out journey. The previous report wording “payout history/request infrastructure” overstated the user-facing implementation and is corrected here.

### 4. Brand workflow (`/brand`, `/brand/campaigns/new`, `/brand/billing`)

- A BRAND user can access only brand profiles owned/linked to that account. The dashboard summarizes campaigns, recent submissions, top approved clips, and funding requests. It links to campaign creation, billing, and a CSV report endpoint. If no profile is linked, the user is prompted to contact PACLIPS.
- The campaign wizard collects title, clipping/UGC type, category, a detailed brief, do/don’t rules, CPM-style rate per 1,000 views, total budget, platforms, languages, regions, optional dates, thumbnail URL, and optional content-folder URL. Input validation checks date ordering, dollar amount format, secure links, minimum amount, and required text. New campaigns enter `PENDING_REVIEW`; they are not immediately public.
- PACLIPS admins approve or reject campaign terms. Approval requires the associated brand to be verified. Campaigns become public only once approved and otherwise remain pending/rejected.
- Brand users can update a campaign title/brief for DRAFT, ACTIVE, or PAUSED campaigns; pause and resume active campaigns subject to budget/date constraints. The source implements those specific edits; this is not a general editor for every campaign field.
- The dashboard surfaces campaign submissions and approved work. The report endpoint exports campaign/submission data filtered to the requesting brand’s ownership, rather than all brands.
- Billing lets a brand request manual bank-transfer funding for a brand and optionally a campaign, with an amount and transfer reference. A request is not money received and does not affect campaign budget until an admin verifies funds. Admin confirmation creates a transaction and, for a campaign-linked request, atomically increments that campaign’s budget. Requests can be rejected without a transaction/budget change.
- Funding supports only manual bank transfer. Stripe is disabled and checkout/webhooks are not implemented. Bank details are shared out-of-band by the business.

### 5. Admin operations (`/admin`)

- **Overview:** queue counts and platform snapshot, paid payout totals, recent audit trail.
- **Approvals:** approve brand profiles; approve/reject campaign submissions (approval is blocked until the brand is verified); confirm or reject manual funding requests; review Agent API proposals. Accepting an Agent proposal only records the decision; it does not run the proposed action.
- **Submissions:** inspect pending public post links and creator/campaign context; approve, reject with a reason, or add a human follow-up flag. A flag is not an automatic rejection. Existing flagged records remain visible for follow-up.
- **Views & earnings:** inspect approved submissions and add manually verified counts with an HTTPS evidence URL and note. The UI does not upload or host screenshots. Each snapshot can trigger anomaly review flags and recalculates campaign earnings.
- **Payouts:** see the payout records that exist, export a CSV of requested/approved payouts, approve/reject requests, and mark approved transfers paid with a transfer reference. Marking paid records an immutable manual transaction and updates creator paid/approved balances. Payouts are manually sent outside the app. Note the missing creator-side payout-request creation flow described above.
- **Leads CRM:** review website inquiries, status, outreach drafts, sent email and inbound thread replies; update pipeline states, prepare replies, and approve/send admin-written or AI-assisted replies. AI text is a draft requiring human approval.
- **Users:** inspect role, linked brands and activity counts. This is a directory/read-only view; role changes, suspensions, or account deletion controls are not implemented here.
- **Campaigns:** browse campaign status, spend/budget, member/submission counts, and public page links. This is an overview rather than a broad campaign editing console.
- **Analytics:** aggregate user roles, campaign states/budgets/spend, submission states, lead states, snapshots/views, calculated earnings, confirmed brand funding, and recorded payout totals.
- **Audit:** view recorded administrative and system actions for accountability.
- **Settings:** display code/deployment defaults such as platform fee, minimum payout, reference rate, PKR display rate, funding/payout mode, and campaign categories. It is read-only; configuration changes require code/environment changes and a release.
- **Agents:** create/rotate/revoke keys, manage scopes and IP allowlists, set sandbox-only behavior, pause access globally, configure/pause webhook endpoints, and inspect delivery outcomes.

### 6. Inquiry, lead CRM, and email workflow

- The shared business inquiry dialog validates brand/contact details and secure website/social URLs. It includes a honeypot, no-store invalid/spam responses, process-local throttling plus an email-based daily cap, and a cap on submitted links.
- A valid inquiry is stored as a `Lead` with NEW status. The service fetches bounded public website context from the first supplied URL, asks the configured outreach adapter for an opening draft (mock by default; optional OpenAI-compatible configuration), saves an outbound draft message, notifies admin accounts in-app, and queues a `lead.created` Agent event.
- When Resend and sender settings are valid, the first outreach/admin alert can be emailed. The lead becomes CONTACTED only after successful outreach delivery. Mock or failed sending leaves a draft and visible status; no real delivery is claimed from mock mode.
- Inbound mail is accepted through `/api/webhooks/inbound-email` using a configured shared secret and provider-neutral payload, then attached to the matching lead thread. The endpoint is not described as validating a vendor-native signature; deployment should use a trusted transformation/relay and TLS.
- Admins can update statuses (NEW, CONTACTED, QUALIFIED, CONVERTED, LOST), see message chronology, prepare a response, and explicitly approve sending. LLM output is untrusted draft content and never auto-sent without the human workflow.
- Rate limiting uses process memory and is not shared across multiple app instances. The configured trusted-proxy client-IP flow requires the proxy to overwrite and HMAC-sign the exact IP header; unsigned forwarding headers must not be trusted.

### 7. Views, review signals, and earnings engine

- Each submission can have timestamped `ViewSnapshot` records with count, source, and optional HTTPS evidence URL. The default view provider is manual. If configured, the YouTube adapter reads public statistics via the official YouTube Data API; TikTok and Instagram are not scraped or automatically verified.
- A protected scheduled endpoint (`POST /api/jobs/views/sync`) processes up to 30 due approved submissions per batch. Successful supported capture schedules the next check around six hours later; manual/unsupported platforms are deferred, and provider failures back off up to 24 hours. A bearer secret is required.
- A first snapshot at 100,000+ views or a jump of at least 10,000 views and 10x the prior count adds a review flag/audit event. This is a review signal only, not proof of fraud, and never auto-rejects a post. Platform account ownership verification, bot detection, and private evidence storage are not implemented.
- For approved submissions, rate is campaign-specific and stored in cents. Current amount calculation is `floor(views / 1,000) × campaign rate`, capped by available campaign budget. Allocation is oldest submission first, with paid earnings reserved first. Recalculation updates existing unpaid earning rows instead of duplicating them, and updates campaign spent amount.
- Creator earnings are therefore calculated estimates/ledger state. Funding, brand cash balances, taxation, currency conversion, fees, and automatic payout execution are not connected into a complete financial settlement system. `site.config.ts` contains reference values (10% platform fee, $25 minimum payout, 280 PKR/USD) but admin settings are read-only and the PKR figure is explicitly not a live FX rate.

### 8. Agent API and external automation

- Base path: `/api/agent/v1/*`; intended for an external client such as Hermes over HTTPS. It supports scoped reads for leads, brands, campaigns, submissions, views, fraud flags, payouts, stats, approvals, reports, and webhooks. List responses are cursor-based and capped at 50; responses are no-store.
- Low-risk writes include lead status changes, internal lead notes, unsent reply drafts, submission flags, and stored reports. High-impact actions go through `POST /approvals` and appear in the admin human-review queue. The API has no endpoint that directly moves money, bans users, edits campaign terms, bulk-approves posts, or sends brand email.
- API keys are random, stored as hashes, named/prefixed, scoped, optionally IP-limited, rate-limited per minute, revocable, rotatable, optionally expiring, and can be sandbox-only. The admin kill switch disables API authentication; control-store failure fails closed.
- The webhooks subsystem stores endpoint secrets encrypted (AES-GCM), allows configured exact hostnames, queues selected event types, signs timestamp plus raw JSON body with HMAC-SHA256, refuses redirects, and retries with backoff up to eight attempts. A scheduled dispatcher handles a bounded batch. `AGENT_WEBHOOK_DISPATCH_SECRET`, encryption key, host allowlist, and scheduler are required for operation. Signed delivery/retry and positive trusted-proxy allowlist behavior remain unverified in runtime acceptance.
- Event types include lead created/replied, submission created/flagged, payout requested, and campaign submitted. The payout-request event is defined, but the current app has no creator payout-request mutation to produce it.
- OpenAPI and a Hermes skill guide are included. Hermes is expected to run separately and use the HTTP API, not connect directly to the database.

### 9. Data model and lifecycle map

The PostgreSQL schema stores Auth.js users/accounts/sessions; roles; creator profiles and social accounts; brands; campaigns and memberships; submissions and view snapshots; earnings; payout requests and transactions; brand funding requests; lead messages; notifications; audit logs; Agent API keys/control/proposals/notes/reports/webhook endpoints/deliveries. Most monetary values are integer cents. Unique constraints protect emails, campaign slugs, membership pairs, submission URLs, one earning per submission, and one transaction per funding request. Foreign keys define deletion behavior to preserve financial records and campaign/submission history.

Typical state lifecycles are:

- Campaign: `DRAFT` → `PENDING_REVIEW` → `ACTIVE` ↔ `PAUSED`, then possibly `COMPLETED`; rejection ends in `REJECTED`.
- Membership: `JOINED` / `ACTIVE` / `COMPLETED` / `LEFT`.
- Submission: `PENDING` → `APPROVED` or `REJECTED`; independent flags can be added for follow-up.
- Earning: `PENDING` / `APPROVED` / `PAID` (paid items are preserved during recalculation).
- Funding request: `REQUESTED` → `RECEIVED` or `REJECTED`; only received creates a funding transaction.
- Payout: `REQUESTED` → `APPROVED` → `PAID`, or `REJECTED`; paid records a manual payout transaction.
- Lead: `NEW` → `CONTACTED` → `QUALIFIED` → `CONVERTED` or `LOST` (admins manage the pipeline).
- Agent proposal: `PENDING` → `APPROVED` or `REJECTED`; this decision has no direct business side effect.

### 10. Supporting tools, deployment, and data

- `prisma/seed.ts` and `prisma/seed-campaigns.ts` populate fictional demonstration users/brands/campaigns/submissions/view histories. Seeded accounts have no passwords. Seed commands mutate the selected database and must never target production.
- `scripts/scrape-content-rewards.ts` is a separate public-page research/export utility. It does not log in, access gated assets, download media, write campaign rows, or activate copied offers. Exported research is not automatically licensed campaign content.
- QA scripts guard acceptance DB operations to local `127.0.0.1` and database `party_qa`; acceptance fixtures can create/delete records. Deployment docs cover managed Node hosting or Ubuntu + PM2/Caddy, Postgres migrations, encrypted backup approach, scheduled view sync, and webhook dispatch. Docker and Vercel are not the documented deployment paths.
- Available checks/scripts include ESLint, TypeScript, Vitest, Playwright, Prettier, production build, Prisma generation/migrations/seeding, and guarded acceptance. A feature being present in code is not equivalent to its external integration or role journey being verified.

### 11. Functionality gaps that affect real users

- No creator-side payout request creation or payout-method editing was found; automated payouts are not present.
- No card checkout/Stripe funding, automatic creator payments, S3/R2 media upload, screenshot evidence upload, or TikTok/Instagram scraping/API integration is configured.
- Real login requires owner OAuth/email setup; role-authenticated creator/brand/admin end-to-end test coverage is incomplete.
- Legal text, site contact channels, production domain, sender identities, policy choices, campaign catalog/art, payment instructions, supported-country/tax/currency decisions all need owner setup/review.
- Broad QA is partial; production deployment, backup restore, accessibility/performance/security scans, and Agent webhook runtime behavior remain outside proven acceptance evidence. See [QA_REPORT.md](../QA_REPORT.md), [ACCEPTANCE_REPORT.md](../ACCEPTANCE_REPORT.md), [OWNER_INPUTS.md](../OWNER_INPUTS.md), and [HANDOFF.md](../HANDOFF.md) for detail.

## Product and architecture

- **Framework:** Next.js App Router, React, strict TypeScript, Auth.js.
- **Database:** PostgreSQL with Prisma 7 and checked-in migrations; amounts use integer cents.
- **UI:** Tailwind CSS, design tokens, responsive layouts, light/dark themes, reduced-motion behavior, CSS artwork, and replaceable image slots.
- **Validation and access:** Zod validation and role-aware server authorization for creator, brand, admin, and agent capabilities.
- **Tests:** Vitest, Playwright, ESLint, TypeScript, and a guarded QA database runner.
- **Deployment guidance:** standard Node hosting or Ubuntu VPS with PM2/Caddy and PostgreSQL. The project deliberately does not use Docker or Vercel.

The current brand is **PACLIPS**. The active wordmark is `components/brand/PaclipsLogo.tsx`, with the matching app icon at `app/icon.svg`. The imported source brief still uses its internal source label; public campaign copy is PACLIPS-managed and must only be published with the recorded reuse permission.

## Implemented product areas

### Public site and discovery

- Home page with the “Clip it. Post it. Get paid.” positioning, campaign preview, creator/brand entry points, and the business inquiry modal.
- Campaign listing with active offers, campaign cards, category tabs, search/filter/sort controls, URL-persisted query state, and pagination.
- Campaign detail pages with brief, rules, pay rate, budget progress, and logged-out Join sign-in routing.
- Trending, new-campaign, and reference-reel discovery sections.
- For Creators, For Brands, login/signup, contact, terms, privacy, content guidelines, and data-deletion information routes.
- Light and dark themes, responsive layout, reduced-motion support, accessible keyboard controls, and missing-image fallback rendering.

The product includes fictional campaign artwork and demo records. The Content Rewards exporter is a separate, read-only research utility; its output is ignored and is not used to activate or seed copied campaigns.

### Creator workflows

- Creator dashboard, campaign membership, clip submission, submission status/rejection reason, and views/earnings summaries. Payout tables and an admin processing queue exist, but the current creator dashboard/actions do not implement payout request creation or payout-method editing.
- Submission validation includes supported platform/URL checks and duplicate prevention.
- Earnings are calculated deterministically from verified views and campaign rates, subject to remaining campaign budget; recalculation is designed not to double count.
- View collection is manual by default. YouTube can use its official Data API when configured; TikTok and Instagram are not scraped.

Authenticated creator money and submission journeys were not covered by the latest Group A+B acceptance run. The underlying implementation and earlier user-run checks are documented, but must be tested against role-authenticated QA accounts before relying on them.

### Brand workflows

- Brand inquiry entry and a campaign creation wizard for approved brand users.
- Campaign management, submissions/performance views, report export, and billing pages.
- Brand funding uses manual bank transfer confirmation. Stripe is disabled and should not be treated as implemented live payment processing.

End-to-end brand signup/approval, campaign wizard, funding, pause/resume, analytics, and export remain outside the latest acceptance coverage.

### Admin workflows

- Admin overview and tools for brand/campaign approvals, submissions, payouts, lead CRM, users, campaign management, analytics, views, settings, audit records, and Agent API controls.
- Admin confirmation is the human control point for moderation and manual funding/payout operations.
- Consequential Agent API proposals remain pending until an admin decision and do not automatically execute the requested financial or moderation action.

Authenticated admin operational flows beyond the tested business lead CRM scenario still need acceptance tests.

### Leads and outreach

- Inquiry form with validation, honeypot behavior, throttling, and no-store handling for invalid/spam submissions.
- Lead pipeline records a lead, creates a short outreach draft through a mock LLM by default, and records the thread for the admin CRM.
- Inbound email webhook handling can attach replies to an existing thread.
- Resend and a configured sender are required for real delivery. Mock behavior was used for acceptance; no real email was sent.

### Agent API

- Scoped, hashed API keys with rotation/revocation, optional IP controls, sandbox-only mode, rate limiting, and a global kill switch.
- Versioned Agent API reads and low-risk writes, human-reviewed proposal endpoints, audit records, webhook outbox, HMAC signing/retries, OpenAPI documentation, and Hermes integration instructions.
- Runtime checks recorded so far include allowed/denied scopes, key rotation/revocation, kill-switch behavior, a 429 rate-limit response, and pending approval proposal behavior.
- Positive trusted-proxy IP allowlist operation and signed webhook registration/delivery/retry remain unverified. A payout-request webhook event is defined, but the current creator payout request path does not emit it. Agent proposals do not perform the consequential action themselves.

## Data and integrations

### Database and demo data

The Prisma schema covers users and roles, creator/social profiles, brands, campaigns and memberships, submissions and view snapshots, earning/payout/transaction records, lead messages/notifications/audit history, and Agent API controls/keys/proposals/webhooks.

The guarded QA migration and seed ran against the local `127.0.0.1` `party_qa` database only. Seed output documented 12 fictional brands, 24 campaigns, 60 creators, 300 submissions, and sample view histories. The QA report states that no hosted database was contacted for this run. Acceptance fixtures use fictional records and mock adapters.

### Real integrations versus defaults

| Capability | Current behavior |
| --- | --- |
| Authentication | Auth.js; Google/OAuth/email providers need owner credentials and callback configuration. |
| Database | PostgreSQL; owner supplies a production database and secrets. |
| Lead AI | Mock provider by default; configurable LLM adapter. |
| Outreach email | Mock in QA/default; Resend needs a verified sender and inbound webhook configuration. |
| Brand funding | Manual bank transfer and admin confirmation. |
| Creator payout | Manual admin-reviewed workflow; no automatic payment gateway. |
| View verification | Manual default; official YouTube API adapter is optional; no TikTok/Instagram scraping. |
| Media upload | Replaceable local image slots; no configured S3/R2 upload integration. |
| Background work | Scheduled endpoints are documented, but a general pg-boss worker service is not installed as an active capability. |
| Agent webhook | HMAC and retry code exists; external receiver and scheduler need configuration and runtime acceptance. |

## QA and evidence

### Latest verified acceptance: Group A and B

Date: 2026-11-15. Database environment: guarded local `party_qa`; fictional test records only.

| Scenario | Result | Evidence |
| --- | --- | --- |
| A1: Start Earning, active campaign cards, paused/draft exclusion | PASS | `tests/acceptance/campaigns-list.spec.ts`; `qa/screenshots/acceptance-A-campaigns.png` |
| A2: tabs, search, filters, sort, and URL state after refresh | PASS | `tests/acceptance/campaign-filters.spec.ts`; `qa/screenshots/acceptance-A-campaign-filters.png` |
| A3: campaign details and logged-out Join routing | PASS | `tests/acceptance/campaign-detail.spec.ts`; `qa/screenshots/acceptance-A-campaign-detail.png` |
| A4: reels, Trending, and New sections | PASS | `tests/acceptance/campaign-shelves.spec.ts`; `qa/screenshots/acceptance-A-campaign-shelves.png` |
| B1: global inquiry popup, invalid input, no stored lead | PASS | `tests/acceptance/brand-inquiry-validation.spec.ts`; `qa/screenshots/acceptance-B-inquiry-validation.png` |
| B2: mock outreach, lead CRM/thread, NEW→CONTACTED, inbound reply | PASS | `tests/acceptance/brand-inquiry-thread.spec.ts`; `qa/screenshots/acceptance-B-inquiry-thread.png` |
| B3: honeypot and repeated-submit throttling | PASS | `tests/acceptance/brand-inquiry-rate-limit.spec.ts`; `qa/logs/acceptance-a-b-run.md` |

The guarded acceptance command ran eight Playwright tests with one worker (seven scenario tests plus the screenshot capture test). Lint, typecheck, Vitest (25 tests across 10 files), and the production build passed as recorded in `ACCEPTANCE_REPORT.md`. Five migrations were applied through the guarded QA migration path.

Eighteen screenshots are in `qa/screenshots/acceptance-{campaigns,detail,inquiry}-{390,768,1440}-{light,dark}.png`. They are evidence for a person to inspect. Design quality, text overlap by human judgment, and a dedicated console/overflow/missing-assets audit were not marked passed.

Other historical evidence includes a public-only Playwright suite of three passing tests, public route smoke/crawl checks, theme toggles, and unauthenticated route/API behavior. Those results do not prove authenticated role journeys.

## Outstanding work and release risks

1. **Acceptance Groups C–H:** Creator and brand journeys (C/D), admin workflows and authorization matrix (E/F), Agent runtime/webhooks and visual technical scans (G/H) are not complete. Continue in the requested group order, against the guarded disposable QA database.
2. **Authenticated role coverage:** Seeded users do not themselves establish usable password logins; OAuth/test-session setup is needed to exercise creator, brand, and admin pages in Playwright.
3. **Agent integration:** Exercise a positive IP allowlist behind a trusted proxy and signed webhook registration, dispatch, retry/backoff, and kill-switch behavior using a local test receiver. Do not enable proxy trust without a proxy that overwrites and signs the client IP headers.
4. **Security review items:** Prior QA source review called out a DNS-rebinding window between validating and fetching lead website context, and missing resolved-destination validation at webhook dispatch. These were code-review findings, not successful exploit demonstrations, and are not marked fixed by the Group A+B report. Reassess and add regression coverage before production sign-off.
5. **Legal and ownership:** `OWNER_INPUTS.md` still has domain, monitored contact, social/community/booking links and business policy placeholders. Terms, privacy, content rules, and deletion handling need owner/legal approval. Data deletion currently describes a manual request rather than an automated deletion capability.
6. **Content:** Replace or approve sample campaigns and replace image slots with owner-provided assets. Missing production artwork can fall back to placeholders. Do not use the public research JSON as licensed PACLIPS campaign content without authorization and review.
7. **Production configuration:** Configure production PostgreSQL, strong independent Auth.js secret, OAuth callbacks, verified email sender, and only the integrations the business is ready to operate. Never run fictional seed data against production.
8. **Operations:** Follow `docs/DEPLOYMENT.md`, choose managed Node hosting or VPS, configure monitoring and the external scheduler if needed, and actually perform a backup restore drill. Guides/scripts are not proof that production deployment, backup, or restore has been exercised.
9. **SEO and accessibility:** This update adds `robots.ts`, `sitemap.ts`, and a generated Open Graph image; `NEXT_PUBLIC_SITE_URL` must be set to the real domain. Lighthouse/Axe audits were not run.
10. **Dependency advisories:** Historical full dependency audit reported seven moderate advisories in development tooling; production-only audit reported zero advisories. No automatic updates were applied because changing the lockfile requires validation.

## How to run and check locally

Use Node.js 22 LTS, npm, and PostgreSQL. On Windows PowerShell, follow `README.md` and `docs/DATABASE_SETUP.md`; typical development commands are:

```powershell
npm.cmd install
npm.cmd run db:generate
npm.cmd run db:migrate -- --name init
npm.cmd run db:seed
npm.cmd run dev
```

Do not run migrations or seeds against shared/production databases unless intentionally performing a reviewed release operation. Acceptance tests are destructive to their database fixtures and must use the explicit local QA guard described in `docs/QA_ACCEPTANCE.md`; never point them at Supabase or production.

## Repository status

The prior project snapshot identified local commit `c1ac4b6` on `master` and no configured remote. This report was extended after marketplace implementation edits on 2026-11-18. No Git status, diff, commit, build, tests, migration, seed, or browser check was run for those edits, so repository cleanliness and compilation are unknown.

## Marketplace completion update (2026-11-18)

These are source-level additions after the older Group A+B QA evidence above. They are not runtime-verified. The new migration is `prisma/migrations/20261118000000_marketplace_completion/migration.sql`; it is checked in as a source file but has not been applied in this task.

### Creator workflow additions

- Creators can save a payout method for supported provider types. Method details are encrypted with AES-256-GCM using a persistent environment key; the creator-facing list displays only masked details.
- Payout requests are available against approved, unreserved earnings, use integer cents, and allocate oldest eligible earnings first. Requested, approved, and paid requests reserve the related earnings to prevent duplicate withdrawals. Admins can approve, reject, or record manual payment; rejecting releases allocations and recalculates the campaign earning distribution.
- Creators can request social profile verification by placing a generated code in their public bio. Admins manually review the profile before approval. A global switch or per-campaign setting can require a verified profile before submission. This does not independently prove ownership of every submitted post.
- Dashboard notification inboxes provide in-app read/unread handling for new notifications.

### Brand and admin workflow additions

- Brand campaign creation can require creator social verification. Existing manual funding remains: a funding request does not increase the campaign budget until an admin confirms receipt.
- Admins can change creator/brand roles, link or create brand profiles, suspend/restore accounts, and anonymize a user after email confirmation. The account tools write audit records and protect self/administrator invariants.
- Admins review social verification requests, payout requests and payout destination details, and can pause/resume/complete campaigns with a recorded reason.
- Campaign maintenance can be called by an authenticated scheduler to complete ended or exhausted campaigns, write a milestone/audit event, and notify brand owners and participating creators.

### Platform, security, and deployment additions

- An optional Apify adapter supports configured TikTok/Instagram view retrieval. It sends one URL and an API-side per-run charge cap to an owner-selected actor. No actor or API credential is bundled; the owner must verify actor compatibility, costs, and platform terms. Direct platform scraping is not implemented.
- Lead throttling is backed by PostgreSQL so multiple app instances share the buckets. Inbound-email deliveries require an event ID whose hash is recorded to ignore replayed IDs; request bodies are limited to 64 KB.
- Website context fetches and outbound webhooks use validated, pinned public DNS addresses to reduce DNS-rebinding/SSRF risk. Runtime security tests remain outstanding.
- Added search crawler rules, a public sitemap, and a generated 1200×630 social preview image. Canonical links use `NEXT_PUBLIC_SITE_URL`; its placeholder must be replaced before release.
- Added configuration and runbook notes for key backup, the Apify actor, and the campaign maintenance scheduler. A real scheduler setup, key recovery test, and backup restore drill are still outstanding.

### Verification boundary for the update

Per the owner's instruction, no commands were run. The Prisma migration has not been applied, Prisma Client has not been regenerated, and none of the added unit or acceptance test sources has been executed. Build/typecheck, migration review against a disposable QA database, browser QA, accessibility/performance audits, integration checks, and backup/restore verification remain required. Do not treat the implementation descriptions in this section as test passes or production readiness.

## Content Rewards-style marketplace parity update (2026-11-18)

Campaign workflows support campaign-specific review modes, access rules, payment models, view windows, holds, and creator fees. New campaigns default to 0% creator fee; any nonzero fee is disclosed on the campaign brief and in the creator dashboard. Apply checked-in migrations with `npm run db:deploy` before release; migration state must be verified per environment.

### Campaign setup, access and discovery

- Brands can configure CPM or flat-per-post compensation, optional per-clip minimum and maximum, platform-specific CPM rates with campaign-rate fallback, application questions, and an open/application/private access mode.
- Private campaigns receive a unique invite token and are excluded from public campaign discovery. Access is gated by that token on the campaign page and join action.
- Application campaigns require a connected verified social account from a supported platform. Brand or admin review is routed using the campaign's review mode; approval creates campaign membership, and both decisions are audited and notify the creator.
- Brands can opt into reviewing their own campaign submissions. Admins can still flag them, but the regular approval action only applies to admin-reviewed campaigns. Rejection reasons must match a configured `don't` rule or text in the campaign brief. Creator appeals enter an admin second-review queue.
- Discovery adds payment-model and access filters, keeps private campaigns out of public listings, and shows remaining budget. Global creator rules are linked from the submission form.

### Earnings and withdrawals

- The earnings calculator uses integer cents, baseline-adjusted views, campaign windows, CPM platform fallback, flat-post thresholds, optional per-clip floors/caps, and campaign budget allocation.
- Settlement timestamps are stable relative to submission time; configured earning periods and holds delay withdrawal availability. Creator fee is represented as gross, fee, and net cents, and the withdrawal screen reports settled net funds.
- Payout requests reserve gross earning allocations while asking for a net transfer; payout admin screens show gross/fee/net, and the recorded transfer transaction uses the net amount. A narrow admin action can reverse an unsettled, unpaid earning only when it is not reserved by a payout. The action records a negative internal-ledger adjustment and an audit entry. Paid, settled, or reserved earnings are excluded from this automatic reversal path.
- Creator dashboard surfaces queued submission count, approved earnings still arriving under a hold, and received earnings from completed transfers. Rejected submissions show the reason and allow a single appeal.

### Remaining implementation and verification boundaries

- The new schema migration must be reviewed and applied only to a disposable local `party_qa` database; regenerate Prisma Client afterward. New schema/client usage currently has no runtime or typecheck confirmation.
- The external Apify provider must be configured with an owner-reviewed actor and `APIFY_PUBLISHED_AT_FIELD` for reliable recency checks. Unsupported publish timestamps are flagged for manual review. No scraping actor or platform credential is bundled.
- Brand moderation policy, fee/round/hold policy, legal rules, minimum withdrawal, payout provider, tax treatment, and post-settlement reversal process remain owner decisions in `OWNER_INPUTS.md`.
- No commands, builds, tests, migration, seed, browser session, or Git operation was run for this phase. P1 is not verified, so P2 work has not started. No test pass, deployment readiness, or production parity claim should be inferred.
