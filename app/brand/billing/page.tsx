import Link from "next/link";
import { requireRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { FundingRequestForm } from "@/components/brand/FundingRequestForm";
import { formatPkr } from "@/lib/money";
import { getFundingProvider } from "@/server/payments/provider";

export const dynamic = "force-dynamic";

export default async function BrandBillingPage() {
  const user = await requireRole("BRAND");
  const brands = await prisma.brand.findMany({ where: { ownerId: user.id }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  if (!brands.length) return <main className="brand-dashboard section-shell"><section className="brand-workspace-empty"><h1>Brand billing isn’t ready yet.</h1><p>Ask the PACLIPS team to connect your approved brand profile.</p><Link href="/brand" className="text-link">Back to workspace →</Link></section></main>;
  const brandIds = brands.map((brand) => brand.id);
  const [campaigns, requests, transactions] = await Promise.all([
    prisma.campaign.findMany({ where: { brandId: { in: brandIds } }, orderBy: { createdAt: "desc" }, select: { id: true, title: true, brandId: true, brand: { select: { name: true } } } }),
    prisma.fundingRequest.findMany({ where: { brandId: { in: brandIds } }, orderBy: { requestedAt: "desc" }, include: { brand: { select: { name: true } }, campaign: { select: { title: true } }, transaction: true } }),
    prisma.transaction.findMany({ where: { brandId: { in: brandIds }, type: "BRAND_FUNDING" }, orderBy: { createdAt: "desc" }, include: { brand: { select: { name: true } }, fundingRequest: { select: { campaign: { select: { title: true } } } } } }),
  ]);
  const provider = getFundingProvider();
  return <main className="brand-billing-page section-shell">
    <div className="brand-billing-heading"><Link href="/brand" className="detail-breadcrumb">← Brand workspace</Link><span className="section-kicker">BILLING & FUNDING</span><h1>Keep your campaign<br /><span className="blue-text">budget clear.</span></h1><p>Funding is manual at launch. A request is not a payment and won’t change your campaign prize pool funding until PACLIPS confirms the bank transfer.</p></div>
    <div className="brand-billing-grid">
      <section className="brand-billing-card"><span className="section-kicker">REQUEST FUNDING</span><h2>{provider.label}</h2><p>{provider.instructions()}</p>{provider.enabled ? <FundingRequestForm brands={brands} campaigns={campaigns.map((campaign) => ({ id: campaign.id, brandId: campaign.brandId, brandName: campaign.brand.name, title: campaign.title }))} /> : <div className="brand-payment-disabled" role="status">Online card payments are disabled. Contact PACLIPS to use manual bank transfer.</div>}</section>
      <section className="brand-billing-card brand-billing-steps"><span className="section-kicker">HOW CONFIRMATION WORKS</span><h2>One clear funding trail.</h2><ol><li><b>Request</b><span>Tell PACLIPS the brand, optional campaign, and intended amount.</span></li><li><b>Transfer</b><span>The team shares verified bank details and confirms your payment reference.</span></li><li><b>Record</b><span>Once received, funding appears as an immutable transaction and campaign prize pool funding updates through team review.</span></li></ol><small>PACLIPS has not provided payment account details in this environment. Don’t transfer funds until you receive verified instructions.</small></section>
    </div>
    <section className="brand-billing-history"><div className="brand-work-heading"><div><span className="section-kicker">REQUEST HISTORY</span><h2>Funding requests.</h2></div></div>{requests.length ? <div className="brand-billing-table"><div className="brand-billing-row brand-billing-header"><span>Requested</span><span>Brand / campaign</span><span>Amount</span><span>Status</span><span>Reference</span></div>{requests.map((request) => <div className="brand-billing-row" key={request.id}><span>{request.requestedAt.toLocaleDateString()}</span><span>{request.brand.name}{request.campaign ? ` · ${request.campaign.title}` : " · General"}</span><strong>{formatPkr(request.amountCents)}</strong><span className={`brand-campaign-status request-${request.status.toLowerCase()}`}>{request.status.toLowerCase()}</span><span>{request.reference || "—"}</span></div>)}</div> : <div className="creator-empty"><h3>No funding requests yet.</h3><p>After you submit a request, its manual verification status will appear here.</p></div>}</section>
    <section className="brand-billing-history"><div className="brand-work-heading"><div><span className="section-kicker">CONFIRMED PAYMENTS</span><h2>Transaction history.</h2></div></div>{transactions.length ? <div className="brand-billing-table"><div className="brand-billing-row brand-billing-header"><span>Date</span><span>Brand / campaign</span><span>Amount</span><span>Provider</span><span>Reference</span></div>{transactions.map((transaction) => <div className="brand-billing-row" key={transaction.id}><span>{transaction.createdAt.toLocaleDateString()}</span><span>{transaction.brand?.name ?? "Brand"}{transaction.fundingRequest?.campaign ? ` · ${transaction.fundingRequest.campaign.title}` : ""}</span><strong>{formatPkr(transaction.amountCents)}</strong><span>{transaction.provider === "MANUAL_BANK_TRANSFER" ? "Bank transfer" : "Stripe"}</span><span>{transaction.reference || "—"}</span></div>)}</div> : <div className="creator-empty"><h3>No confirmed payments yet.</h3><p>Only funds verified by the PACLIPS team will appear in transaction history.</p></div>}</section>
  </main>;
}
