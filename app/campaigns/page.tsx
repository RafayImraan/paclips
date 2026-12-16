import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CampaignCard, type CampaignCardData } from "@/components/campaigns/CampaignCard";
import { campaignHref, CampaignFilters, type CampaignFilterValues } from "@/components/campaigns/CampaignFilters";
import { localCampaignReferencePreview } from "@/content/local-campaign-reference-preview";
import { showcaseCampaigns } from "@/content/showcase-campaigns";
import { creatorToolPartners, externalOpportunities } from "@/content/partner-opportunities";
import { campaignPoolCents } from "@/lib/campaign-economics";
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
      "Browse open paid short-form clipping and UGC brand briefs on PACLIPS. 0% creator fee, PKR 20K–80K prize pools, and 28–48h human QA across Instagram, TikTok, and YouTube.",
    alternates: { canonical: "/campaigns" },
    ...(hasFilters ? { robots: { index: false, follow: true } } : {}),
  };
}

const PAGE_SIZE = 9;
const publicCampaignScope = {
  status: "ACTIVE" as const,
  accessType: { not: "PRIVATE" as const },
  brand: { slug: { not: { startsWith: "admin-qa-" } } },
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
  const isLocalReferencePreview = process.env.NODE_ENV === "development" && first(params.preview) === "content-rewards";

  const filters: CampaignFilterValues = {
    q: parsed.q, type: parsed.type, category: parsed.category, platform: parsed.platform,
    payMin: parsed.payMin, payMax: parsed.payMax, budgetMin: parsed.budgetMin,
    language: parsed.language, region: parsed.region, status: parsed.status,
    sort: parsed.sort, paymentModel: parsed.paymentModel, accessType: parsed.accessType,
  };

  let campaigns: CampaignCardData[] = [];
  let total = 0;
  let categories: string[] = [];
  let languages: string[] = [];
  let regions: string[] = [];

  if (isLocalReferencePreview) {
    const rows = filterStaticList(localCampaignReferencePreview, parsed);
    total = rows.length;
    categories = [...new Set(localCampaignReferencePreview.map((c) => c.category))].sort();
    campaigns = rows.slice((parsed.page - 1) * PAGE_SIZE, parsed.page * PAGE_SIZE);
  } else {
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
      const orderBy = parsed.sort === "ending-soon" ? [{ endsAt: { sort: "asc" as const, nulls: "last" as const } }, { createdAt: "desc" as const }] : [{ createdAt: "desc" as const }];
      const [facetRows, matchedCount] = await Promise.all([
        prisma.campaign.findMany({ where: publicCampaignScope, select: { category: true, languages: true, regions: true } }),
        prisma.campaign.count({ where }),
      ]);
      categories = [...new Set(facetRows.map((r) => r.category))].sort();
      languages = [...new Set(facetRows.flatMap((r) => r.languages))].sort();
      regions = [...new Set(facetRows.flatMap((r) => r.regions))].sort();
      total = matchedCount;
      campaigns = (await prisma.campaign.findMany({
        where, orderBy, skip: (parsed.page - 1) * PAGE_SIZE, take: PAGE_SIZE,
        include: { brand: { select: { name: true, verified: true } }, _count: { select: { members: true } } },
      })) as CampaignCardData[];
    } catch {
      const rows = filterStaticList(showcaseCampaigns, parsed);
      total = rows.length;
      categories = [...new Set(showcaseCampaigns.map((c) => c.category))].sort();
      languages = [...new Set(showcaseCampaigns.flatMap((c) => c.languages))].sort();
      regions = [...new Set(showcaseCampaigns.flatMap((c) => c.regions))].sort();
      campaigns = rows.slice((parsed.page - 1) * PAGE_SIZE, parsed.page * PAGE_SIZE);
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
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
            <p>Funded PKR pools, clear Do/Don&apos;t rules, and open submission windows across Instagram, TikTok, and YouTube.</p>
          </div>
          <div className="ed-aside-rule">
            <span className="ed-label">OPEN NOW</span>
            <div className="mono" style={{ marginTop: 6, fontSize: 32, fontWeight: 700 }}>{total}</div>
            <div style={{ fontSize: 13, color: "var(--ink-muted)" }}>Verified campaigns · 20,000+ view pools</div>
          </div>
        </div>
      </section>

      <section className="ed-section" style={{ paddingTop: 0 }}>
        <div className="ed-wrap">
          <CampaignFilters values={filters} categories={categories} languages={languages} regions={regions} preview={isLocalReferencePreview} />

          {campaigns.length > 0 ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 20, fontSize: 13, color: "var(--ink-muted)" }}>
                <span>
                  Showing <strong className="mono" style={{ color: "var(--ink)" }}>{total}</strong> {total === 1 ? "brief" : "briefs"}
                  {parsed.q ? ` for “${parsed.q}”` : ""}
                </span>
                <span className="mono">Page {parsed.page} / {pageCount}</span>
              </div>

              <div className="ed-campaign-grid">
                {campaigns.map((campaign) => (
                  <CampaignCard key={campaign.id} campaign={campaign} />
                ))}
              </div>

              {pageCount > 1 && (
                <nav style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 16, marginTop: 40 }} aria-label="Campaign pages">
                  {parsed.page > 1 && <Link className="ed-btn ed-btn-outline ed-btn-sm" href={campaignHref(filters, {}, parsed.page - 1, isLocalReferencePreview)}>← Previous</Link>}
                  <span className="mono" style={{ fontSize: 13 }}>{parsed.page} / {pageCount}</span>
                  {parsed.page < pageCount && <Link className="ed-btn ed-btn-outline ed-btn-sm" href={campaignHref(filters, {}, parsed.page + 1, isLocalReferencePreview)}>Next →</Link>}
                </nav>
              )}
            </>
          ) : (
            <div style={{ padding: "56px 0" }}>
              <h2 style={{ fontSize: 28 }}>No briefs match those filters.</h2>
              <p style={{ marginTop: 8, color: "var(--ink-2)" }}>Clear a filter or widen your search.</p>
              <div style={{ marginTop: 20 }}>
                <Link href="/campaigns" className="ed-btn ed-btn-ink">Reset filters <ArrowRight aria-hidden="true" /></Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* TRANSPARENT EXTERNAL PARTNER OPPORTUNITIES (Daily Clipper Traffic Magnet) */}
      <section className="ed-section ed-section-bordered" id="global-opportunities">
        <div className="ed-wrap">
          <div className="ed-section-bar">
            <div>
              <span className="ed-label">EXTERNAL PARTNER BOARD · USD POOLS</span>
              <h2>
                Global clipping drops <span className="serif-italic" style={{ color: "var(--cobalt)" }}>outside PACLIPS.</span>
              </h2>
            </div>
            <p style={{ maxWidth: "42ch", fontSize: 13.5, color: "var(--ink-muted)" }}>
              Curated third-party clipping boards for daily opportunities. External listings open on the partner platform—rules, QA, and payouts are managed directly by each partner, not PACLIPS.
            </p>
          </div>

          <div className="ed-partner-grid">
            {externalOpportunities.map((item) => (
              <article className="ed-partner-card" key={item.id}>
                <div className="ed-partner-top">
                  <span className="ed-partner-tag">EXTERNAL · {item.type}</span>
                  <span className="mono" style={{ fontSize: 11, color: "var(--ink-muted)" }}>{item.checkedDate}</span>
                </div>
                <span className="ed-partner-source">{item.platformName}</span>
                <h3>{item.title}</h3>
                <p className="ed-partner-note">{item.audienceNote}</p>
                <div className="ed-partner-ledger">
                  <div>
                    <small>Listed rate</small>
                    <strong className="mono">{item.rateLabel}</strong>
                  </div>
                  <div>
                    <small>Pool / Cap</small>
                    <strong className="mono">{item.budgetLabel}</strong>
                  </div>
                </div>
                <div className="ed-partner-foot">
                  <span className="mono">{item.platforms.join(" · ")}</span>
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="ed-text-link"
                  >
                    Visit partner ↗
                  </a>
                </div>
              </article>
            ))}
          </div>

          {/* Monetizable Editor Toolkit */}
          <div className="ed-tools-strip">
            <div>
              <span className="ed-label">CREATOR EDITING STACK</span>
              <h3 style={{ marginTop: 6, fontSize: 22, fontWeight: 900 }}>Tools Pakistani clippers ship faster with.</h3>
            </div>
            <div className="ed-tools-row">
              {creatorToolPartners.map((tool) => (
                <a
                  key={tool.id}
                  href={tool.partnerUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="ed-tool-tile"
                >
                  <span className="mono">{tool.category}</span>
                  <strong>{tool.name} ↗</strong>
                  <p>{tool.summary}</p>
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
