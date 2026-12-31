import Link from "next/link";
import { requireUser } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { SubmissionForm } from "@/components/creator/SubmissionForm";
import { PayoutManagement } from "@/components/creator/PayoutManagement";
import { siteConfig } from "@/content/site.config";
import { PARTNER_CREATOR_SHARE_BPS } from "@/server/partner-campaigns/manual";
import { computeCreatorTier } from "@/lib/creator-tier";
import { SocialVerificationPanel } from "@/components/creator/SocialVerificationPanel";
import { NotificationInbox } from "@/components/NotificationInbox";
import { WorkspaceNav } from "@/components/layout/WorkspaceNav";
import { SubmissionAppealForm } from "@/components/creator/SubmissionAppealForm";
import { ResubmissionForm } from "@/components/creator/ResubmissionForm";
import { formatPkr } from "@/lib/money";
import { requestPostingOtp, verifyPostingOtp } from "@/app/dashboard/otp-actions";
import { getCreatorWallet, syncCreatorWallet } from "@/server/wallet/wallet";
import { CreatorCampaignCarousel, type CreatorCampaignSlide } from "@/components/creator/CreatorCampaignCarousel";
import { correctPostUrl, reportContentIncident, reportPostPublic } from "@/app/dashboard/content-review-actions";
import { expireDueContentReviewWindows } from "@/server/submissions/content-review-workflow";

export const dynamic = "force-dynamic";

const platformLabel = (platform: string) => ({ TIKTOK: "TikTok", INSTAGRAM: "Instagram", YOUTUBE: "YouTube" })[platform] ?? platform;
const statusLabel = (status: string) => status.toLowerCase().replaceAll("_", " ");

