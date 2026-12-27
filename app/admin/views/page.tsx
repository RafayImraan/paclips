import { campaignPoolCents } from "@/lib/campaign-economics";
import { formatPkr } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { recordManualViews, reviewSubmission } from "@/app/admin/actions";

export const dynamic = "force-dynamic";
const money = (cents: number) => formatPkr(cents);

export default async function AdminViewsPage() {
  const submissions = await prisma.submission.findMany({
    where: { OR: [
      { status: "APPROVED", OR: [{ contentReviewPassedAt: { not: null } }, { contentReviewStatus: "LEGACY" }] },
      { status: "PENDING", contentReviewStatus: "PASSED" },
      { status: "REJECTED", appealStatus: "OVERTURNED", contentReviewStatus: "PASSED" },
    ] }, orderBy: [{ submittedAt: "desc" }, { id: "desc" }], take: 100,
    include: { user: { select: { name: true, email: true } }, campaign: { select: { title: true, reviewMode: true, payPer1kCents: true, spentCents: true, budgetCents: true, targetPrizePoolCents: true } }, snapshots: { orderBy: [{ capturedAt: "desc" }, { id: "desc" }], take: 3 }, earning: { select: { amountCents: true, status: true } } },
  });
  return <main className="admin-page section-shell">
    <header className="admin-heading"><span className="section-kicker">VIEWS & EARNINGS</span><h1>Proof in the<br /><span className="blue-text">numbers.</span></h1><p>Only content-passed submissions enter the independent view/eligibility process. A snapshot can trigger eligibility checks; it does not change content-review state. Where no authorized provider is available, record verified counts with secure evidence.</p></header>
    <div className="admin-empty"><h3>Manual evidence capture</h3><p>Upload the screenshot to your approved evidence storage, then paste its HTTPS link. This project does not yet include screenshot file storage. Anomaly flags request human review and never reject a submission automatically.</p></div>
    <section className="admin-queue-section"><div className="admin-section-heading"><div><span className="section-kicker">CONTENT-PASSED VIEW CANDIDATES</span><h2>Snapshot / eligibility queue <b>{submissions.length}</b></h2></div></div>
      {submissions.length ? <div className="admin-card-list">{submissions.map((item) => <article className="admin-review-card admin-views-card" key={item.id}>
        <div><span className="brand-campaign-status request-requested">{item.platform}</span><span className="admin-review-badge">Eligibility · {item.status.toLowerCase()}</span><span className="admin-review-badge">Content · {item.contentReviewStatus.toLowerCase().replaceAll("_", " ")}</span><h3>{item.campaign.title}</h3><p>{item.user.name ?? item.user.email ?? "Creator"} · {money(item.campaign.payPer1kCents)} / 1K</p><a href={item.url} target="_blank" rel="noopener noreferrer">Open public post ↗</a>
          <small>{item.snapshots[0] ? item.snapshots[0].views.toLocaleString() + " views · " + item.snapshots[0].source + " · " + item.snapshots[0].capturedAt.toLocaleString() : "No verified snapshot yet"} · earning {item.earning ? money(item.earning.amountCents) + " (" + item.earning.status.toLowerCase() + ")" : "not calculated"}</small>
          {item.flags.length ? <p className="admin-view-flags">Review flags: {item.flags.join(" · ")}</p> : null}
          {item.snapshots[0]?.evidenceUrl ? <a href={item.snapshots[0].evidenceUrl} target="_blank" rel="noopener noreferrer">Open latest evidence ↗</a> : null}
          <small>Campaign prize pool {money(item.campaign.spentCents)} distributed / {money(campaignPoolCents(item.campaign))}</small>
        </div>
        <form action={recordManualViews} className="admin-view-form"><input type="hidden" name="submissionId" value={item.id} /><label>Verified views<input name="views" type="number" min="0" max="2000000000" required /></label><label>Screenshot evidence HTTPS URL<input name="evidenceUrl" type="url" placeholder="https://…" required /></label><label>Admin note (optional)<input name="note" maxLength={300} placeholder="Verification context" /></label><button className="button button-small">Save snapshot & recalculate</button></form>{item.contentReviewStatus === "PASSED" && item.campaign.reviewMode === "ADMIN" && <form action={reviewSubmission} className="admin-view-form"><input type="hidden" name="submissionId" value={item.id} /><label>Content access/edit incident<input name="reason" minLength={3} maxLength={500} required placeholder="Why does this need a human recheck?" /></label><button className="button button-secondary button-small" name="decision" value="MANUAL_REVIEW_REQUIRED">Flag for manual recheck</button><button className="button button-secondary button-small" name="decision" value="NEEDS_PUBLIC_ACCESS">Needs public access · 48h</button></form>}
      </article>)}</div> : <div className="admin-empty"><h3>No approved submissions yet.</h3><p>Approved creator posts will appear here.</p></div>}
    </section>
  </main>;
}
