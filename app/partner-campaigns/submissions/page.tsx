import Link from "next/link";
import { requireRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Partner submission status", robots: { index: false, follow: false } };

function money(amountMinor: number | null, currency: string | null) {
  if (amountMinor === null || !currency) return null;
  return `${currency} ${(amountMinor / 100).toFixed(2)}`;
}

async function getUserPartnerSubmissions(userId: string) {
  return prisma.partnerSubmission.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { partnerCampaign: { select: { localTitle: true, displayBrand: true, creatorOfferLabel: true, creatorOfferText: true } } },
  });
}

export default async function PartnerSubmissionHistoryPage() {
  const user = await requireRole("CREATOR");
  let submissions: Awaited<ReturnType<typeof getUserPartnerSubmissions>> = [];
  try {
    submissions = await getUserPartnerSubmissions(user.id);
  } catch {
    submissions = [];
  }

  return (
    <main className="dashboard-page section-shell">
      <header className="dashboard-heading">
        <span className="section-kicker">PARTNER CAMPAIGNS</span>
        <h1>My submitted<br /><span className="blue-text">post URLs.</span></h1>
        <p>Track manual review and settlement status for partner campaign links submitted through PACLIPS.</p>
      </header>
      <div style={{ margin: "20px 0" }}><Link href="/campaigns" className="button button-secondary button-small">Browse campaigns</Link></div>
      {submissions.length ? (
        <div className="admin-card-list">
          {submissions.map((submission) => (
            <article className="admin-review-card" key={submission.id}>
              <div>
                <span className={`brand-campaign-status campaign-${submission.status.toLowerCase()}`}>{submission.status.replaceAll("_", " ")}</span>
                <h3>{submission.partnerCampaign.localTitle ?? "Partner campaign"}</h3>
                <p>{submission.partnerCampaign.displayBrand ?? "PACLIPS partner"} · Submitted {submission.createdAt.toLocaleString()}</p>
                <a className="text-link" href={submission.url} target="_blank" rel="noopener noreferrer">Open your post ↗</a>
                {submission.sourceSubmissionId && <small>Source submission reference: {submission.sourceSubmissionId}</small>}
                {submission.creatorPayoutMinor !== null && <small>Creator payout recorded: {money(submission.creatorPayoutMinor, submission.creatorPayoutCurrency)}{submission.status === "PAID" ? ` · paid ${submission.paidAt?.toLocaleString() ?? ""}` : " · awaiting manual cashout"}</small>}
                {submission.reviewerNote && <small>Update: {submission.reviewerNote}</small>}
              </div>
              <div>
                <strong>{submission.partnerCampaign.creatorOfferLabel ?? "Creator reward terms"}</strong>
                {submission.partnerCampaign.creatorOfferText && <p style={{ marginTop: 6 }}>{submission.partnerCampaign.creatorOfferText}</p>}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="admin-empty"><h2>No partner URLs submitted yet.</h2><p>Your partner campaign submission history will appear here.</p></div>
      )}
    </main>
  );
}
