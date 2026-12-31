# PACLIPS owner inputs

Replace these placeholders before production launch. Keep private values in the host's secret manager or an ignored local `.env` file.

## Release gate

The local environment-format check passed for this workspace. It does not verify database connectivity, Google API access, the deployed environment, or the Apps Script edit trigger. Before public launch, apply the reviewed Prisma migrations, run the project's build and release checks in the deployment pipeline, confirm the production secrets and domain, and complete the legal, funding, payout, and support decisions below. The launch lock is opt-in; production defaults to the usable website.

| Value | Current placeholder | Where to set it |
| --- | --- | --- |
| Public site domain | `paclips.example.com` | DNS, Caddy/host settings, Auth.js callback URLs |
| Canonical public URL | `https://paclips.example.com` | `NEXT_PUBLIC_SITE_URL` for metadata, social previews, robots.txt and sitemap.xml |
| Contact email | `hello@example.com` | `NEXT_PUBLIC_CONTACT_EMAIL` (monitored address; must be set before build) |
| WhatsApp number | Empty | `content/site.config.ts` |
| Booking link | Empty | `content/site.config.ts` |
| Community URL | Empty | `content/site.config.ts` |
| Social profile URLs | Empty | `content/site.config.ts` |
| Brand logo | Refreshed PACLIPS layered play mark | `components/brand/PaclipsLogo.tsx` and `app/icon.svg` |
| Creator rate, fee, payout minimum, PKR display rate | Sample configuration values | `content/site.config.ts`; confirm business policy before launch |
| Sourced campaign creator share | Creator-facing pool/rates and creator settlement are 75% of the source campaign amounts; PACLIPS retains 25% before transfer and FX costs. This applies to every sourced campaign. | `PARTNER_CREATOR_SHARE_BPS = 7_500` in `server/partner-campaigns/manual.ts`; keep listing, brief, dashboard, and settlement calculations aligned |
| Brand-created campaign creator terms | The 25% sourced-campaign adjustment does not apply. The brand sets creator compensation in its campaign terms; any separate creator fee defaults to 0 basis points. | Campaign `creatorFeeBps` and the approved campaign offer; disclose any nonzero fee before publication |
| Brand platform fee | Campaign-linked brand funding deducts 10% before the net amount is credited to the campaign pool; general funding is not allocated automatically | `Campaign.platformFeeBps`; the billing form must disclose the fee and net pool credit before a brand requests a transfer |
| Minimum/maximum per-clip earnings | No minimum and no cap by default | Campaign `minimumClipCents` / `maximumClipCents`; choose optional client policy values |
| Payment models and platform rates | CPM only; platform-specific rates fall back to the campaign CPM | Campaign payment model and TikTok/Instagram/YouTube rate fields; confirm whether flat-per-post should be available to brands |
| Campaign access and review | Open access and PACLIPS admin review by default | Per-campaign access type: open/application/private; review mode: admin/brand. Confirm brand moderation responsibilities |
| Baseline, earning window, rounds, and hold | Submission baseline opt-in; window, period, and hold default to 0/off for existing behavior | Per-campaign `trackFromSubmission`, `earningsWindowDays`, `earningPeriodDays`, and `holdDays`; confirm the window/round/hold policy |
| Submission recency | Disabled by default | Per-campaign `submissionWindowMinutes`; provide platform API permissions for reliable publish-time checks |
| Creator withdrawal limits | Current code uses PKR 1,000 minimum and PKR 80,000 maximum; confirm the policy and supported regions before launch | `content/site.config.ts`; campaign pool amounts and eligible earnings remain separate from withdrawal limits |
| Rules applying to every campaign | Draft PACLIPS rules require client approval | `content-guidelines` and submit-time rules; approve original wording and moderation policy |
| Terms/privacy legal review | Public copy is general and does not identify the contracting entity, governing law, processors, retention periods, or jurisdiction-specific rights | Legal counsel must approve or complete these details before launch |
| PostgreSQL connection | Not provided here | `DATABASE_URL` secret |
| Auth.js secret and OAuth/email providers | Not provided here | `AUTH_SECRET`, `AUTH_GOOGLE_*`, `AUTH_RESEND_KEY`, `AUTH_EMAIL_FROM` secrets |
| Verified mail sender and inbound webhook secret | Not configured | `AUTH_EMAIL_FROM`, `INBOUND_EMAIL_WEBHOOK_SECRET` secrets and Resend dashboard |
| View sync provider and job secret | Manual by default | `VIEW_PROVIDER`, `YOUTUBE_DATA_API_KEY`, `VIEW_SYNC_SECRET` secrets |
| Optional TikTok/Instagram authorized view source | Disabled by default; owner must select a vetted actor and confirm its platform terms, output fields, and pricing | `APIFY_API_TOKEN`, `APIFY_ACTOR_ID`, `APIFY_URL_FIELD`, `APIFY_VIEWS_FIELD`, `APIFY_PUBLISHED_AT_FIELD`, `APIFY_MAX_TOTAL_CHARGE_USD`, `APIFY_TIMEOUT_SECONDS` |
| Brand campaign moderation | Off by default: campaigns use PACLIPS admin review; brand review is an explicit per-campaign opt-in | Approve rejection standards, appeals escalation, and brand reviewer training before enabling `reviewMode=BRAND` |
| Creator earnings settlement | Campaign-specific; the brand wizard currently defaults to a 7-day earning period and 3-day hold, while seeded house drafts use schema defaults | Confirm each campaign's earning period, hold, fee, rounding, and payout eligibility before approval |
| Earning reversals | Only unsettled, unreserved earnings can be reversed automatically; settled/paid amounts require a separate audited manual resolution | Confirm post-settlement dispute process and who may authorize ledger adjustments |
| Payout detail encryption key | Not configured | `PAYOUT_METHOD_ENCRYPTION_KEY`: persistent base64-encoded 32-byte random key; back up securely and never rotate without re-encrypting saved methods |
| Campaign maintenance scheduler | Daily Vercel Hobby schedule is configured in `vercel.json`; it stays unauthorized until a strong `CRON_SECRET` (or `CAMPAIGN_MAINTENANCE_SECRET`) is set in Vercel | Vercel Hobby runs once daily; use an external scheduler or a higher plan for more frequent view sync |
| Creator social verification policy | Global override defaults false; new brand campaigns and PACLIPS launch drafts require a manually verified posting account | `REQUIRE_VERIFIED_SOCIAL` plus per-campaign settings; confirm the creator-friction and anti-impersonation policy |
| LLM provider | Mock by default | `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` secrets/config |
| Funding provider | Manual bank transfer | `PAYMENT_PROVIDER`; Stripe remains disabled until separately implemented and enabled |
| First administrator | No production admin exists on a fresh database | Sign in once with the verified owner email, then run `ADMIN_BOOTSTRAP_CONFIRM=yes npm run admin:grant -- owner@your-domain.com`; the command only promotes an existing unsuspended account |
| Admin alert recipients | Empty | `ADMIN_ALERT_EMAILS` secret/config |
| Payout methods and supported regions | Not selected | Choose allowed payout providers, countries/regions, identity checks, transfer references, and operational owner before accepting real payout details |
| Retainer and pool payout policy | CPM, flat-per-post, retainer, and pool calculations exist in code, but business policy and funding responsibilities are not approved | Confirm eligibility, contribution/allocation rules, settlement, fees, dispute handling, and campaign controls before enabling each model |
| Sound and Logo campaign rights | Not defined; these campaign types are not implemented | Define rights ownership, license scope, permitted reuse, territory, duration, and takedown process before development |
| X and Meta platform integrations | No developer apps or permissions configured | If enabled later, supply approved X and Meta developer apps, API access, redirect URLs, scopes, review status, and platform-policy approval |
| Draft media uploads and storage | Current route accepts up to 4 MB and stores bytes in PostgreSQL; no object store or retention job is configured | Keep launch volume small; move to a private object store, add retention/deletion and scanning, and update access controls before scaling uploads |
| Support chat | No provider or workflow selected; feature not implemented | Select support provider, staffed hours, retention/privacy rules, escalation process, and owner before development |
| Brand teams and agencies | Roles and access policies not defined; feature not implemented | Define invitations, team roles, agency-to-brand relationships, account ownership, billing access, and audit requirements |
| View-integrity or risk score | No scoring policy or model defined; feature not implemented | Define signals, thresholds, appeal process, retention, and ensure scores trigger human review rather than automatic punitive action unless separately approved |
| Creator onboarding checklist | Requirements and completion criteria not defined; feature not implemented | Select required profile, social verification, policy acknowledgement, and payout setup steps and whether any step blocks campaign access |
| Public campaign launch funnel | Launch is currently sales-led; PACLIPS House drafts remain unpublished while waiting for a verified client/funding source | Approve client qualification, pricing, moderation, and lead handoff; never publish a pool until a real transfer is confirmed |
| Ledger reconciliation and financial retention | No reconciliation policy or report is implemented | Define accounting source of truth, reconciliation cadence, acceptable variance, correction/approval process, record retention, and responsible operator |
| QA and accessibility acceptance bar | Public Playwright smoke tests exist; no Lighthouse/Axe thresholds or release sign-off owner is recorded | Set target devices, performance/accessibility thresholds, browser matrix, and who approves visual and accessibility results |

Confirm legal entity, terms, privacy/deletion contact, campaign rules, moderation policy, supported countries, tax handling, currency display, payment details, platform fee, minimum payout, view provider/actor, scheduled-job cadence, and support response expectations with the owner before launch. Demo accounts and records are fictional and must not be promoted to production users.

