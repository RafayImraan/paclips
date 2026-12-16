import Link from "next/link";
import { requireRole } from "@/lib/authz";
import { campaignPoolCents } from "@/lib/campaign-economics";
import { formatPkr } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { changeCampaignState, manageBrandMember, reviewBrandSubmission, reviewCampaignApplication, updateCampaignBrief } from "@/app/brand/actions";
import { NotificationInbox } from "@/components/NotificationInbox";
import { WorkspaceNav } from "@/components/layout/WorkspaceNav";

export const dynamic = "force-dynamic";

const money = (cents: number) => formatPkr(cents);
const statusLabel = (value: string) => value.toLowerCase().replaceAll("_", " ");

export default async function BrandDashboardPage() {
  const user = await requireRole("BRAND");
  const [brands, notifications] = await Promise.all([
    prisma.brand.findMany({
      where: { OR: [{ ownerId: user.id }, { members: { some: { userId: user.id } } }] },
      orderBy: { name: "asc" },
      include: {
        members: { orderBy: { createdAt: "asc" }, include: { user: { select: { name: true, email: true } } } },
        campaigns: { orderBy: { createdAt: "desc" }, include: { _count: { select: { members: true, submissions: true } }, submissions: { where: { status: "APPROVED" }, select: { snapshots: { orderBy: { capturedAt: "desc" }, take: 1, select: { views: true } } } } } },
      },
    }),
    prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, title: true, body: true, createdAt: true, readAt: true } }),
  ]);
  if (!brands.length) return <main className="brand-dashboard section-shell"><section className="brand-workspace-empty"><span className="section-kicker">BRAND WORKSPACE</span><h1>Your brand access is being set up.</h1><p>This account is approved for the Brand workspace, but it is not linked to a brand profile yet. Contact the PACLIPS team to connect one.</p><Link href="/for-brands" className="button">Contact PACLIPS</Link></section><NotificationInbox items={notifications} /></main>;

  const brandIds = brands.map((brand) => brand.id);
  const [transactions, requests, latestSubmissions, brandReviewQueue, applications] = await Promise.all([
    prisma.transaction.findMany({ where: { brandId: { in: brandIds }, type: "BRAND_FUNDING" }, orderBy: { createdAt: "desc" }, select: { amountCents: true, createdAt: true } }),
    prisma.fundingRequest.findMany({ where: { brandId: { in: brandIds } }, orderBy: { requestedAt: "desc" }, take: 5, include: { brand: { select: { name: true } }, campaign: { select: { title: true } } } }),
    prisma.submission.findMany({ where: { status: { in: ["PENDING", "APPROVED", "REJECTED"] }, campaign: { brandId: { in: brandIds } } }, orderBy: { submittedAt: "desc" }, take: 8, include: { campaign: { select: { title: true, slug: true, brand: { select: { name: true } } } }, user: { select: { name: true } }, snapshots: { orderBy: { capturedAt: "desc" }, take: 1, select: { views: true } }, earning: true } }),
    prisma.submission.findMany({ where: { status: "PENDING", campaign: { brandId: { in: brandIds }, reviewMode: "BRAND" } }, orderBy: { submittedAt: "asc" }, take: 100, include: { campaign: { select: { title: true } }, user: { select: { name: true } } } }),
    prisma.campaignApplication.findMany({ where: { status: "PENDING", campaign: { brandId: { in: brandIds }, reviewMode: "BRAND" } }, orderBy: { createdAt: "asc" }, take: 100, include: { campaign: { select: { title: true } }, user: { select: { name: true, email: true } }, socialAccount: { select: { platform: true, handle: true } } } }),
  ]);
  const campaigns = brands.flatMap((brand) => brand.campaigns.map((campaign) => ({ ...campaign, brandName: brand.name })));
  const spend = campaigns.reduce((sum, campaign) => sum + campaign.spentCents, 0);
  const funded = transactions.reduce((sum, transaction) => sum + transaction.amountCents, 0);
  const approvedViews = brands.flatMap((brand) => brand.campaigns.flatMap((campaign) => campaign.submissions)).reduce((sum, submission) => sum + (submission.snapshots[0]?.views ?? 0), 0);
  const costPerThousand = approvedViews ? Math.round(spend * 1000 / approvedViews) : 0;
  const activeCampaigns = campaigns.filter((campaign) => campaign.status === "ACTIVE").length;
  const topClips = [...latestSubmissions].filter((submission) => submission.status === "APPROVED").sort((a, b) => (b.snapshots[0]?.views ?? 0) - (a.snapshots[0]?.views ?? 0)).slice(0, 5);

  return <main className="brand-dashboard section-shell">
    <NotificationInbox items={notifications} />
    <section className="brand-dashboard-welcome" id="workspace-overview"><div><span className="section-kicker">BRAND WORKSPACE</span><h1>Good work starts<br />with a <span className="blue-text">clear brief.</span></h1><p>Manage campaigns, review creator work, and follow confirmed funding for {brands.length === 1 ? brands[0].name : `${brands.length} brand profiles`}.</p></div><div className="brand-dashboard-actions"><Link href="/brand/campaigns/new" className="button">Create a campaign <span aria-hidden="true">→</span></Link><Link href="/brand/billing" className="button button-secondary">Billing</Link></div></section>
    <WorkspaceNav label="Brand" items={[
      { label: "Overview", href: "#workspace-overview" },
      { label: "Campaigns", href: "#brand-campaigns" },
      { label: "Creator work", href: "#creator-submissions" },
      { label: "Team", href: "#brand-team" },
      { label: "Billing", href: "/brand/billing" },
    ]} />

    <section className="brand-metric-grid" aria-label="Brand performance summary"><article><span>Total spend</span><strong>{money(spend)}</strong><small>Recorded campaign spend</small></article><article><span>Approved views</span><strong>{approvedViews.toLocaleString()}</strong><small>Latest available snapshots</small></article><article><span>Cost per 1K views</span><strong>{approvedViews ? money(costPerThousand) : "—"}</strong><small>Spend divided by verified views</small></article><article><span>Active campaigns</span><strong>{activeCampaigns}</strong><small>{campaigns.length} total campaigns</small></article></section>

    <section className="brand-dashboard-tools"><div><span className="section-kicker">FUNDING BALANCE</span><strong>{money(funded - spend)}</strong><small>{money(funded)} confirmed funding · funding requests don’t change balances until the team verifies receipt.</small></div><Link href="/brand/billing" className="text-link">Request or review funding <span aria-hidden="true">→</span></Link></section>

    <section className="brand-work-section" id="brand-team"><div className="brand-work-heading"><div><span className="section-kicker">BRAND TEAM</span><h2>Who can moderate.</h2><p>Owners can add or remove admins and moderators. Moderators can review applications and brand-mode submissions.</p></div></div>
      <div className="brand-team-list">{brands.map((brand) => <article className="brand-team-card" key={brand.id}><div><h3>{brand.name}</h3><p>Owner · {brand.ownerId === user.id ? "You" : "Brand account"}</p>{brand.members.length ? <ul>{brand.members.map((member) => <li key={member.id}><strong>{member.user.name ?? member.user.email ?? "Team member"}</strong><span>{member.role.toLowerCase()}</span><small>{member.user.email ?? "No email"}</small></li>)}</ul> : <p className="brand-review-note">No team members yet.</p>}</div>{user.role === "ADMIN" || brand.ownerId === user.id ? <form action={manageBrandMember} className="creator-submit-form"><input type="hidden" name="brandId" value={brand.id} /><label>Member email<input name="email" type="email" required maxLength={160} placeholder="teammate@example.com" /></label><label>Role<select name="role" defaultValue="MODERATOR"><option value="MODERATOR">Moderator</option><option value="ADMIN">Admin</option></select></label><div><button className="button button-small" name="action" value="ADD">Add / update member</button><button className="button button-secondary button-small" name="action" value="REMOVE">Remove member</button></div><small>The account must already exist on PACLIPS. Removing a member takes effect immediately.</small></form> : null}</article>)}</div>
    </section>

    <section className="brand-work-section" id="brand-campaigns"><div className="brand-work-heading"><div><span className="section-kicker">CAMPAIGN MANAGEMENT</span><h2>Your campaigns.</h2></div><Link href="/brand/campaigns/new" className="text-link">Create campaign <span aria-hidden="true">→</span></Link></div>
      {campaigns.length ? <div className="brand-campaign-list">{campaigns.map((campaign) => <article className="brand-campaign-card" key={campaign.id}><div className="brand-campaign-heading"><span className={`brand-campaign-status campaign-${campaign.status.toLowerCase()}`}>{statusLabel(campaign.status)}</span><small>{campaign.brandName} · {campaign.type === "CLIPPING" ? "Clipping" : "UGC"}</small><h3><Link href={`/campaigns/${campaign.slug}`}>{campaign.title}</Link></h3><p>{campaign.brief}</p></div><div className="brand-campaign-stats"><div><span>Prize pool</span><strong>{money(campaignPoolCents(campaign))}</strong></div><div><span>Distributed</span><strong>{money(campaign.spentCents)}</strong></div><div><span>Creators</span><strong>{campaign._count.members}</strong></div><div><span>Submissions</span><strong>{campaign._count.submissions}</strong></div><div><span>Approved views</span><strong>{campaign.submissions.reduce((sum, submission) => sum + (submission.snapshots[0]?.views ?? 0), 0).toLocaleString()}</strong></div></div>
        {campaign.status === "ACTIVE" || campaign.status === "PAUSED" ? <form action={changeCampaignState} className="brand-campaign-state-form"><input type="hidden" name="campaignId" value={campaign.id} /><input type="hidden" name="action" value={campaign.status === "ACTIVE" ? "PAUSE" : "RESUME"} /><button className="button button-small button-secondary" type="submit">{campaign.status === "ACTIVE" ? "Pause campaign" : "Resume campaign"}</button></form> : <p className="brand-review-note">This campaign is not live. PACLIPS will review its terms before it can launch.</p>}
        {["DRAFT", "PENDING_REVIEW"].includes(campaign.status) && <details className="brand-edit-brief"><summary>Edit campaign title and brief</summary><form action={updateCampaignBrief}><input type="hidden" name="campaignId" value={campaign.id} /><label>Title<input name="title" defaultValue={campaign.title} minLength={4} maxLength={100} required /></label><label>Brief<textarea name="brief" defaultValue={campaign.brief} minLength={40} maxLength={5000} rows={4} required /></label><button className="button button-small" type="submit">Save brief</button><small>Live campaign terms cannot be changed here. Submit a new brief for PACLIPS review instead.</small></form></details>}
      </article>)}</div> : <div className="brand-workspace-empty"><h3>No campaigns yet.</h3><p>Create a campaign brief for PACLIPS review.</p><Link className="button button-small" href="/brand/campaigns/new">Create campaign</Link></div>}
    </section>

    <section className="brand-work-section" id="creator-submissions"><div className="brand-work-heading"><div><span className="section-kicker">CREATOR SUBMISSIONS</span><h2>Recent work.</h2></div><Link href="/api/brand/report" className="text-link">Download campaign CSV <span aria-hidden="true">↓</span></Link></div>
      {latestSubmissions.length ? <div className="brand-submission-feed">{latestSubmissions.map((submission) => <article key={submission.id}><div><span className={`creator-submission-status status-${submission.status.toLowerCase()}`}>{statusLabel(submission.status)}</span><h3>{submission.campaign.title}</h3><small>{submission.campaign.brand.name} · {submission.user.name ?? "Creator"} · {submission.submittedAt.toLocaleDateString()}</small></div><div className="brand-submission-result"><strong>{(submission.snapshots[0]?.views ?? 0).toLocaleString()} <small>views</small></strong><strong>{submission.earning ? money(submission.earning.amountCents) : money(0)} <small>earning</small></strong><a href={submission.url} target="_blank" rel="noopener noreferrer">Open post ↗</a></div></article>)}</div> : <div className="brand-workspace-empty"><h3>Creator work will appear here.</h3><p>Submissions for your campaigns will show up after creators join and post.</p></div>}
    </section>

    {topClips.length > 0 && <section className="brand-work-section"><div className="brand-work-heading"><div><span className="section-kicker">APPROVED CREATOR WORK</span><h2>Top clips.</h2></div></div><div className="brand-top-clips">{topClips.map((submission) => <a href={submission.url} key={submission.id} target="_blank" rel="noopener noreferrer"><span>{submission.campaign.brand.name}</span><strong>{submission.campaign.title}</strong><small>{(submission.snapshots[0]?.views ?? 0).toLocaleString()} views · Open post ↗</small></a>)}</div></section>}

    {applications.length > 0 && <section className="brand-work-section"><div className="brand-work-heading"><div><span className="section-kicker">CREATOR APPLICATIONS</span><h2>Waiting for your decision.</h2></div></div><div className="admin-card-list">{applications.map((application) => <article className="admin-review-card" key={application.id}><div><h3>{application.campaign.title}</h3><p>{application.user.name ?? application.user.email ?? "Creator"} · {application.socialAccount.platform} · @{application.socialAccount.handle}</p><pre>{JSON.stringify(application.answers, null, 2)}</pre></div><form action={reviewCampaignApplication}><input type="hidden" name="applicationId" value={application.id} /><button className="button button-small" name="decision" value="APPROVED">Approve and invite</button><button className="button button-secondary button-small" name="decision" value="NOT_ELIGIBLE">Mark not eligible</button></form></article>)}</div></section>}

    {brandReviewQueue.length > 0 && <section className="brand-work-section"><div className="brand-work-heading"><div><span className="section-kicker">BRAND MODERATION</span><h2>Submissions to review.</h2><p>Give a rejection reason that matches a campaign rule or the published brief.</p></div></div><div className="admin-card-list">{brandReviewQueue.map((submission) => <article className="admin-review-card" key={submission.id}><div><h3>{submission.campaign.title}</h3><p>{submission.user.name ?? "Creator"} · {submission.platform} · {submission.submittedAt.toLocaleString()}</p><a href={submission.url} target="_blank" rel="noopener noreferrer">Open public post ↗</a></div><form action={reviewBrandSubmission}><input type="hidden" name="submissionId" value={submission.id} /><label>Rejection reason<input name="reason" maxLength={500} placeholder="Required for rejection; must match rules or brief" /></label><button className="button button-small" name="decision" value="APPROVE">Approve</button><button className="button button-secondary button-small" name="decision" value="REJECT">Reject</button></form></article>)}</div></section>}

    {requests.length > 0 && <section className="brand-work-section"><div className="brand-work-heading"><div><span className="section-kicker">FUNDING REQUESTS</span><h2>Pending with PACLIPS.</h2></div><Link href="/brand/billing" className="text-link">Billing history <span aria-hidden="true">→</span></Link></div><div className="brand-request-strip">{requests.map((request) => <article key={request.id}><span className={`brand-campaign-status request-${request.status.toLowerCase()}`}>{statusLabel(request.status)}</span><strong>{money(request.amountCents)}</strong><small>{request.brand.name}{request.campaign ? ` · ${request.campaign.title}` : " · General funding"}</small></article>)}</div></section>}
  </main>;
}
