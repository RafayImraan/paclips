import Link from "next/link";
import { formatPkr } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { campaignRejectReasonOptions } from "@/lib/campaign-rules";
import { postHandleFromUrl, reviewSlaLabel, submissionPrecheck, youtubeEmbedId } from "@/lib/submission-review";
import { applyReviewSla } from "@/server/submissions/review-sla";
import { expireDueContentReviewWindows } from "@/server/submissions/content-review-workflow";
import { rejectAndBanCreator, reviewDraft, reverseUnsettledSubmission, reviewSubmission, reviewSubmissionAppeal, setSubmissionFreeze } from "@/app/admin/actions";

export const dynamic = "force-dynamic";
const money = (cents: number) => formatPkr(cents);
const statusLabel = (value: string) => value.toLowerCase().replaceAll("_", " ");

function ClipPreview({ url, platform }: { url: string; platform: string }) {
  const embedId = youtubeEmbedId(url);
  if (embedId) {
    return <><div className="admin-preview"><iframe src={`https://www.youtube-nocookie.com/embed/${embedId}`} title="Public clip preview" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture" allowFullScreen /></div><a href={url} target="_blank" rel="noopener noreferrer" className="admin-preview-link">Open original YouTube post ↗</a></>;
  }
  return <div className="admin-preview"><a href={url} target="_blank" rel="noopener noreferrer" className="admin-preview-link">Open {platform.toLowerCase()} post ↗</a></div>;
}

function curveLabel(value: unknown) {
  if (!Array.isArray(value)) return "No view curve";
  return `${value.slice(-6).map(Number).join(" → ")}${value.length > 6 ? " …" : ""}`;
}

