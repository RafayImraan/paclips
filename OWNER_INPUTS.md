# PACLIPS owner inputs

Replace these placeholders before production launch. Keep private values in the host's secret manager or an ignored local `.env` file.

| Value | Current placeholder | Where to set it |
| --- | --- | --- |
| Public site domain | `paclips.example.com` | DNS, Caddy/host settings, Auth.js callback URLs |
| Canonical public URL | `https://paclips.example.com` | `NEXT_PUBLIC_SITE_URL` for metadata, social previews, robots.txt and sitemap.xml |
| Contact email | `hello@example.com` | `NEXT_PUBLIC_CONTACT_EMAIL` (monitored address; must be set before build) |
| WhatsApp number | Empty | `content/site.config.ts` |
| Booking link | Empty | `content/site.config.ts` |
| Community URL | Empty | `content/site.config.ts` |
| Social profile URLs | Empty | `content/site.config.ts` |
| Brand logo | Supplied PACLIPS logo | `public/images/pa-clips-logo.jpeg` |
| Creator rate, fee, payout minimum, PKR display rate | Sample configuration values | `content/site.config.ts`; confirm business policy before launch |
| Creator fee | 0 basis points by default; no creator fee is deducted until the client selects a rate | Campaign `creatorFeeBps`; record the approved fee before enabling a nonzero value |
| Brand platform fee | Existing 10% value is sample display/configuration only; the funding flow does not currently deduct it | `content/site.config.ts`; confirm whether the fee applies to funding and how it is shown before implementing a charge |
| Minimum/maximum per-clip earnings | No minimum and no cap by default | Campaign `minimumClipCents` / `maximumClipCents`; choose optional client policy values |
| Payment models and platform rates | CPM only; platform-specific rates fall back to the campaign CPM | Campaign payment model and TikTok/Instagram/YouTube rate fields; confirm whether flat-per-post should be available to brands |
| Campaign access and review | Open access and PACLIPS admin review by default | Per-campaign access type: open/application/private; review mode: admin/brand. Confirm brand moderation responsibilities |
| Baseline, earning window, rounds, and hold | Submission baseline opt-in; window, period, and hold default to 0/off for existing behavior | Per-campaign `trackFromSubmission`, `earningsWindowDays`, `earningPeriodDays`, and `holdDays`; confirm the window/round/hold policy |
| Submission recency | Disabled by default | Per-campaign `submissionWindowMinutes`; provide platform API permissions for reliable publish-time checks |
| Minimum withdrawal | Current sample minimum is USD 25 | `content/site.config.ts`; confirm before production |
| Rules applying to every campaign | Draft PACLIPS rules require client approval | `content-guidelines` and submit-time rules; approve original wording and moderation policy |
| Terms/privacy legal review | Public copy is general and does not identify the contracting entity, governing law, processors, retention periods, or jurisdiction-specific rights | Legal counsel must approve or complete these details before launch |
| PostgreSQL connection | Not provided here | `DATABASE_URL` secret |
| Auth.js secret and OAuth/email providers | Not provided here | `AUTH_SECRET`, `AUTH_GOOGLE_*`, `AUTH_RESEND_KEY`, `AUTH_EMAIL_FROM` secrets |
| Verified mail sender and inbound webhook secret | Not configured | `AUTH_EMAIL_FROM`, `INBOUND_EMAIL_WEBHOOK_SECRET` secrets and Resend dashboard |
| View sync provider and job secret | Manual by default | `VIEW_PROVIDER`, `YOUTUBE_DATA_API_KEY`, `VIEW_SYNC_SECRET` secrets |
| Optional TikTok/Instagram authorized view source | Disabled by default; owner must select a vetted actor and confirm its platform terms, output fields, and pricing | `APIFY_API_TOKEN`, `APIFY_ACTOR_ID`, `APIFY_URL_FIELD`, `APIFY_VIEWS_FIELD`, `APIFY_PUBLISHED_AT_FIELD`, `APIFY_MAX_TOTAL_CHARGE_USD`, `APIFY_TIMEOUT_SECONDS` |
| Brand campaign moderation | Off by default: campaigns use PACLIPS admin review; brand review is an explicit per-campaign opt-in | Approve rejection standards, appeals escalation, and brand reviewer training before enabling `reviewMode=BRAND` |
| Creator earnings settlement | Immediate by default; campaign periods and holds delay withdrawal eligibility, while creator fees default to 0 | Approve earning-round duration, hold length, fee disclosure and rounding before enabling nonzero settings |
| Earning reversals | Only unsettled, unreserved earnings can be reversed automatically; settled/paid amounts require a separate audited manual resolution | Confirm post-settlement dispute process and who may authorize ledger adjustments |
| Payout detail encryption key | Not configured | `PAYOUT_METHOD_ENCRYPTION_KEY`: persistent base64-encoded 32-byte random key; back up securely and never rotate without re-encrypting saved methods |
| Campaign maintenance scheduler | Not configured | `CAMPAIGN_MAINTENANCE_SECRET`; schedule authenticated `POST /api/jobs/campaigns/maintenance` |
| Creator social verification policy | Disabled by default; admins review profile bio codes | `REQUIRE_VERIFIED_SOCIAL`; campaign owners can also require verification per campaign |
| LLM provider | Mock by default | `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` secrets/config |
| Funding provider | Manual bank transfer | `PAYMENT_PROVIDER`; Stripe remains disabled until separately implemented and enabled |
| First administrator | No production admin exists on a fresh database | Sign in once with the owner email, then run `npm run admin:grant -- owner@your-domain.com`; the email must match exactly |
| Admin alert recipients | Empty | `ADMIN_ALERT_EMAILS` secret/config |
| Payout methods and supported regions | Not selected | Choose allowed payout providers, countries/regions, identity checks, transfer references, and operational owner before accepting real payout details |
| Retainer and pool payout policy | Not defined; these payout models are not implemented | Decide eligibility, contribution/allocation rules, settlement, fees, dispute handling, and campaign controls before development |
| Sound and Logo campaign rights | Not defined; these campaign types are not implemented | Define rights ownership, license scope, permitted reuse, territory, duration, and takedown process before development |
| X and Meta platform integrations | No developer apps or permissions configured | If enabled later, supply approved X and Meta developer apps, API access, redirect URLs, scopes, review status, and platform-policy approval |
| Draft media uploads and storage | No upload provider configured | Select S3/R2 or another private object store, retention/deletion policy, file limits, malware scanning, access control, and credentials before enabling uploads |
| Support chat | No provider or workflow selected; feature not implemented | Select support provider, staffed hours, retention/privacy rules, escalation process, and owner before development |
| Brand teams and agencies | Roles and access policies not defined; feature not implemented | Define invitations, team roles, agency-to-brand relationships, account ownership, billing access, and audit requirements |
| View-integrity or risk score | No scoring policy or model defined; feature not implemented | Define signals, thresholds, appeal process, retention, and ensure scores trigger human review rather than automatic punitive action unless separately approved |
| Creator onboarding checklist | Requirements and completion criteria not defined; feature not implemented | Select required profile, social verification, policy acknowledgement, and payout setup steps and whether any step blocks campaign access |
| Public campaign launch funnel | `/for-brands` and inquiry flow exist; self-service launch workflow is not implemented | Decide whether campaign creation is public or sales-led, eligibility, pricing, moderation, and lead handoff before building the funnel |
| Ledger reconciliation and financial retention | No reconciliation policy or report is implemented | Define accounting source of truth, reconciliation cadence, acceptable variance, correction/approval process, record retention, and responsible operator |
| QA and accessibility acceptance bar | No Lighthouse/Axe thresholds or release sign-off owner recorded | Set target devices, performance/accessibility thresholds, browser matrix, and who approves visual and accessibility results |

Confirm legal entity, terms, privacy/deletion contact, campaign rules, moderation policy, supported countries, tax handling, currency display, payment details, platform fee, minimum payout, view provider/actor, scheduled-job cadence, and support response expectations with the owner before launch. Demo accounts and records are fictional and must not be promoted to production users.

