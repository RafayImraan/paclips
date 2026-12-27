import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authz";
import { NotificationInbox } from "@/components/NotificationInbox";
import { formatPkr } from "@/lib/money";

export const dynamic = "force-dynamic";
const money = (cents: number) => formatPkr(cents);

export default async function AdminHomePage() {
  const admin = await requireRole("ADMIN");
  const [users, brands, campaigns, submissions, requestedPayouts, funding, leads, paid, recentEvents, notifications] = await Promise.all([
    prisma.user.count(), prisma.brand.count({ where: { verified: false } }), prisma.campaign.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.submission.count({ where: { contentReviewStatus: { in: ["PENDING_REVIEW", "NEEDS_PUBLIC_ACCESS", "MANUAL_REVIEW_REQUIRED", "CHANGES_REQUESTED"] } } }), prisma.payout.count({ where: { status: { in: ["REQUESTED", "APPROVED"] } } }),
    prisma.fundingRequest.count({ where: { status: "REQUESTED" } }), prisma.lead.count({ where: { status: { in: ["NEW", "CONTACTED"] } } }),
    prisma.transaction.aggregate({ where: { type: "CREATOR_PAYOUT" }, _sum: { amountCents: true } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 6, include: { actor: { select: { name: true, email: true } } } }),
    prisma.notification.findMany({ where: { userId: admin.id }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, title: true, body: true, createdAt: true, readAt: true } }),
  ]);
  const unread = notifications.filter((notification) => !notification.readAt).length;
  const priority = [
    { label: "PRIORITY 01", title: "Review submissions", value: submissions, href: "/admin/submissions", note: "Human content reviews and manual rechecks waiting for action.", cta: "Open submission queue →" },
    { label: "PRIORITY 02", title: "Action payouts", value: requestedPayouts, href: "/admin/payouts", note: "Requests and approved transfers waiting on the team.", cta: "Open payout queue →" },
    { label: "PRIORITY 03", title: "Confirm funding", value: funding, href: "/admin/approvals", note: "Manual brand transfers that need verification.", cta: "Open funding queue →" },
  ];
  const cards = [
    { label: "Brands to review", value: brands, href: "/admin/approvals", note: "Unverified brand profiles" },
    { label: "Campaigns to review", value: campaigns, href: "/admin/approvals", note: "Waiting for a decision" },
    { label: "Open brand leads", value: leads, href: "/admin/leads", note: "New or contacted" },
  ];
  return <main className="admin-page section-shell">
    <NotificationInbox items={notifications} />
    <header className="admin-heading"><span className="section-kicker">PACLIPS COMMAND</span><h1>Start with<br /><span className="blue-text">what needs action.</span></h1><p>Review queues, money operations and alerts are surfaced first. {unread ? `${unread} unread ${unread === 1 ? "alert" : "alerts"} waiting.` : "No unread alerts right now."}</p></header>
    <section className="admin-command-grid" aria-label="Priority operations">{priority.map((card) => <Link className="admin-command-card" key={card.title} href={card.href}><span>{card.label}</span><strong>{card.value}</strong><h2>{card.title}</h2><p>{card.note}</p><b>{card.cta}</b></Link>)}</section>
    <section className="admin-metric-grid" aria-label="Other review queues">{cards.map((card) => <Link className="admin-metric-card" key={card.label} href={card.href}><span>{card.label}</span><strong>{card.value}</strong><small>{card.note}</small></Link>)}</section>
    <section className="admin-panel"><div className="admin-section-heading"><div><span className="section-kicker">FULL CONTROL</span><h2>Every admin workspace.</h2></div></div><div className="admin-quick-grid"><Link href="/admin/approvals">Approvals</Link><Link href="/admin/submissions">Submissions</Link><Link href="/admin/payouts">Payouts</Link><Link href="/admin/users">Users</Link><Link href="/admin/campaigns">Campaigns</Link><Link href="/admin/views">Views</Link><Link href="/admin/social">Social</Link><Link href="/admin/leads">Leads</Link><Link href="/admin/analytics">Analytics</Link><Link href="/admin/audit">Audit</Link><Link href="/admin/agents">Agents</Link><Link href="/admin/settings">Settings</Link></div></section>
    <section className="admin-overview-row"><article className="admin-panel"><span className="section-kicker">PLATFORM SNAPSHOT</span><h2>{users.toLocaleString()} accounts.</h2><p>Manage creator and brand access, campaign quality, and account status from one workspace.</p><Link className="text-link" href="/admin/users">Browse users →</Link></article><article className="admin-panel"><span className="section-kicker">MANUAL PAYOUTS RECORDED</span><h2>{money(paid._sum.amountCents ?? 0)}</h2><p>Recorded payout transactions appear after an administrator confirms a transfer.</p><Link className="text-link" href="/admin/payouts">Open payout queue →</Link></article></section>
    <section className="admin-panel admin-events"><div className="admin-section-heading"><div><span className="section-kicker">RECENT ACTIONS</span><h2>Audit trail.</h2></div><Link className="text-link" href="/admin/audit">Full log →</Link></div>{recentEvents.length ? recentEvents.map((event) => <article key={event.id}><div><strong>{event.action.replaceAll("_", " ").toLowerCase()}</strong><small>{event.actor?.name ?? event.actor?.email ?? "System"} · {event.entityType}{event.entityId ? ` · ${event.entityId}` : ""}</small></div><time>{event.createdAt.toLocaleString()}</time></article>) : <p className="admin-muted">Admin activity will appear here.</p>}</section>
  </main>;
}