async function loadDashboardData(userId: string) {
  await expireDueContentReviewWindows();
  const [joined, submissions, earnings, latestSnapshot, openCampaigns, payoutMethods, payouts, availableEarnings, socialAccounts, socialRequests, notifications, applications, postingOtps, dataDrafts, partnerMemberships, partnerSubmissions] = await Promise.all([
    prisma.campaignMember.findMany({ where: { userId, status: { in: ["JOINED", "ACTIVE"] } }, orderBy: { joinedAt: "desc" }, include: { campaign: { include: { brand: { select: { name: true, slug: true } }, _count: { select: { members: { where: { status: { in: ["JOINED", "ACTIVE"] } } } } } } } } }),
    prisma.submission.findMany({ where: { userId }, orderBy: { submittedAt: "desc" }, take: 30, include: { campaign: { select: { title: true, slug: true, payPer1kCents: true, entryViewsThreshold: true, allowResubmission: true, requirePostingOtp: true, postingInstructions: true } }, snapshots: { orderBy: { capturedAt: "desc" }, take: 1 }, earning: true, resubmissions: { select: { id: true }, take: 1 }, feedback: { orderBy: { createdAt: "asc" }, select: { id: true, kind: true, note: true, createdAt: true } } } }),
    prisma.earning.findMany({ where: { finalized: true, submission: { userId } }, select: { amountCents: true, feeAmountCents: true, settlesAt: true, status: true, phase: true, walletCreditedAt: true, lockedAt: true } }),
    prisma.viewSnapshot.findFirst({ where: { submission: { userId } }, orderBy: { capturedAt: "desc" }, select: { capturedAt: true } }),
    prisma.campaign.findMany({ where: { status: "ACTIVE", fundingConfirmedAt: { not: null }, termsReviewedAt: { not: null }, NOT: { brand: { slug: "paclips-house" } }, members: { none: { userId, status: { in: ["JOINED", "ACTIVE"] } } }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] }, { OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }] }] }, orderBy: { createdAt: "desc" }, take: 8, include: { brand: { select: { name: true } }, _count: { select: { members: { where: { status: { in: ["JOINED", "ACTIVE"] } } } } } } }),
    prisma.payoutMethod.findMany({ where: { userId, isActive: true }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }], select: { id: true, label: true, provider: true, maskedDetails: true, isDefault: true } }),
    prisma.payout.findMany({ where: { userId }, orderBy: { requestedAt: "desc" }, take: 20, select: { id: true, amountCents: true, feeCents: true, netAmountCents: true, status: true, requestedAt: true, reference: true } }),
    prisma.earning.findMany({ where: { finalized: true, status: "APPROVED", AND: [{ OR: [{ settlesAt: null }, { settlesAt: { lte: new Date() } }] }], submission: { userId } }, select: { amountCents: true, feeAmountCents: true, payoutAllocations: { where: { payout: { status: { in: ["REQUESTED", "APPROVED", "PAID"] } } }, select: { amountCents: true } } } }),
    prisma.socialAccount.findMany({ where: { creatorProfile: { userId } }, orderBy: { createdAt: "desc" }, select: { id: true, platform: true, handle: true, verified: true } }),
    prisma.socialVerificationRequest.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, platform: true, handle: true, verificationCode: true, status: true } }),
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, title: true, body: true, createdAt: true, readAt: true } }),
    prisma.campaignApplication.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20, include: { campaign: { select: { title: true, slug: true, brand: { select: { name: true } } } } } }),
    prisma.postingInstructionOtp.findMany({ where: { userId }, select: { campaignId: true, verifiedAt: true, expiresAt: true, codePreview: true, attempts: true } }),
    prisma.draftSubmission.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, campaignId: true, status: true, version: true, fileName: true } }),
    prisma.partnerCampaignMember.findMany({ where: { userId, status: { in: ["JOINED", "ACTIVE"] }, campaign: { publishedAt: { not: null } } }, orderBy: { joinedAt: "desc" }, include: { campaign: { select: { id: true, localTitle: true, localBrief: true, creatorOfferLabel: true, creatorOfferText: true, sourcePlatforms: true, sourceBudget: true, sourceRemainingMinor: true } } } }),
    prisma.partnerSubmission.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, url: true, status: true, createdAt: true, reviewerNote: true, creatorPayoutMinor: true, creatorPayoutCurrency: true, paidAt: true, partnerCampaign: { select: { id: true, localTitle: true } } } }),
  ]);
  await syncCreatorWallet(userId);
  const snapshots = latestSnapshot ? await prisma.viewSnapshot.findMany({
    where: { submission: { userId }, capturedAt: { gte: new Date(latestSnapshot.capturedAt.getTime() - 6 * 24 * 60 * 60 * 1000) } },
    orderBy: { capturedAt: "asc" },
    select: { submissionId: true, views: true, capturedAt: true },
  }) : [];
  const availablePayoutCents = availableEarnings.reduce((sum, earning) => {
    const gross = Math.max(0, earning.amountCents - earning.payoutAllocations.reduce((allocated, row) => allocated + row.amountCents, 0));
    const fee = earning.amountCents ? Math.min(gross, Math.round(gross * earning.feeAmountCents / earning.amountCents)) : 0;
    return sum + gross - fee;
  }, 0);
  const wallet = await getCreatorWallet(userId);
  const drafts = dataDrafts;
  return { joined, submissions, earnings, snapshots, openCampaigns, payoutMethods, payouts, availablePayoutCents, socialAccounts, socialRequests, notifications, applications, postingOtps, wallet, drafts, partnerMemberships, partnerSubmissions };
}

