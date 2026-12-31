# PACLIPS campaign operations

## One creator journey

All public campaigns appear in `/campaigns` and use `/campaigns/[id-or-slug]` for the full brief. A creator joins on that page, submits the public post URL there, and sees the campaign and clip status in `/dashboard`. Older `/partner-campaigns/[id]` links redirect to the canonical campaign page.

For imported briefs, public copy uses PACLIPS-managed campaign language and never renders internal source labels or URLs. Public terms must still be accurate: PACLIPS handles creator submissions and payout coordination, while the authorized campaign reviewer makes the final clip decision. Do not publish a brief, assets, or adapted terms unless PACLIPS has permission to do so. The admin form records that permission before publication.

Native brand campaigns continue to display the real brand name. Brand-submitted campaigns remain in admin review until the administrator approves their terms and funding.

## Imported campaign publish gate

The admin enters the source page and organization details for internal use, source status/access, accepted platforms, total and remaining source pool, creator-facing title/brief/rules/offer, and approved creator resources. Publish requires:

- active, public, open campaign status;
- positive, manually checked remaining funds, with a source check no older than 48 hours;
- explicit Pakistan creator eligibility and at least one supported platform;
- complete creator-facing terms and a public-URL submission workflow;
- administrator confirmation that publication, adapted terms, listed assets, and submission routing are authorized.

The creator pool shown publicly is 75% of the checked source pool. The ledger assigns creators 75% of each cleared clip receipt; PACLIPS retains the remaining 25% before transfer and FX costs. The configured payout request range is PKR 1,000–80,000, and approved transfer requests are handled in the weekly Friday (PKT) payout run.

## Submission and final review

The creator submits a public social post URL on the campaign page and confirms it may be shared with the authorized reviewer. PACLIPS records the URL, creator name/email, platform, campaign, timestamp, consent, and review status in the database and Google Sheet. Video files are not uploaded by this workflow.

The sheet reviewer uses `RECEIVED → FORWARDED → SOURCE_APPROVED / SOURCE_REJECTED` (or `ON_HOLD`). Approval or rejection in the sheet is final for the creator; PACLIPS does not run a second content approval. The webhook writes the status to the database, creates a dashboard notification, and updates the matching sheet row. After approval, finance records cleared funds, the 75% creator share, and the manual creator transfer reference. Those are payment records, not another clip decision.

## Google Sheets setup

Follow [GOOGLE_SHEETS_REVIEW.md](./GOOGLE_SHEETS_REVIEW.md). Configure `GOOGLE_SHEET_ID`, `GOOGLE_SHEET_NAME`, `GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON`, and `GOOGLE_SHEETS_REVIEW_SECRET` in the deployment environment. Do not place secrets in sheet cells or commit them. The service account needs Editor access to the review sheet.

## Studio and Ask PACLIPS

PACLIPS Studio is marked Coming Soon; there is no live installer, subscription, or checkout. Ask PACLIPS answers from the curated knowledge base and directs account-specific questions to human support.
