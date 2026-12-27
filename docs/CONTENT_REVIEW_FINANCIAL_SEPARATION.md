# Content review and financial eligibility separation

**Status:** Local website implementation; no migration or deployment has been applied. `/api/drafts/upload` is unchanged. This change adds no ZIP or Blob storage.

## Meaning of the two states

`Submission.contentReviewStatus` records the content reviewer’s decision and access follow-up. For new submissions it begins at `PENDING_REVIEW`. `Submission.status` remains the separate financial eligibility gate: `PENDING` means not yet admitted to earnings calculations, `APPROVED` means the independent eligibility process admitted it, and `REJECTED` remains reserved for explicit financial/integrity actions and legacy records. Neither `Submission.status=APPROVED` nor an `Earning` guarantees payout.

Content-review states:

- `PENDING_REVIEW`: awaiting a human reviewer.
- `NEEDS_PUBLIC_ACCESS`: the reviewer recorded that the submitted post was private or inaccessible; a 48-hour response deadline is stored.
- `MANUAL_REVIEW_REQUIRED`: a person must recheck after the creator reports access restored, the response window expires, or an access/edit incident is reported.
- `PASSED`, `CHANGES_REQUESTED`, `REJECTED`: explicit human content-review outcomes.
- `LEGACY`: migration-only marker; old statuses are not inferred to be human passes.

A creator’s “I made it public” action transitions `NEEDS_PUBLIC_ACCESS` to `MANUAL_REVIEW_REQUIRED`; it never passes automatically. At deadline, the expiry worker also transitions to `MANUAL_REVIEW_REQUIRED`, records an audit event, and notifies creator/reviewer. It does not reject, pass, reverse earnings, or alter payouts. The exact deadline is stored as reviewer-request time plus 48 hours. The expiry sweep runs from daily maintenance and from creator/admin/brand review-page reads, processing at most 100 records per invocation. If the daily job succeeds and fewer than 100 records are due, persistence/notification can be delayed by roughly 24 hours plus scheduler/runtime delay. There is no hard maximum if a job is missed/failed, more than 100 items accumulate, or no page is accessed; a higher-cadence monitored scheduler would be required for a stronger SLA.

## Review, audit, and notifications

Admin and authorized brand reviewers use the campaign’s existing `reviewMode`. Their content decision writes only content-review fields, `AuditLog`, and an in-app `Notification`. It does not update `Submission.status`, call earnings recalculation, write an `Earning`, sync wallet balances, change payout state, or emit `submission.approved` or another agent/webhook event.

All decisions record actor, previous/new content state, note, source URL, and time. Public-access expiry, creator reports, material-edit reports, same-post URL corrections, and reviewer rechecks are also audited. A content pass notification explicitly says it is only a content decision.

The review-SLA path marks overdue submissions, audits/notifies, and sets `budgetPausedByOverdue` only to throttle new campaign activity until the queue catches up. It does not set `payoutFrozen` or change `Campaign.status`; explicit audited financial holds remain separate. When no newly overdue item is found, the clear path also checks rows previously marked with `overdueAt`; an unresolved `PENDING_REVIEW` or `MANUAL_REVIEW_REQUIRED` item keeps intake paused, and `CHANGES_REQUESTED` remains unresolved until a resubmission arrives or a reviewer resolves it.

## Same-post corrections and replacement posts

A corrected link is accepted only if the platform-specific post identity matches the existing submission; the old/new URLs are audited and the state becomes `MANUAL_REVIEW_REQUIRED`. The campaign must still be open and unfinalized for the correction action. A different post is a new submission/version and requires `allowResubmission`, an eligible campaign, and a campaign end date still in the future. It cannot be created after the deadline unless an administrator explicitly extends the deadline from Admin → Campaigns. The extension requires a reason, is audited/notified, and can reopen a due, unfinalized, fully funded campaign; the 48-hour access window never extends the campaign by itself.

## Independent eligibility and finance timing

A human `PASSED` state is necessary but not sufficient. The independent `evaluateSubmissionEligibility` process runs only after a supported view snapshot or an authorized manual-view snapshot; it requires a human pass, at least one evidence snapshot, fully confirmed funding and reviewed terms, an unfinalized eligible campaign, and no payout freeze. Only that separate process may set a new submission’s `Submission.status=APPROVED`, which means admission to financial calculations—not threshold qualification, final earnings approval, or payout approval. `recalculateCampaignEarnings` then separately applies eligible-view baselines, campaign thresholds, payment model/rates, windows, fees, and holds; it can update provisional, non-finalized earnings. The content-review action invokes neither eligibility nor recalculation.

Campaign-close finalization remains separate: after the campaign is due, fully funded, and approved through admin final checks, it first runs the same independent eligibility evaluator for passed candidates with view evidence. The finalizer then reads only financially admitted submissions with either a recorded content-pass history plus required view evidence, or the migration-only `LEGACY` compatibility state. A new `PASSED` submission without evidence or without eligibility admission cannot produce a finalized earning. The finalizer applies the campaign’s threshold/earning rules to view snapshots, locks final earnings and the leaderboard, and completes the campaign. Payout requests and admin payout processing remain downstream of finalized/settled earnings.

A passed post later reported inaccessible or materially edited is moved to `MANUAL_REVIEW_REQUIRED` with an audit entry. Its prior pass timestamp is preserved. Existing eligibility/earning/payout state is not automatically reversed; any financial hold/reversal remains a separately authorized, audited financial action.

## Existing-data migration

The additive migration maps existing `Submission.status=PENDING` rows to `PENDING_REVIEW`; existing `APPROVED`/`REJECTED` rows become `LEGACY`. It does not reinterpret automated approvals as human passes, rewrite `Submission.status`, recalculate earnings, or change wallet/payout records. Legacy approved rows continue through the compatibility path. The migration is present locally but has **not** been applied.

## Tests

`tests/content-review-separation.test.ts` verifies that a content pass updates only content-review state/audit/notification, leaves `Submission.status` and payout-freeze state unchanged, and cannot access earning/wallet/payout models; verifies content-pass eligibility gating; tests 48-hour expiry/manual-recheck states; checks same-post identity; and checks the resubmission deadline gate.