export default async function AdminSubmissionsPage({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  await applyReviewSla();
  await expireDueContentReviewWindows();
  const { sort } = await searchParams;
  const now = new Date();
  const pendingOrderBy = sort === "new" ? { submittedAt: "desc" as const } : sort === "risk" ? { botScore: "desc" as const } : { reviewDueAt: "asc" as const };
  const [pending, flagged, appeals, reversible, drafts] = await Promise.all([
    prisma.submission.findMany({
      where: { campaign: { reviewMode: "ADMIN" }, contentReviewStatus: { in: ["PENDING_REVIEW", "NEEDS_PUBLIC_ACCESS", "MANUAL_REVIEW_REQUIRED", "CHANGES_REQUESTED"] } },
      orderBy: pendingOrderBy,
      take: 100,
      include: {
        user: { select: { name: true, email: true } },
        campaign: { select: { title: true, brief: true, rules: true, reviewMode: true, requireVerifiedSocial: true, requirePostingOtp: true, trackFromSubmission: true, submissionWindowMinutes: true, reviewDeadlineHours: true, payPer1kCents: true, brand: { select: { name: true } } } },
        socialAccount: { select: { handle: true } },
        snapshots: { orderBy: { capturedAt: "asc" }, take: 8 },
        feedback: { where: { kind: "RESUBMISSION_NOTE" }, orderBy: { createdAt: "desc" }, take: 1 },
        earning: { select: { amountCents: true } },
      },
    }),
    prisma.submission.findMany({ where: { flags: { isEmpty: false } }, orderBy: { updatedAt: "desc" }, take: 30, include: { campaign: { select: { title: true } }, user: { select: { name: true, email: true } }, earning: { select: { amountCents: true } } } }),
    prisma.submission.findMany({ where: { appealStatus: "PENDING", OR: [{ contentReviewStatus: "REJECTED" }, { contentReviewStatus: "LEGACY", status: "REJECTED" }] }, orderBy: { appealedAt: "asc" }, take: 100, include: { campaign: { select: { title: true } }, user: { select: { name: true, email: true } } } }),
    prisma.submission.findMany({ where: { status: "APPROVED", earning: { is: { status: "APPROVED", settlesAt: { gt: now }, reversedAt: null, payoutAllocations: { none: { payout: { status: { in: ["REQUESTED", "APPROVED", "PAID"] } } } } } } }, orderBy: { submittedAt: "asc" }, take: 100, include: { campaign: { select: { title: true } }, user: { select: { name: true, email: true } }, earning: { select: { amountCents: true } } } }),
    prisma.draftSubmission.findMany({ where: { status: { in: ["PENDING", "NEEDS_CHANGES"] } }, orderBy: { createdAt: "asc" }, take: 50, include: { user: { select: { name: true, email: true } }, campaign: { select: { title: true } } } }),
  ]);
  return <main className="admin-page section-shell"><header className="admin-heading"><span className="section-kicker">CLIP QUALITY</span><h1>Submission<br /><span className="blue-text">review.</span></h1><p>Review public post links separately from financial eligibility. A content pass alone does not approve earnings or payout.</p></header>
    <nav className="admin-queue-tabs" aria-label="Review queue order">
      <Link href="/admin/submissions?sort=sla" aria-current={!sort || sort === "sla" ? "page" : undefined}>SLA order</Link>
      <Link href="/admin/submissions?sort=risk" aria-current={sort === "risk" ? "page" : undefined}>Highest risk</Link>
      <Link href="/admin/submissions?sort=new" aria-current={sort === "new" ? "page" : undefined}>Newest first</Link>
    </nav>
    <section className="admin-queue-section"><div className="admin-section-heading"><div><span className="section-kicker">CONTENT REVIEW</span><h2>Human review and recheck queue <b>{pending.length}</b></h2></div></div>{pending.length ? <div className="admin-card-list">{pending.map((item) => {
      const precheck = submissionPrecheck({
        reviewMode: item.campaign.reviewMode,
        requireVerifiedSocial: item.campaign.requireVerifiedSocial,
        requirePostingOtp: item.campaign.requirePostingOtp,
        baselineRequired: item.campaign.trackFromSubmission || Boolean(item.campaign.submissionWindowMinutes),
        flags: item.flags,
        socialAccountId: item.socialAccountId,
        socialHandle: item.socialAccount?.handle ?? null,
        linkedHandle: postHandleFromUrl(item.url, item.platform),
        otpVerified: Boolean(item.otpReference),
        baselineCaptured: item.snapshots.length > 0,
        publicUrl: item.url,
      });
      const reasonOptions = campaignRejectReasonOptions(item.campaign.brief, item.campaign.rules);
      return <article className="admin-review-card admin-submission-card" key={item.id}><div><div className="admin-review-meta"><span className="brand-campaign-status request-requested">{item.platform}</span><span className="admin-review-badge">CONTENT · {statusLabel(item.contentReviewStatus)}</span><span className={`admin-review-badge ${precheck.passed ? "" : "admin-review-badge-warn"}`}>{precheck.passed ? "AUTO CHECK PASSED" : "HUMAN REVIEW"}</span><span className="admin-review-badge">{reviewSlaLabel(item.submittedAt, now, item.campaign.reviewDeadlineHours)}</span>{item.botScore !== null && <span className={`admin-review-badge ${item.botScore >= 70 ? "admin-review-badge-warn" : ""}`}>BOT SCORE {item.botScore}</span>}{item.payoutFrozen && <span className="admin-review-badge admin-review-badge-warn">PAYOUT FROZEN</span>}{item.contentReviewStatus === "NEEDS_PUBLIC_ACCESS" && item.accessWindowExpiresAt && <span className="admin-review-badge admin-review-badge-warn">ACCESS RESPONSE BY {item.accessWindowExpiresAt.toLocaleString()}</span>}{item.contentReviewStatus === "MANUAL_REVIEW_REQUIRED" && <span className="admin-review-badge admin-review-badge-warn">MANUAL RECHECK REQUIRED</span>}</div><h3>{item.campaign.title}</h3><p>{item.campaign.brand.name} · creator {item.user.name ?? item.user.email ?? "Unknown account"}</p><small>Submitted {item.submittedAt.toLocaleString()} · {(item.snapshots[0]?.views ?? 0).toLocaleString()} latest views · est. {money(item.earning?.amountCents ?? 0)} · {item.engagementRateBps !== null ? `${(item.engagementRateBps / 100).toFixed(2)}% engagement` : "Engagement unavailable"}</small><small>View curve: {curveLabel(item.viewCurve)}</small><ClipPreview url={item.url} platform={item.platform} /><ul className="admin-precheck-list">{precheck.checks.map((check) => <li key={check.label} data-ok={check.ok ? "true" : "false"} title={check.detail}>{check.label}</li>)}</ul>{item.feedback[0] && <p className="admin-resubmission-note">Creator resubmission note: {item.feedback[0].note}</p>}{item.flags.length > 0 && <p className="admin-resubmission-note">Flags: {item.flags.join(" · ")}</p>}</div><div className="admin-review-actions"><form action={reviewSubmission}><input type="hidden" name="submissionId" value={item.id} /><datalist id={`reject-reasons-${item.id}`}>{reasonOptions.map((reason) => <option key={reason} value={reason} />)}</datalist><label>Review note (required for changes, access request, rejection or flag)<input name="reason" list={`reject-reasons-${item.id}`} maxLength={500} placeholder="Record the content-review reason" /></label><small>Content review only. A pass does not change financial eligibility, earnings, or payout.</small>{item.contentReviewStatus === "PASSED" ? <div><small>Content passed; financial eligibility is separate. Choose a manual recheck only if new evidence warrants it.</small><button className="button button-secondary button-small" name="decision" value="MANUAL_REVIEW_REQUIRED">Flag for manual recheck</button><button className="button button-secondary button-small" name="decision" value="NEEDS_PUBLIC_ACCESS">Needs public access · 48h</button><button className="button button-secondary button-small" name="decision" value="FLAG">Flag &amp; freeze</button></div> : <div><button className="button button-small" name="decision" value="APPROVE">Pass content</button><button className="button button-secondary button-small" name="decision" value="CHANGES_REQUESTED">Request changes</button><button className="button button-secondary button-small" name="decision" value="NEEDS_PUBLIC_ACCESS">Needs public access</button><button className="button button-secondary button-small" name="decision" value="REJECT">Reject content</button><button className="button button-secondary button-small" name="decision" value="FLAG">Flag &amp; freeze</button></div>}</form><form action={setSubmissionFreeze} className="admin-freeze-form"><input type="hidden" name="submissionId" value={item.id} /><input type="hidden" name="frozen" value={item.payoutFrozen ? "false" : "true"} /><label>{item.payoutFrozen ? "Unfreeze note" : "Freeze reason"}<input name="note" minLength={item.payoutFrozen ? 0 : 3} maxLength={500} required={!item.payoutFrozen} /></label><button className="text-link" type="submit">{item.payoutFrozen ? "Release payout hold" : "Freeze payout"}</button></form></div></article>;
    })}</div> : <div className="admin-empty"><h3>Nothing waiting for review.</h3><p>New creator submissions will appear here.</p></div>}</section>
    <section className="admin-queue-section"><div className="admin-section-heading"><div><span className="section-kicker">DRAFTS</span><h2>Pre-approval queue <b>{drafts.length}</b></h2></div></div>{drafts.length ? <div className="admin-card-list">{drafts.map((draft) => <article className="admin-review-card" key={draft.id}><div><h3>{draft.campaign.title} · v{draft.version}</h3><p>{draft.user.name ?? draft.user.email ?? "Creator"} · {draft.status.toLowerCase().replaceAll("_", " ")} · uploaded {draft.createdAt.toLocaleString()}</p><a href={`/api/drafts/${draft.id}`} target="_blank" rel="noopener noreferrer">Open draft ↗</a></div><form action={reviewDraft}><input type="hidden" name="draftId" value={draft.id} /><label>Review note<input name="note" maxLength={500} minLength={3} required /></label><button className="button button-small" name="decision" value="APPROVE">Approve draft</button><button className="button button-secondary button-small" name="decision" value="NEEDS_CHANGES">Needs changes</button><button className="button button-secondary button-small" name="decision" value="REJECTED">Reject draft</button></form></article>)}</div> : <div className="admin-empty"><h3>No drafts waiting.</h3><p>Campaign drafts requiring pre-approval will appear here.</p></div>}</section>
    <section className="admin-queue-section"><div className="admin-section-heading"><div><span className="section-kicker">FOLLOW-UP</span><h2>Flagged submissions <b>{flagged.length}</b></h2></div></div>{flagged.length ? <div className="admin-card-list">{flagged.map((item) => <article className="admin-review-card" key={item.id}><div><h3>{item.campaign.title} · {item.user.name ?? item.user.email ?? "Creator"}</h3><p>{item.flags.join(" · ")}</p><p>{money(item.earning?.amountCents ?? 0)} earning · {item.payoutFrozen ? "payout frozen" : "payout not frozen"}</p><a href={item.url} target="_blank" rel="noopener noreferrer">Open post ↗</a></div><form action={rejectAndBanCreator}><input type="hidden" name="submissionId" value={item.id} /><label>Reject and remove creator from this brand<input name="reason" minLength={10} maxLength={500} required /></label><button className="button button-secondary button-small">Reject &amp; ban from brand</button></form></article>)}</div> : <div className="admin-empty"><h3>No review flags.</h3><p>Flagged clips will be kept visible for follow-up.</p></div>}</section>
    <section className="admin-queue-section"><div className="admin-section-heading"><div><span className="section-kicker">APPEALS</span><h2>Second review <b>{appeals.length}</b></h2></div></div>{appeals.length ? <div className="admin-card-list">{appeals.map((item) => <article className="admin-review-card" key={item.id}><div><h3>{item.campaign.title} · {item.user.name ?? item.user.email ?? "Creator"}</h3><p>{item.appealReason}</p><a href={item.url} target="_blank" rel="noopener noreferrer">Open public post ↗</a></div><form action={reviewSubmissionAppeal}><input type="hidden" name="submissionId" value={item.id} /><label>Decision note<input name="note" minLength={3} maxLength={500} required /></label><button className="button button-small" name="decision" value="OVERTURNED">Accept appeal</button><button className="button button-secondary button-small" name="decision" value="UPHELD">Keep decision</button></form></article>)}</div> : <div className="admin-empty"><h3>No appeals waiting.</h3><p>Creator appeals will appear here for a second review.</p></div>}</section>
    <section className="admin-queue-section"><div className="admin-section-heading"><div><span className="section-kicker">PRE-SETTLEMENT REVERSALS</span><h2>Approved earnings still on hold <b>{reversible.length}</b></h2></div></div>{reversible.length ? <div className="admin-card-list">{reversible.map((item) => <article className="admin-review-card" key={item.id}><div><h3>{item.campaign.title} · {item.user.name ?? item.user.email ?? "Creator"}</h3><p>{money(item.earning?.amountCents ?? 0)} approved · transfer not reserved</p><a href={item.url} target="_blank" rel="noopener noreferrer">Open public post ↗</a></div><form action={reverseUnsettledSubmission}><input type="hidden" name="submissionId" value={item.id} /><label>Reason for reversal<input name="reason" minLength={10} maxLength={500} required /></label><button className="button button-secondary button-small">Reverse unsettled earning</button></form></article>)}</div> : <div className="admin-empty"><h3>No eligible pre-settlement reversals.</h3><p>Paid, settled, or reserved earnings are excluded from automatic reversal.</p></div>}</section>
  </main>;
}
