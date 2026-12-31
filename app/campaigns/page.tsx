import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { CampaignCardData } from "@/components/campaigns/CampaignCard";
import { CampaignBoardHub } from "@/components/campaigns/CampaignBoardHub";
import { campaignHref, CampaignFilters, type CampaignFilterValues } from "@/components/campaigns/CampaignFilters";
import { showcaseCampaigns } from "@/content/showcase-campaigns";
import { getApprovedPartnerCampaigns } from "@/server/partner-campaigns/public-listing";
import { campaignPoolCents, isCampaignReadyForCreators } from "@/lib/campaign-economics";
import { prisma } from "@/lib/prisma";
import { absoluteUrl, breadcrumbJsonLd, safeJsonLd } from "@/lib/seo";
import type { Platform } from "@/generated/prisma/enums";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const params = await searchParams;
  const hasFilters = Object.entries(params).some(([key, val]) => {
    const v = Array.isArray(val) ? val[0] : val;
    return Boolean(v && !(key === "page" && v === "1") && !(key === "type" && v === "ALL"));
  });
  return {
    title: "Active Clipping & UGC Campaigns in Pakistan",
    description:
      "Browse PACLIPS-managed creator campaigns, rewards, and submission terms for Pakistan-based creators.",
    alternates: { canonical: "/campaigns" },
    ...(hasFilters ? { robots: { index: false, follow: true } } : {}),
  };
}

const PAGE_SIZE = 9;
const publicCampaignScope = {
  status: "ACTIVE" as const,
  fundingConfirmedAt: { not: null },
  termsReviewedAt: { not: null },
  accessType: { not: "PRIVATE" as const },
  brand: { slug: { not: { startsWith: "admin-qa-" } } },
  NOT: { brand: { slug: "paclips-house" } },
};
const textValue = z.string().trim().max(80).catch("");
const amountValue = z.string().trim().max(12).regex(/^\d{0,8}(?:\.\d{0,2})?$/).catch("");
const filterSchema = z.object({
  q: textValue,
  type: z.enum(["ALL", "CLIPPING", "UGC"]).catch("ALL"),
  category: z.string().trim().max(50).catch(""),
  platform: z.enum(["", "TIKTOK", "INSTAGRAM", "YOUTUBE"]).catch(""),
  payMin: amountValue,
  payMax: amountValue,
  budgetMin: amountValue,
  language: z.string().trim().max(40).catch(""),
  region: z.string().trim().max(50).catch(""),
  status: z.enum(["ACTIVE", "ENDING_SOON"]).catch("ACTIVE"),
  sort: z.enum(["newest", "highest-pay", "ending-soon"]).catch("newest"),
  paymentModel: z.enum(["", "CPM", "FLAT_PER_POST"]).catch(""),
  accessType: z.enum(["", "OPEN", "APPLICATION"]).catch(""),
  page: z.coerce.number().int().min(1).max(10000).catch(1),
});

type SearchParams = Record<string, string | string[] | undefined>;
function first(v: string | string[] | undefined) { return Array.isArray(v) ? v[0] ?? "" : v ?? ""; }
function pkrsToCents(v: string) { return v ? Math.round(Number(v) * 100) : undefined; }

