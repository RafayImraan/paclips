import { siteConfig } from "@/content/site.config";
import { formatPkr } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const categories = await prisma.campaign.findMany({ distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } });
  return <main className="admin-page section-shell"><header className="admin-heading"><span className="section-kicker">PLATFORM CONFIGURATION</span><h1>Operating<br /><span className="blue-text">defaults.</span></h1><p>These settings currently come from the deployment configuration. Changes require a code and release update; this page does not write configuration.</p></header>
    <div className="admin-settings-grid"><article><span>Platform fee</span><strong>{siteConfig.platformFeePercent}%</strong><small>Set in content/site.config.ts</small></article><article><span>Minimum payout</span><strong>{formatPkr(siteConfig.minimumPayoutPkr * 100)}</strong><small>Set in content/site.config.ts</small></article><article><span>Maximum payout</span><strong>{formatPkr(siteConfig.maximumPayoutPkr * 100)}</strong><small>Set in content/site.config.ts</small></article><article><span>Entry threshold</span><strong>{siteConfig.eligibleViewsThreshold.toLocaleString("en-US")} eligible views</strong><small>Campaigns can override this in their brief</small></article><article><span>Brand funding</span><strong>Manual transfer</strong><small>Stripe funding is disabled by default</small></article><article><span>Creator payouts</span><strong>Manual transfer</strong><small>Paid transfers require an admin reference</small></article></div>
    <section className="admin-panel admin-categories"><span className="section-kicker">CAMPAIGN CATEGORIES</span><h2>Categories in use.</h2>{categories.length ? <div>{categories.map(({ category }) => <span key={category}>{category}</span>)}</div> : <p>No campaign categories are configured yet.</p>}</section>
  </main>;
}
