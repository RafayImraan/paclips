import { prisma } from "@/lib/prisma";
import { reviewSocialVerification } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function AdminSocialPage() {
  const [pending, verified] = await Promise.all([
    prisma.socialVerificationRequest.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: 100, include: { user: { select: { name: true, email: true } } } }),
    prisma.socialAccount.findMany({ where: { verified: true }, orderBy: { createdAt: "desc" }, take: 100, include: { creatorProfile: { include: { user: { select: { name: true, email: true } } } } } }),
  ]);
  return <main className="admin-page section-shell">
    <header className="admin-heading"><span className="section-kicker">CREATOR IDENTITY</span><h1>Social profile<br /><span className="blue-text">verification.</span></h1><p>Open the public profile, confirm that the requested code is visible in its bio, then approve. Verification confirms control of a profile, not that every post follows a campaign brief.</p></header>
    <section className="admin-queue-section"><div className="admin-section-heading"><div><span className="section-kicker">WAITING FOR REVIEW</span><h2>Verification requests <b>{pending.length}</b></h2></div></div>{pending.length ? <div className="admin-card-list">{pending.map((request) => {
      const base = request.platform === "TIKTOK" ? "https://www.tiktok.com/@" : request.platform === "INSTAGRAM" ? "https://www.instagram.com/" : "https://www.youtube.com/@";
      return <article className="admin-review-card" key={request.id}><div><h3>{request.user.name ?? request.user.email ?? "Creator"} · {request.platform}</h3><p>@{request.handle} · code <code>{request.verificationCode}</code></p><a href={`${base}${encodeURIComponent(request.handle)}`} target="_blank" rel="noopener noreferrer">Open public profile ↗</a><small>Requested {request.createdAt.toLocaleString()}</small></div><form action={reviewSocialVerification} className="admin-payout-form"><input type="hidden" name="requestId" value={request.id} /><label><input type="checkbox" name="confirmedProfile" value="yes" /> I checked that this code appears on the linked public profile</label><label>Review note<input name="note" maxLength={300} /></label><div><button className="button button-small" name="decision" value="APPROVE">Verify profile</button><button className="button button-secondary button-small" name="decision" value="REJECT">Reject request</button></div></form></article>;
    })}</div> : <div className="admin-empty"><h3>No profile checks waiting.</h3><p>Creator verification requests will appear here.</p></div>}</section>
    <section className="admin-queue-section"><div className="admin-section-heading"><div><span className="section-kicker">VERIFIED PROFILES</span><h2>Creator accounts <b>{verified.length}</b></h2></div></div>{verified.length ? <div className="admin-card-list">{verified.map((account) => <article className="admin-review-card" key={account.id}><div><h3>{account.creatorProfile.user.name ?? account.creatorProfile.user.email ?? "Creator"} · {account.platform}</h3><p>@{account.handle}</p><a href={`${account.platform === "TIKTOK" ? "https://www.tiktok.com/@" : account.platform === "INSTAGRAM" ? "https://www.instagram.com/" : "https://www.youtube.com/@"}${encodeURIComponent(account.handle)}`} target="_blank" rel="noopener noreferrer">Open profile ↗</a></div></article>)}</div> : <div className="admin-empty"><p>No verified profiles yet.</p></div>}</section>
  </main>;
}