function filterStaticList<T extends CampaignCardData & { languages?: string[]; regions?: string[] }>(
  list: readonly T[],
  parsed: z.infer<typeof filterSchema>,
) {
  const query = parsed.q.toLowerCase();
  const filtered = list.filter((c) => {
    if (parsed.type !== "ALL" && c.type !== parsed.type) return false;
    if (parsed.category && c.category !== parsed.category) return false;
    if (parsed.platform && !new Set<string>(c.platforms).has(parsed.platform)) return false;
    if (parsed.paymentModel && c.paymentModel !== parsed.paymentModel) return false;
    if (parsed.accessType && c.accessType !== parsed.accessType) return false;
    if (parsed.budgetMin && campaignPoolCents(c) < (pkrsToCents(parsed.budgetMin) ?? 0)) return false;
    if (parsed.language && c.languages && !c.languages.includes(parsed.language)) return false;
    if (parsed.region && c.regions && !c.regions.includes(parsed.region)) return false;
    return !query || `${c.title} ${c.brand.name} ${c.category}`.toLowerCase().includes(query);
  });
  if (parsed.sort === "highest-pay") return [...filtered].sort((a, b) => campaignPoolCents(b) - campaignPoolCents(a));
  if (parsed.sort === "ending-soon") return [...filtered].sort((a, b) => (a.endsAt?.getTime() ?? Infinity) - (b.endsAt?.getTime() ?? Infinity));
  return filtered;
}

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const parsed = filterSchema.parse(
    Object.fromEntries(Object.keys(filterSchema.shape).map((key) => [key, first(params[key])])),
  );
  const filters: CampaignFilterValues = {
    q: parsed.q, type: parsed.type, category: parsed.category, platform: parsed.platform,
    payMin: parsed.payMin, payMax: parsed.payMax, budgetMin: parsed.budgetMin,
    language: parsed.language, region: parsed.region, status: parsed.status,
    sort: parsed.sort, paymentModel: parsed.paymentModel, accessType: parsed.accessType,
  };
  const partnerCampaignRows = await getApprovedPartnerCampaigns();
  const partnerCampaigns = partnerCampaignRows.filter((campaign) => {
    const query = parsed.q.toLowerCase();
    if (parsed.type !== "ALL" && parsed.type !== "CLIPPING") return false;
    if (parsed.category || parsed.payMin || parsed.payMax || parsed.budgetMin || parsed.paymentModel || parsed.accessType || parsed.language || parsed.region || parsed.status === "ENDING_SOON") return false;
    if (parsed.platform && !campaign.platforms.some((platform) => platform.toUpperCase() === parsed.platform)) return false;
    return !query || `${campaign.localTitle} ${campaign.localBrief} ${campaign.creatorOfferLabel} ${campaign.platforms.join(" ")}`.toLowerCase().includes(query);
  });

  let campaigns: CampaignCardData[] = [];
  let total = 0;
  let categories: string[] = [];
  let languages: string[] = [];
  let regions: string[] = [];
  let databaseUnavailable = false;

  try {
    const now = new Date();
    const where = {
      ...publicCampaignScope,
      ...(parsed.type !== "ALL" ? { type: parsed.type } : {}),
      ...(parsed.paymentModel ? { paymentModel: parsed.paymentModel } : {}),
      ...(parsed.accessType ? { accessType: parsed.accessType } : {}),
      ...(parsed.q ? { OR: [{ title: { contains: parsed.q, mode: "insensitive" as const } }, { category: { contains: parsed.q, mode: "insensitive" as const } }, { brand: { name: { contains: parsed.q, mode: "insensitive" as const } } }] } : {}),
      ...(parsed.category ? { category: parsed.category } : {}),
      ...(parsed.platform ? { platforms: { has: parsed.platform as Platform } } : {}),
      ...(parsed.budgetMin ? { AND: [{ OR: [{ targetPrizePoolCents: { gte: pkrsToCents(parsed.budgetMin) } }, { targetPrizePoolCents: 0, budgetCents: { gte: pkrsToCents(parsed.budgetMin) } }] }] } : {}),
      ...(parsed.language ? { languages: { has: parsed.language } } : {}),
      ...(parsed.region ? { regions: { has: parsed.region } } : {}),
      ...(parsed.status === "ENDING_SOON" ? { endsAt: { gte: now, lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) } } : {}),
    };
    const orderBy = [{ createdAt: "desc" as const }];
    const [facetRows, matchingRows] = await Promise.all([
      prisma.campaign.findMany({ where: publicCampaignScope, select: { category: true, languages: true, regions: true } }),
      prisma.campaign.findMany({
        where,
        orderBy,
        take: 5000,
        include: { brand: { select: { name: true, verified: true } }, _count: { select: { members: true } } },
      }),
    ]);
    categories = [...new Set(facetRows.map((r) => r.category))].sort();
    languages = [...new Set(facetRows.flatMap((r) => r.languages))].sort();
    regions = [...new Set(facetRows.flatMap((r) => r.regions))].sort();
    const eligibleRows = matchingRows.filter(isCampaignReadyForCreators);
    if (parsed.sort === "highest-pay") {
      eligibleRows.sort((a, b) => campaignPoolCents(b) - campaignPoolCents(a) || b.createdAt.getTime() - a.createdAt.getTime());
    } else if (parsed.sort === "ending-soon") {
      eligibleRows.sort((a, b) => (a.endsAt?.getTime() ?? Infinity) - (b.endsAt?.getTime() ?? Infinity));
    }
    total = eligibleRows.length + partnerCampaigns.length;
    const partnerSlotsBeforePage = parsed.page > 1 ? partnerCampaigns.length : 0;
    const start = Math.max(0, (parsed.page - 1) * PAGE_SIZE - partnerSlotsBeforePage);
    const end = parsed.page === 1 ? Math.max(0, PAGE_SIZE - partnerCampaigns.length) : start + PAGE_SIZE;
    campaigns = eligibleRows.slice(start, end) as CampaignCardData[];
  } catch {
    if (process.env.NODE_ENV === "production") {
      databaseUnavailable = true;
      campaigns = [];
      total = partnerCampaigns.length;
      categories = [];
      languages = [];
      regions = [];
    } else {
      const rows = filterStaticList(showcaseCampaigns, parsed);
      total = rows.length + partnerCampaigns.length;
      categories = [...new Set(showcaseCampaigns.map((c) => c.category))].sort();
      languages = [...new Set(showcaseCampaigns.flatMap((c) => c.languages))].sort();
      regions = [...new Set(showcaseCampaigns.flatMap((c) => c.regions))].sort();
      const partnerSlotsBeforePage = parsed.page > 1 ? partnerCampaigns.length : 0;
      const start = Math.max(0, (parsed.page - 1) * PAGE_SIZE - partnerSlotsBeforePage);
      const end = parsed.page === 1 ? Math.max(0, PAGE_SIZE - partnerCampaigns.length) : start + PAGE_SIZE;
      campaigns = rows.slice(start, end);
    }
  }

  const hasActiveFilters = Boolean(
    parsed.q ||
      parsed.type !== "ALL" ||
      parsed.category ||
      parsed.platform ||
      parsed.payMin ||
      parsed.payMax ||
      parsed.budgetMin ||
      parsed.language ||
      parsed.region ||
      parsed.paymentModel ||
      parsed.accessType ||
      parsed.status !== "ACTIVE" ||
      parsed.sort !== "newest",
  );

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const visiblePartnerCampaigns = parsed.page === 1 ? partnerCampaigns.slice(0, PAGE_SIZE) : [];
  const boardJsonLd = [
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Campaigns", path: "/campaigns" },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Active PACLIPS Campaigns",
      url: absoluteUrl("/campaigns"),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: campaigns.length,
        itemListElement: campaigns.map((c, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: c.title,
          url: absoluteUrl(`/campaigns/${c.slug}`),
        })),
      },
    },
  ];

  const paginationNode = pageCount > 1 && !databaseUnavailable ? (
    <nav className="ed-hub-pagination" aria-label="Campaign pages">
      {parsed.page > 1 && (
        <Link className="ed-btn ed-btn-outline ed-btn-sm" href={campaignHref(filters, {}, parsed.page - 1)}>
          ← Previous
        </Link>
      )}
      <span className="mono" style={{ fontSize: 13 }}>{parsed.page} / {pageCount}</span>
      {parsed.page < pageCount && (
        <Link className="ed-btn ed-btn-outline ed-btn-sm" href={campaignHref(filters, {}, parsed.page + 1)}>
          Next →
        </Link>
      )}
    </nav>
  ) : null;

  const emptyNode = databaseUnavailable ? (
    <div style={{ padding: "56px 0" }} role="alert">
      <h2 style={{ fontSize: 28 }}>PACLIPS campaigns are temporarily unavailable.</h2>
      <p style={{ marginTop: 8, color: "var(--ink-2)" }}>We could not load the live PACLIPS campaign database. Manually reviewed PACLIPS campaigns appear below when available.</p>
    </div>
  ) : total === 0 && !hasActiveFilters ? (
    <div style={{ padding: "56px 0" }}>
      <h2 style={{ fontSize: 28 }}>No funded PACLIPS campaigns are published right now.</h2>
      <p style={{ marginTop: 8, color: "var(--ink-2)" }}>PACLIPS campaigns appear after funding, eligibility, and creator terms are reviewed.</p>
    </div>
  ) : (
    <div style={{ padding: "56px 0" }}>
      <h2 style={{ fontSize: 28 }}>No briefs match those filters.</h2>
      <p style={{ marginTop: 8, color: "var(--ink-2)" }}>Clear a filter or widen your search.</p>
      <div style={{ marginTop: 20 }}>
        <Link href="/campaigns" className="ed-btn ed-btn-ink">Reset filters <ArrowRight aria-hidden="true" /></Link>
      </div>
    </div>
  );

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(boardJsonLd) }} />
      <section className="ed-page-header">
        <div className="ed-wrap ed-page-header-grid">
          <div>
            <span className="ed-label">CAMPAIGN INDEX</span>
            <h1>
              Active <span className="serif-italic" style={{ color: "var(--cobalt)" }}>briefs.</span>
            </h1>
            <p>Browse creator briefs managed by PACLIPS, reviewed for Pakistan-based creator eligibility, with clear published terms.</p>
          </div>
          <div className="ed-aside-rule">
            <span className="ed-label">OPPORTUNITIES LIVE</span>
            <div className="mono" style={{ marginTop: 6, fontSize: 32, fontWeight: 700 }}>
              {total}
            </div>
            <div style={{ fontSize: 13, color: "var(--ink-muted)" }}>All campaigns use one join, clip submission, and PACLIPS review flow.</div>
          </div>
        </div>
      </section>

      <section className="ed-section" style={{ paddingTop: 24 }}>
        <div className="ed-wrap">
          <CampaignBoardHub
            campaigns={campaigns}
            partnerCampaigns={visiblePartnerCampaigns}
            totalPaclips={total}
            currentPage={parsed.page}
            pageCount={pageCount}
            searchQuery={parsed.q}
            hasActiveFilters={hasActiveFilters}
            filterSlot={databaseUnavailable ? null : <CampaignFilters values={filters} categories={categories} languages={languages} regions={regions} />}
            paginationSlot={paginationNode}
            emptySlot={emptyNode}
          />
        </div>
      </section>
    </main>
  );
}