export default async function CreatorDashboardPage({ searchParams }: { searchParams: Promise<{ otp?: string | string[]; notice?: string | string[] }> }) {
  const user = await requireUser();
  if (user.role === "ADMIN") redirect("/admin");
  if (user.role === "BRAND") redirect("/brand");
  if (user.role !== "CREATOR") redirect("/");
  const { otp, notice } = await searchParams;
  const otpMessage = Array.isArray(otp) ? otp[0] : otp;
  const noticeMessage = Array.isArray(notice) ? notice[0] : notice;
  const statusMessage = noticeMessage || otpMessage;
  let data: Awaited<ReturnType<typeof loadDashboardData>> | null = null;

  try {
    data = await loadDashboardData(user.id);
  } catch {
    data = null;
  }

  const joined = data?.joined ?? [];
  const submissions = (data?.submissions ?? []).map((submission) => {
    const threshold = submission.campaign.entryViewsThreshold || siteConfig.eligibleViewsThreshold;
    const eligibleViews = submission.earning?.eligibleViews ?? Math.max(0, (submission.snapshots[0]?.views ?? 0) - submission.baselineViews);
    return { ...submission, threshold, eligibleViews, qualified: submission.earning?.qualified ?? eligibleViews >= threshold };
  });
  const partnerSubmissions = data?.partnerSubmissions ?? [];
  const totals = { queued: submissions.filter((submission) => submission.status === "PENDING" || submission.earning?.phase === "QUEUED").length + partnerSubmissions.filter((submission) => ["RECEIVED", "FORWARDED", "ON_HOLD"].includes(submission.status)).length, arriving: 0, received: data?.wallet.paidCents ?? 0 };
  for (const earning of data?.earnings ?? []) {
    const net = Math.max(0, earning.amountCents - earning.feeAmountCents);
    if (earning.status === "APPROVED" && earning.phase === "ARRIVING") totals.arriving += net;
  }
  const chartEnd = data && data.snapshots.length ? data.snapshots[data.snapshots.length - 1].capturedAt : new Date(0);
  const dailyViews = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(chartEnd.getTime() - (6 - index) * 24 * 60 * 60 * 1000);
    const key = date.toISOString().slice(0, 10);
    const bySubmission = new Map<string, number>();
    for (const snapshot of data?.snapshots ?? []) if (snapshot.capturedAt.toISOString().slice(0, 10) === key) bySubmission.set(snapshot.submissionId, snapshot.views);
    const views = [...bySubmission.values()].reduce((sum, count) => sum + count, 0);
    return { date, key, views };
  });
  const maxViews = Math.max(1, ...dailyViews.map((day) => day.views));
  const totalViews = submissions.reduce((sum, submission) => sum + submission.eligibleViews, 0);
  const visibleJoined = joined.filter((membership) => membership.campaign.brand.slug !== "paclips-house");
  const submissionCampaigns = visibleJoined.filter((membership) => membership.status !== "LEFT" && membership.campaign.status === "ACTIVE" && !membership.campaign.budgetPausedByOverdue).map(({ campaign }) => ({ id: campaign.id, title: campaign.title, platforms: campaign.platforms.map(platformLabel), requirePostingOtp: campaign.requirePostingOtp, requireVerifiedSocial: campaign.requireVerifiedSocial, draftApprovalRequired: campaign.draftApprovalRequired }));
  const instructionCampaigns = visibleJoined.filter((membership) => membership.campaign.requirePostingOtp || membership.campaign.postingInstructions).map((membership) => ({ campaign: membership.campaign, otp: data?.postingOtps.find((row) => row.campaignId === membership.campaignId) }));
  const verifiedAccounts = (data?.socialAccounts ?? []).filter((account) => account.verified).map((account) => ({ id: account.id, platform: account.platform, handle: account.handle }));
  const toCampaignSlide = (campaign: {
    id: string;
    slug: string;
    title: string;
    type: "CLIPPING" | "UGC";
    category: string;
    platforms: string[];
    paymentModel: string;
    flatAmountCents: number | null;
    payPer1kCents: number;
    budgetCents: number;
    spentCents: number;
    brand: { name: string };
    _count: { members: number };
  }, joinable: boolean): CreatorCampaignSlide => ({
    id: campaign.id,
    slug: campaign.slug,
    title: campaign.title,
    brand: "PACLIPS",
    category: campaign.category,
    type: campaign.type,
    platforms: campaign.platforms.map(platformLabel),
    reward: formatPkr(campaign.paymentModel === "FLAT_PER_POST" ? campaign.flatAmountCents ?? 0 : campaign.payPer1kCents),
    rewardUnit: campaign.paymentModel === "FLAT_PER_POST" ? "per approved post" : "per 1K verified views",
    spent: formatPkr(campaign.spentCents),
    budget: formatPkr(campaign.budgetCents),
    progress: campaign.budgetCents > 0 ? Math.min(100, Math.round(campaign.spentCents / campaign.budgetCents * 100)) : 0,
    creatorCount: campaign._count.members,
    joinable,
  });
  const joinedCampaignSlides = visibleJoined.map((membership) => toCampaignSlide(membership.campaign, false));
  const partnerSlides: CreatorCampaignSlide[] = (data?.partnerMemberships ?? []).map(({ campaign }) => {
    const budgetRoot = campaign.sourceBudget && typeof campaign.sourceBudget === "object" ? campaign.sourceBudget as Record<string, unknown> : {};
    const budget = budgetRoot.budget && typeof budgetRoot.budget === "object" ? budgetRoot.budget as Record<string, unknown> : {};
    const sourceTotalMinor = typeof budget.value === "number" ? budget.value : campaign.sourceRemainingMinor ?? 0;
    const sourceRemainingMinor = Math.max(0, Math.min(sourceTotalMinor, campaign.sourceRemainingMinor ?? sourceTotalMinor));
    const totalMinor = Math.floor(sourceTotalMinor * PARTNER_CREATOR_SHARE_BPS / 10_000);
    const remainingMinor = Math.floor(sourceRemainingMinor * PARTNER_CREATOR_SHARE_BPS / 10_000);
    const money = (minor: number) => `$${(minor / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const rawPlatforms = Array.isArray(campaign.sourcePlatforms) ? campaign.sourcePlatforms : [];
    const platforms = [...new Set(rawPlatforms.flatMap((item) => {
      if (!item || typeof item !== "object" || !("platform" in item) || typeof item.platform !== "string") return [];
      return [platformLabel(item.platform.toUpperCase())];
    }))];
    return {
      id: `partner-${campaign.id}`, slug: campaign.id, href: `/campaigns/${campaign.id}`,
      title: campaign.localTitle ?? "PACLIPS Campaign", brand: "PACLIPS", category: "Campaign",
      type: "CLIPPING", platforms, reward: campaign.creatorOfferLabel ?? "See campaign brief",
      rewardUnit: "creator reward", spent: money(totalMinor - remainingMinor), budget: money(totalMinor),
      progress: totalMinor > 0 ? Math.min(100, Math.round((totalMinor - remainingMinor) / totalMinor * 100)) : 0,
      creatorCount: 0, joinable: false,
    };
  });
  const allJoinedCampaignSlides = [...joinedCampaignSlides, ...partnerSlides];
  const openCampaignSlides = (data?.openCampaigns ?? []).map((campaign) => toCampaignSlide(campaign, true));
  const creatorTier = computeCreatorTier({
    approvedClips: submissions.filter((s) => (s.contentReviewPassedAt !== null && s.contentReviewStatus !== "REJECTED") || (s.contentReviewStatus === "LEGACY" && s.status === "APPROVED")).length,
    rejectedClips: submissions.filter((s) => s.contentReviewStatus === "REJECTED" || s.contentReviewStatus === "LEGACY" && s.status === "REJECTED").length,
    flaggedClips: submissions.filter((s) => s.flags.length > 0).length,
    totalEligibleViews: totalViews,
    verifiedSocialCount: verifiedAccounts.length,
  });

  return (
    <main className="creator-dashboard section-shell">
      <section className="creator-welcome" id="workspace-overview">
        <div>
          <span className="section-kicker">
            {creatorTier.label.toUpperCase()}  |  TRUST SCORE {creatorTier.trustScore}/100  |  {creatorTier.approvalRatePct}% QA PASS
          </span>
          <h1>Good to see you{user.name ? `, ${user.name.split(/\s+/)[0]}` : ""}.</h1>
          <p>{creatorTier.nextMilestone}</p>
        </div>
        <div className="creator-welcome-actions">
          <Link className="button button-secondary" href={`/u/${user.id}`}>Public portfolio <span aria-hidden="true">{"\u2197"}</span></Link>
          <Link className="button button-secondary" href="#submit-clip">Submit a clip <span aria-hidden="true">{"\u2193"}</span></Link>
          <Link className="button button-secondary" href="/studio">PACLIPS Studio <span aria-hidden="true">{"\u2197"}</span></Link>
          <Link className="button" href="/campaigns">Explore campaigns <span aria-hidden="true">{"\u2192"}</span></Link>
        </div>
      </section>
      <WorkspaceNav label="Creator" items={[
        { label: "Overview", href: "#workspace-overview" },
        { label: "My campaigns", href: "#my-campaigns" },
        { label: "Submit a clip", href: "#submit-clip" },
        { label: "Submissions", href: "#my-submissions" },
        { label: "Payouts", href: "#creator-payouts" },
      ]} />
      {statusMessage && <p id="dashboard-notice" role="status" className="creator-action-success">{statusMessage}</p>}

      {!data ? <section className="creator-load-error" role="alert"><h2>Your workspace could not load.</h2><p>We couldn't reach the campaign database. Please refresh in a moment.</p></section> : <>
        <section className="creator-section creator-featured-campaigns" id="my-campaigns"><div className="creator-section-heading"><div><span className="section-kicker">YOUR CAMPAIGNS</span><h2>Your current briefs.</h2></div><Link href="/campaigns" className="text-link">Explore more <span aria-hidden="true">{"\u2192"}</span></Link></div>
          {allJoinedCampaignSlides.length ? <CreatorCampaignCarousel items={allJoinedCampaignSlides} label="Your joined campaigns" /> : <div className="creator-empty creator-empty-featured"><h3>Your next story starts here.</h3><p>Explore active campaigns, find a brief that fits your style, and join when you're ready.</p><Link href="/campaigns" className="button button-small">Explore campaigns</Link></div>}
        </section>
        <section className="creator-stat-grid" aria-label="Earnings summary">
          <article><span>In process</span><strong>{totals.queued}</strong><small>Content review or financial eligibility pending</small></article>
          <article><span>Arriving</span><strong>{formatPkr(totals.arriving)}</strong><small>Finalized and within any earning hold</small></article>
          <article><span>Received</span><strong>{formatPkr(totals.received)}</strong><small>Completed creator transfers</small></article>
          <article><span>Eligible views</span><strong>{totalViews.toLocaleString()}</strong><small>Latest views minus each baseline</small></article>
        </section>

        <div className="creator-overview-grid">
          <section className="creator-panel creator-views-panel"><div className="creator-panel-heading"><div><span className="section-kicker">VIEW HISTORY</span><h2>Your recent reach.</h2></div><span>Latest available snapshots</span></div>
            {data.snapshots.length ? <div className="creator-chart" role="img" aria-label="View snapshot totals over the last seven days">{dailyViews.map((day) => <div className="creator-chart-day" key={day.key}><div className="creator-chart-bar-wrap"><span style={{ height: `${Math.max(day.views ? 8 : 2, Math.round(day.views / maxViews * 100))}%` }} title={`${day.views.toLocaleString()} views`} /></div><small>{day.date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</small><b>{day.views.toLocaleString()}</b></div>)}</div> : <div className="creator-empty-inline"><strong>No view snapshots yet.</strong><span>Views appear when the team verifies and records a clip's performance.</span></div>}
          </section>
          <section className="creator-panel creator-quick-panel"><span className="section-kicker">QUICK ACTIONS</span><h2>Keep things moving.</h2><Link href="/campaigns" className="creator-action-link"><span>Find a campaign</span><b aria-hidden="true">{"\u2192"}</b></Link><a href="#submit-clip" className="creator-action-link"><span>Submit a clip</span><b aria-hidden="true">{"\u2193"}</b></a><a href="#my-submissions" className="creator-action-link"><span>Review your submissions</span><b aria-hidden="true">{"\u2193"}</b></a></section>
        </div>

        {!!instructionCampaigns.length && <section className="creator-section" id="posting-instructions"><div className="creator-section-heading"><div><span className="section-kicker">CAMPAIGN BRIEF</span><h2>Posting instructions &amp; OTP.</h2></div><span className="creator-section-note">Instructions unlock after OTP verification where required.</span></div><div className="creator-submissions-list">{instructionCampaigns.map(({ campaign, otp }) => <article className="creator-submission-row" key={campaign.id}><div className="creator-submission-main"><span className="creator-submission-status">{campaign.requirePostingOtp ? "OTP REQUIRED" : "INSTRUCTIONS"}</span><h3>{campaign.title}</h3>{campaign.requirePostingOtp && !otp?.verifiedAt ? <p>Request a one-time code by email, then verify it to reveal the posting instructions for this campaign.</p> : <p>{campaign.postingInstructions || "No additional posting instructions were supplied for this campaign."}</p>}{process.env.DB_ENVIRONMENT === "qa" && !otp?.verifiedAt && otp?.codePreview && <p>QA code: {otp.codePreview}</p>}</div>{campaign.requirePostingOtp && !otp?.verifiedAt ? <div className="creator-submission-stats"><form action={requestPostingOtp}><input type="hidden" name="campaignId" value={campaign.id} /><button className="button button-secondary button-small">Request posting OTP</button></form><form action={verifyPostingOtp} className="creator-appeal-form"><input type="hidden" name="campaignId" value={campaign.id} /><label>Verify OTP<input name="otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} minLength={6} required aria-label={`Verify posting OTP for ${campaign.title}`} /></label><button className="button button-small">Verify OTP</button></form></div> : null}{campaign.requirePostingOtp && otp?.verifiedAt ? <span className="creator-submission-status status-approved">OTP verified</span> : null}</article>)}</div></section>}

        {!!(data.applications?.length) && <section className="creator-section"><div className="creator-section-heading"><div><span className="section-kicker">CAMPAIGN APPLICATIONS</span><h2>Application status.</h2></div></div><div className="creator-submissions-list">{data.applications.map((application) => <article className="creator-submission-row" key={application.id}><div className="creator-submission-main"><span className={`creator-submission-status status-${application.status.toLowerCase()}`}>{statusLabel(application.status)}</span><h3><Link href={`/campaigns/${application.campaign.slug}`}>{application.campaign.title}</Link></h3><span>{application.campaign.brand.name}  |  Sent {application.createdAt.toLocaleDateString()}</span></div></article>)}</div></section>}

        {data.openCampaigns.length > 0 && <section className="creator-section creator-open-campaigns"><div className="creator-section-heading"><div><span className="section-kicker">OPEN TO JOIN</span><h2>Fresh briefs to explore.</h2></div><Link href="/campaigns" className="text-link">All campaigns <span aria-hidden="true">{"\u2192"}</span></Link></div><CreatorCampaignCarousel items={openCampaignSlides} label="Campaigns open to join" /></section>}

        <section className="creator-submit-section" id="submit-clip"><div><span className="section-kicker">READY TO SHARE YOUR WORK?</span><h2>Submit a clip.</h2><p>Choose a campaign you joined and paste the public post URL. Your submission will be reviewed according to the campaign's review setting.</p></div>{submissionCampaigns.length ? <SubmissionForm campaigns={submissionCampaigns} accounts={verifiedAccounts} drafts={data?.drafts ?? []} /> : <div className="creator-empty-inline">
<strong>Join a campaign first.</strong><span>Your joined campaigns will be available in this form.</span><Link className="text-link" href="/campaigns">Browse active campaigns {"\u2192"}</Link></div>}</section>

        <section className="creator-section" id="my-submissions"><div className="creator-section-heading"><div><span className="section-kicker">CLIP REVIEW</span><h2>My submissions.</h2></div><span className="creator-section-note">Final campaign decisions and payout progress appear here.</span></div>
           {submissions.length || partnerSubmissions.length ? <div className="creator-submissions-list">{partnerSubmissions.map((submission) => {
             const partnerStatus: Record<string, string> = { RECEIVED: "Received · waiting for review", FORWARDED: "Forwarded for campaign review", SOURCE_APPROVED: "Approved · funds pending", SOURCE_REJECTED: "Rejected", ON_HOLD: "On hold", SOURCE_SETTLED: "Funds cleared · payout queued", PAID: "Paid" };
             return <article className="creator-submission-row" key={`partner-${submission.id}`}><div className="creator-submission-main"><span className={`creator-submission-status status-${submission.status.toLowerCase()}`}>{partnerStatus[submission.status] ?? statusLabel(submission.status)}</span><h3><Link href={`/campaigns/${submission.partnerCampaign.id}`}>{submission.partnerCampaign.localTitle ?? "PACLIPS campaign"}</Link></h3><span>Submitted {submission.createdAt.toLocaleDateString()}</span><a href={submission.url} target="_blank" rel="noopener noreferrer">Open post <span aria-hidden="true">{"\u2197"}</span></a>{submission.reviewerNote && <p className="creator-rejection-reason">Reviewer note: {submission.reviewerNote}</p>}{submission.creatorPayoutMinor !== null && submission.creatorPayoutCurrency && <div className="creator-submission-stats"><strong>{(submission.creatorPayoutMinor / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {submission.creatorPayoutCurrency}<small>creator share</small></strong>{submission.paidAt && <small>Paid {submission.paidAt.toLocaleDateString()}</small>}</div>}</div></article>;
           })}{submissions.map((submission) => <article className="creator-submission-row" key={submission.id}><div className="creator-submission-main"><span className={`creator-submission-status status-${submission.status.toLowerCase()}`}>Eligibility  |  {statusLabel(submission.status)}{submission.version > 1 ? `  |  v${submission.version}` : ""}</span><span className="creator-submission-status">Content review  |  {statusLabel(submission.contentReviewStatus)}</span>{submission.botScore !== null && <span className="creator-submission-status">Risk {submission.botScore}</span>}{submission.payoutFrozen && <span className="creator-submission-status status-rejected">Payout frozen</span>}{submission.reviewDueAt && submission.status === "PENDING" && submission.contentReviewStatus !== "PASSED" && <span className="creator-submission-status">Review due {submission.reviewDueAt.toLocaleDateString()}</span>}<h3>{submission.campaign.title}</h3>
<span>{platformLabel(submission.platform)}  |  Submitted {submission.submittedAt.toLocaleDateString()}</span><a href={submission.url} target="_blank" rel="noopener noreferrer">Open post <span aria-hidden="true">{"\u2197"}</span></a>{submission.contentReviewNote && <p className="creator-rejection-reason">Content-review note: {submission.contentReviewNote}</p>}{submission.contentReviewStatus === "NEEDS_PUBLIC_ACCESS" && submission.accessWindowExpiresAt && <p className="creator-form-note">Make the same post public and report back by {submission.accessWindowExpiresAt.toLocaleString()}. Public access does not auto-approve it.</p>}<span>{submission.eligibleViews.toLocaleString()} eligible views  |  {submission.qualified ? "Qualified" : `Needs ${submission.threshold.toLocaleString()}`}</span>{submission.earning ? <span>Earnings {statusLabel(submission.earning.phase)}{submission.earning.walletCreditedAt ? "  |  wallet credited" : ""}{!submission.earning.finalized ? "  |  awaiting finalization" : ""}</span> : null}
</div>{submission.contentReviewStatus === "NEEDS_PUBLIC_ACCESS" && <form action={reportPostPublic} className="creator-appeal-form"><input type="hidden" name="submissionId" value={submission.id} /><button className="button button-secondary button-small">I made the same post public  -  request a human recheck</button></form>}{["NEEDS_PUBLIC_ACCESS", "MANUAL_REVIEW_REQUIRED"].includes(submission.contentReviewStatus) && <form action={correctPostUrl} className="creator-appeal-form"><input type="hidden" name="submissionId" value={submission.id} /><label>Corrected URL for the same post<input name="url" type="url" required maxLength={500} placeholder="https://..." /></label><small>A different post is a resubmission and must follow campaign deadline rules.</small><button className="button button-secondary button-small">Request recheck with corrected URL</button></form>}{submission.contentReviewStatus === "PASSED" && <form action={reportContentIncident} className="creator-appeal-form"><input type="hidden" name="submissionId" value={submission.id} /><label>Report an access or material-edit issue<select name="reason" defaultValue="INACCESSIBLE"><option value="INACCESSIBLE">Post is inaccessible</option><option value="MATERIAL_EDIT">Post was materially edited</option></select></label><label>Details<input name="note" minLength={3} maxLength={500} required /></label><button className="button button-secondary button-small">Request manual recheck</button></form>}{submission.contentReviewStatus === "MANUAL_REVIEW_REQUIRED" && <p className="creator-form-note">A human reviewer must recheck this post. Its content status does not automatically approve, reject, or reverse earnings.</p>}<div className="creator-submission-stats"><strong>{(submission.snapshots[0]?.views ?? 0).toLocaleString()} <small>latest views</small></strong><strong>{formatPkr(Math.max(0, (submission.earning?.amountCents ?? 0) - (submission.earning?.feeAmountCents ?? 0)))} <small>net earning</small></strong>{(submission.earning?.feeAmountCents ?? 0) > 0 && <small>Fee: {formatPkr(submission.earning?.feeAmountCents ?? 0)}</small>}</div>{submission.contentReviewStatus === "REJECTED" && <><p className="creator-rejection-reason">Content review rejected: {submission.contentReviewNote ?? "See the reviewer note above."}</p>{submission.appealStatus ? <p>Appeal: {statusLabel(submission.appealStatus)}</p> : <SubmissionAppealForm submissionId={submission.id} />}</>}{submission.status === "REJECTED" && submission.contentReviewStatus === "LEGACY" && submission.rejectionReason && <><p className="creator-rejection-reason">Legacy review note: {submission.rejectionReason}</p>{submission.appealStatus ? <p>Appeal: {statusLabel(submission.appealStatus)}</p> : <SubmissionAppealForm submissionId={submission.id} />}</>}{(submission.contentReviewStatus === "REJECTED" || submission.contentReviewStatus === "CHANGES_REQUESTED" || submission.contentReviewStatus === "NEEDS_PUBLIC_ACCESS" || submission.contentReviewStatus === "LEGACY" && (submission.status === "REJECTED" || submission.appealStatus === "UPHELD")) && submission.campaign.allowResubmission && !submission.resubmissions.length && <ResubmissionForm submissionId={submission.id} campaignTitle={submission.campaign.title} accounts={verifiedAccounts} requirePostingOtp={submission.campaign.requirePostingOtp} />}{!!submission.feedback.length && <div className="creator-feedback-list">{submission.feedback.map((note) => <p key={note.id}><strong>{note.kind.toLowerCase().replaceAll("_", " ")}:</strong> {note.note}</p>)}</div>}</article>)}</div> : <div className="creator-empty"><h3>Your clips will show here.</h3><p>Join a campaign and submit a public post URL to start a review.</p></div>}
        </section>
        <div id="creator-payouts"><PayoutManagement methods={data.payoutMethods} payouts={data.payouts.map((payout) => ({ ...payout, requestedAt: payout.requestedAt.toISOString() }))} wallet={data.wallet} availableCents={Math.min(data.availablePayoutCents, data.wallet.availableCents)}
 minimumCents={siteConfig.minimumPayoutPkr * 100} maximumCents={siteConfig.maximumPayoutPkr * 100} />
        </div>
        <SocialVerificationPanel accounts={data.socialAccounts} requests={data.socialRequests} />
        <NotificationInbox items={data.notifications} />
      </>}
    </main>
  );
}
