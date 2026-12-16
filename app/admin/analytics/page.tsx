import { formatPkr } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const money = (cents: number) => formatPkr(cents);

export default async function AdminAnalyticsPage() {
  const [users, campaigns, submissions, memberships, earned, funding, payout, snapshots, leads] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.campaign.groupBy({ by: ["status"], _count: { _all: true }, _sum: { budgetCents: true, spentCents: true } }),
    prisma.submission.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.campaignMember.count(), prisma.earning.aggregate({ _sum: { amountCents: true } }),
    prisma.transaction.aggregate({ where: { type: "BRAND_FUNDING" }, _sum: { amountCents: true } }),
    prisma.transaction.aggregate({ where: { type: "CREATOR_PAYOUT" }, _sum: { amountCents: true } }),
    prisma.viewSnapshot.aggregate({ _sum: { views: true }, _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return <main className="admin-page section-shell"><header className="admin-heading"><span className="section-kicker">PLATFORM ANALYTICS</span><h1>Momentum,<br /><span className="blue-text">measured.</span></h1><p>Operational totals from recorded marketplace activity. Views may be manually verified until official provider integrations are configured.</p></header>
    <section className="admin-metric-grid"><article className="admin-metric-card"><span>Snapshot views</span><strong>{(snapshots._sum.views ?? 0).toLocaleString()}</strong><small>{snapshots._count._all.toLocaleString()} snapshots recorded</small></article><article className="admin-metric-card"><span>Creator earnings</span><strong>{money(earned._sum.amountCents ?? 0)}</strong><small>Calculated earnings on record</small></article><article className="admin-metric-card"><span>Brand funding received</span><strong>{money(funding._sum.amountCents ?? 0)}</strong><small>Confirmed transactions</small></article><article className="admin-metric-card"><span>Creator payouts recorded</span><strong>{money(payout._sum.amountCents ?? 0)}</strong><small>Manual payout transactions</small></article></section>
    <div className="admin-overview-row"><section className="admin-panel"><span className="section-kicker">USER ACCOUNTS</span><h2>By role.</h2>{users.map((row) => <div className="admin-breakdown-row" key={row.role}><span>{row.role.toLowerCase()}</span><strong>{row._count._all}</strong></div>)}</section><section className="admin-panel"><span className="section-kicker">CAMPAIGNS</span><h2>By state.</h2>{campaigns.map((row) => <div className="admin-breakdown-row" key={row.status}><span>{row.status.toLowerCase().replaceAll("_", " ")}</span><strong>{row._count._all}</strong><small>{money(row._sum.spentCents ?? 0)} distributed · {money(row._sum.budgetCents ?? 0)} funding on record</small></div>)}</section></div>
    <div className="admin-overview-row"><section className="admin-panel"><span className="section-kicker">CLIPS</span><h2>Submission states.</h2>{submissions.map((row) => <div className="admin-breakdown-row" key={row.status}><span>{row.status.toLowerCase()}</span><strong>{row._count._all}</strong></div>)}<p>{memberships.toLocaleString()} campaign memberships</p></section><section className="admin-panel"><span className="section-kicker">LEAD PIPELINE</span><h2>Inquiry states.</h2>{leads.map((row) => <div className="admin-breakdown-row" key={row.status}><span>{row.status.toLowerCase()}</span><strong>{row._count._all}</strong></div>)}</section></div>
  </main>;
}
