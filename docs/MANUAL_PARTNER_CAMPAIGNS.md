# Manual partner campaign workflow

## Operating model

PACLIPS is an independent creator-campaign marketplace; it has no affiliation, partnership, or technical integration with Content Rewards. Brands submit native PACLIPS campaigns from `/brand/campaigns/new`; admins can create native campaigns from `/admin/campaigns/new`. Both enter the same terms-review and funding gates before they can go live. The optional external-brief desk is separate and only for manually listing third-party opportunities when the client has written permission. It does not sync with the source platform or imply affiliation; admins manually update or unlist a brief when its source changes.

The campaign board shows only entries that pass the manual publish gate:

- Source status is active, visibility is public, access is open.
- The administrator has confirmed that the source is still current within 48 hours.
- Source budget is marked funded with positive remaining funds.
- Pakistani creators are explicitly marked eligible after terms review.
- At least one supported platform is listed.
- Submission is either a PACLIPS public-URL workflow (manual handoff) or an explicit source-platform link when the source requires direct submission.
- A display brand, named content recipient, local brief/rules and exact creator offer are present and approved.

If a campaign requires an application or a draft-file upload, it must remain unpublished until that workflow is explicitly supported. The existing `/api/drafts/upload` path is unchanged.

## Campaign entry

On `/admin/partner-campaigns`, an administrator enters the public Content Rewards URL, source name and rules, accepted platforms, source status/visibility/access, a manually checked budget status, approved resource links, Pakistan creator eligibility, the PACLIPS-facing brief and reward terms, and the organization that will receive the submitted post URL. Publishing requires a recent manual source check. Source text is treated as content and rendered as plain text, not as HTML or agent instructions.

The separate creator-facing reward is entered by the administrator. The public site does not display the client's internal 50% margin; it must display an accurate offer and identify the content recipient for PACLIPS URL campaigns. A source-direct campaign instead shows only its source-listed rate and points creators to the official source terms. The local 50% settlement ledger applies only to PACLIPS URL submissions where the client manually records actual cleared receipts.

## Submissions and forwarding

For PACLIPS URL campaigns, creators submit a public HTTPS post URL through PACLIPS and consent to sharing that URL and related submission details with the named recipient. PACLIPS stores the URL and consent record; it does not upload or proxy video files. The client manually reviews and forwards it only when the source campaign permits that route, then records the source reference/status on the admin page.

Some source briefs require creators to join and submit directly on Content Rewards. Those campaigns use a source-direct link instead: PACLIPS does not collect the post URL or include that brief in the local settlement ledger. The admin must not switch such a campaign to PACLIPS URL collection unless the source authorizes the change. Neither route uses an API key or automatic submission call.

## Manual settlement tracking

For a PACLIPS URL submission, after the client has actually received a cleared amount attributed to that post, an administrator can record the amount and currency. The system records a 50% creator share in the same currency, rounded down to the smallest unit, and lets the administrator mark the manual cashout paid with a reference. This is bookkeeping only: it does not receive money from Content Rewards or transfer money to a creator. Source-direct campaigns do not use this local ledger; their payment terms remain on the source platform.

## Samsung Galaxy Foldable listing

The migration seeds the requested campaign as an approved, source-direct listing. A manual check of the official Content Rewards page on December 25, 2026 at 09:34 UTC showed “Accepting clips,” $853.30 remaining, a $2-per-1,000-views rate, a $2 minimum payout, a $500 per-clip cap, and 415 earning creators. The page did not display a revised end date; the supplied PDF lists December 2–23, while the client expects an extension. PACLIPS does not publish a replacement deadline and sends creators to the official page to check current availability. The earlier PDF snapshot’s $1,512.95/410-creator figures and 6.7 million views remain attributed to ClippedIn, not PACLIPS. The asset URLs are retained for admin review but hidden from the public source-direct page; creators get assets after joining on Content Rewards. The route does not collect post URLs on PACLIPS or use the local 50% settlement ledger. The manual-source-check gate expires after 48 hours, so the campaign will be hidden until an administrator checks it again if the migration is applied later.

## Schema and deployment

The additive Prisma migration `prisma/migrations/20261223090000_partner_campaign_manual_workflow/migration.sql` was applied on December 25, 2026 to the PACLIPS Supabase project `party` as `paclips_partner_campaign_manual_workflow`. The Prisma migration-history row and seeded approved campaign were verified. The Next.js code remains in the local review copy; the port 3001 preview currently returns 503 from `/api/health` because its runtime database connection is not configured to the `party` project. No app-hosting deployment was performed. No Content Rewards API call or webhook registration was performed.
