"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Check, LayoutGrid, List, Search, SlidersHorizontal } from "lucide-react";
import { CampaignCard, type CampaignCardData } from "@/components/campaigns/CampaignCard";
import {
  buildPartnerUrl,
  PARTNER_REFERRALS,
  type ExternalOpportunity,
} from "@/content/partner-opportunities";
import { campaignPoolCents } from "@/lib/campaign-economics";
import { formatPkr } from "@/lib/money";

type BoardTab = "paclips" | "global";
type ViewMode = "grid" | "list";

function shortPlatform(platform: string) {
  if (platform === "INSTAGRAM") return "IG";
  if (platform === "YOUTUBE") return "YT";
  return "TT";
}

function resolveExternalImage(item: ExternalOpportunity): string {
  const text = `${item.title} ${item.brand} ${item.audienceNote} ${item.type}`.toLowerCase();
  if (item.type === "MUSIC" || /music|sound|remix|tour|song|holiday/.test(text)) {
    return "/images/campaigns/niche-music-stage.jpg";
  }
  if (/f1|mma|fighting|pfl|sports|football|aston martin/.test(text)) {
    return "/images/campaigns/niche-sports-f1.jpg";
  }
  if (/game|gaming|roblox|fortnite|gta|dune|sega|marathon|sandbox|cs2|fighting|bastards/.test(text)) {
    return "/images/campaigns/niche-gaming.jpg";
  }
  if (/podcast|gurudev|serhant|bilf|founders|interview|table/.test(text)) {
    return "/images/campaigns/campus-drivers.jpg";
  }
  if (/ai|agent|tech|samsung|galaxy|openclips|plug|code|software/.test(text)) {
    return "/images/campaigns/niche-ai-tech.jpg";
  }
  if (/beauty|ulta|skin|millie|birthday|eyewear|gentle monster|fashion/.test(text)) {
    return "/images/campaigns/noor-botanicals.jpg";
  }
  if (/trad|finance|stock|crypto|rwa|tjr|sgnl|cove|toto/.test(text)) {
    return "/images/campaigns/finpay-wallet.jpg";
  }
  if (/stunt|challenge|run|mrbeast|vyro/.test(text)) {
    return "/images/campaigns/velocity-run.jpg";
  }
  if (/retail|mr\. pa|vinyl|mini brand/.test(text)) {
    return "/images/campaigns/pulse-audio.jpg";
  }
  return "/images/campaigns/karachi-roast.jpg";
}

export function CampaignBoardHub({
  campaigns,
  totalPaclips,
  currentPage,
  pageCount,
  searchQuery,
  hasActiveFilters = false,
  filterSlot,
  paginationSlot,
  emptySlot,
  externalDrops,
}: {
  campaigns: CampaignCardData[];
  totalPaclips: number;
  currentPage: number;
  pageCount: number;
  searchQuery: string;
  hasActiveFilters?: boolean;
  filterSlot: ReactNode;
  paginationSlot: ReactNode;
  emptySlot: ReactNode;
  externalDrops: readonly ExternalOpportunity[];
}) {
  const [tab, setTab] = useState<BoardTab>("paclips");
  const [view, setView] = useState<ViewMode>("grid");

  const [extQuery, setExtQuery] = useState("");
  const [extPlatform, setExtPlatform] = useState<"ALL" | "TT" | "IG" | "YT">("ALL");
  const [extPage, setExtPage] = useState(1);

  const filteredExternal = useMemo(() => {
    const q = extQuery.trim().toLowerCase();
    return externalDrops.filter((item) => {
      if (extPlatform !== "ALL" && !item.platforms.includes(extPlatform)) return false;
      if (!q) return true;
      return `${item.title} ${item.brand} ${item.platformName} ${item.audienceNote} ${item.type}`
        .toLowerCase()
        .includes(q);
    });
  }, [extPlatform, extQuery, externalDrops]);

  const extPageSize = view === "list" ? 10 : 6;
  const extPageCount = Math.max(1, Math.ceil(filteredExternal.length / extPageSize));
  const safeExtPage = Math.min(extPage, extPageCount);
  const visibleExternal = filteredExternal.slice(
    (safeExtPage - 1) * extPageSize,
    safeExtPage * extPageSize,
  );

  return (
    <div>
      {/* Top 2-Tab Board Switcher + Cards/Compact View Toggle */}
      <div className="ed-hub-bar">
        <div className="ed-hub-tabs" role="tablist" aria-label="Campaign boards">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "paclips"}
            className={`ed-hub-tab${tab === "paclips" ? " is-active" : ""}`}
            onClick={() => setTab("paclips")}
          >
            <span>PACLIPS Campaigns</span>
            <em className="mono">{totalPaclips}</em>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "global"}
            className={`ed-hub-tab${tab === "global" ? " is-active" : ""}`}
            onClick={() => setTab("global")}
          >
            <span>Global Drops (USD)</span>
            <em className="mono">{externalDrops.length}</em>
          </button>
        </div>

        <div className="ed-view-toggle" role="group" aria-label="Switch layout density">
          <button
            type="button"
            className={view === "grid" ? "is-active" : ""}
            onClick={() => setView("grid")}
            aria-pressed={view === "grid"}
            title="Visual card grid"
          >
            <LayoutGrid size={14} aria-hidden="true" />
            <span>Cards</span>
          </button>
          <button
            type="button"
            className={view === "list" ? "is-active" : ""}
            onClick={() => setView("list")}
            aria-pressed={view === "list"}
            title="Compact high-density list"
          >
            <List size={14} aria-hidden="true" />
            <span>Compact</span>
          </button>
        </div>
      </div>

      {/* TAB 1: PACLIPS CAMPAIGNS */}
      {tab === "paclips" && (
        <div>
          {totalPaclips >= 7 || hasActiveFilters ? (
            filterSlot
          ) : (
            <details className="ed-filter-collapse">
              <summary>
                <SlidersHorizontal size={13} aria-hidden="true" />
                <span>Filter &amp; search briefs</span>
              </summary>
              <div style={{ marginTop: 14 }}>{filterSlot}</div>
            </details>
          )}

          {campaigns.length > 0 ? (
            <>
              <div className="ed-hub-meta">
                <span>
                  Showing <strong className="mono" style={{ color: "var(--ink)" }}>{totalPaclips}</strong>{" "}
                  active {totalPaclips === 1 ? "brief" : "briefs"}
                  {searchQuery ? ` for “${searchQuery}”` : ""} · fee shown on each brief
                </span>
                {pageCount > 1 && (
                  <span className="mono">
                    Page {currentPage} / {pageCount}
                  </span>
                )}
              </div>

              {view === "grid" ? (
                <div className="ed-campaign-grid">
                  {campaigns.map((campaign) => (
                    <CampaignCard key={campaign.id} campaign={campaign} />
                  ))}
                </div>
              ) : (
                <div className="ed-compact-list" role="table" aria-label="Compact PACLIPS campaign list">
                  <div className="ed-compact-head" role="row">
                    <span>Brief &amp; Brand</span>
                    <span>Type</span>
                    <span>Prize Pool</span>
                    <span>Qualifies</span>
                    <span>Platforms</span>
                    <span>Action</span>
                  </div>
                  {campaigns.map((c) => {
                    const poolCents = campaignPoolCents(c);
                    const threshold = c.entryViewsThreshold || 20_000;
                    const href = c.referenceUrl ?? `/campaigns/${c.slug}`;
                    return (
                      <div className="ed-compact-row" role="row" key={c.id}>
                        <div className="ed-compact-main">
                          <Link href={href} className="ed-compact-title">
                            {c.title}
                          </Link>
                          <span className="ed-compact-sub">
                            {c.brand.name}
                            {c.brand.verified && (
                              <span className="ed-verified-dot" aria-label="Verified brand">
                                <Check size={8} strokeWidth={3} />
                              </span>
                            )}
                            <span>· {c.category}</span>
                          </span>
                        </div>
                        <span className="ed-partner-tag">{c.type}</span>
                        <strong className="mono">{formatPkr(poolCents)}</strong>
                        <span className="mono" style={{ fontSize: 12.5, color: "var(--ink-2)" }}>
                          {threshold.toLocaleString()}+
                        </span>
                        <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                          {c.platforms.map(shortPlatform).join(" · ")}
                        </span>
                        <Link href={href} className="ed-text-link">
                          Open <ArrowUpRight size={13} aria-hidden="true" />
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}

              {paginationSlot}
            </>
          ) : (
            emptySlot
          )}
        </div>
      )}

      {/* TAB 2: GLOBAL PARTNER DROPS (Paginated + Searchable + Zero Scroll Bloat) */}
      {tab === "global" && (
        <div>
          <div className="ed-ext-controls">
            <label className="ed-search">
              <span className="sr-only">Search global clipping drops</span>
              <Search aria-hidden="true" />
              <input
                type="search"
                value={extQuery}
                onChange={(e) => {
                  setExtQuery(e.target.value);
                  setExtPage(1);
                }}
                placeholder="Search global drops, brands, or platforms…"
              />
            </label>

            <div className="ed-ext-pills" role="group" aria-label="Filter global drops by platform">
              {(["ALL", "TT", "IG", "YT"] as const).map((plat) => (
                <button
                  key={plat}
                  type="button"
                  className={`ed-quick-chip${extPlatform === plat ? " is-active" : ""}`}
                  onClick={() => {
                    setExtPlatform(plat);
                    setExtPage(1);
                  }}
                >
                  {plat === "ALL" ? "All" : plat === "TT" ? "TikTok" : plat === "IG" ? "Instagram" : "YouTube"}
                </button>
              ))}
            </div>
          </div>

          <p className="ed-ext-disclaimer">
            External partner listings open on third-party clipping boards—rules, QA, and USD payouts are managed directly by each partner platform, not PACLIPS.
            {PARTNER_REFERRALS.payoneerUrl ? (
              <>
                {" "}
                <strong>Need a USD payout account in Pakistan?</strong>{" "}
                <a
                  href={PARTNER_REFERRALS.payoneerUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="ed-text-link"
                >
                  Open Payoneer ($25 referral bonus) ↗
                </a>
              </>
            ) : null}
          </p>

          <div className="ed-hub-meta">
            <span>
              Showing <strong className="mono" style={{ color: "var(--ink)" }}>{filteredExternal.length}</strong>{" "}
              global {filteredExternal.length === 1 ? "drop" : "drops"}
            </span>
            <span className="mono">
              Page {safeExtPage} / {extPageCount}
            </span>
          </div>

          {visibleExternal.length > 0 ? (
            view === "grid" ? (
              <div className="ed-partner-grid">
                {visibleExternal.map((item) => {
                  const href = buildPartnerUrl(item.externalUrl);
                  return (
                  <article className="ed-partner-card has-photo" key={item.id}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="ed-partner-photo"
                      aria-label={`Open ${item.title} on ${item.platformName}`}
                    >
                      <Image src={resolveExternalImage(item)} alt={`${item.title} visual`} width={800} height={600} sizes="(max-width: 720px) 100vw, 50vw" unoptimized loading="lazy" />
                      <span className={`ed-photo-stamp${item.type === "CLIPPING" ? " is-clipping" : ""}`}>
                        EXTERNAL · {item.type}
                      </span>
                      <span className="ed-photo-ribbon" aria-hidden="true">
                        <span>{item.rateLabel}</span>
                        <span>VISIT PARTNER ↗</span>
                      </span>
                    </a>
                    <div className="ed-partner-body">
                      <div className="ed-partner-top">
                        <span className="ed-partner-source">{item.platformName}</span>
                        <span className="mono" style={{ fontSize: 11, color: "var(--ink-muted)" }}>
                          {item.checkedDate}
                        </span>
                      </div>
                      <h3>
                        <a href={href} target="_blank" rel="noopener noreferrer nofollow">
                          {item.title}
                        </a>
                      </h3>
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
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="ed-text-link"
                        >
                          Visit partner ↗
                        </a>
                      </div>
                    </div>
                  </article>
                  );
                })}
              </div>
            ) : (
              <div className="ed-compact-list" role="table" aria-label="Compact global drops list">
                <div className="ed-compact-head" role="row">
                  <span>Drop &amp; Source</span>
                  <span>Type</span>
                  <span>Listed Rate</span>
                  <span>Pool / Cap</span>
                  <span>Platforms</span>
                  <span>Partner</span>
                </div>
                {visibleExternal.map((item) => {
                  const href = buildPartnerUrl(item.externalUrl);
                  return (
                  <div className="ed-compact-row" role="row" key={item.id}>
                    <div className="ed-compact-main">
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="ed-compact-title"
                      >
                        {item.title}
                      </a>
                      <span className="ed-compact-sub">
                        {item.platformName} · {item.audienceNote}
                      </span>
                    </div>
                    <span className="ed-partner-tag">{item.type}</span>
                    <strong className="mono">{item.rateLabel}</strong>
                    <span className="mono" style={{ fontSize: 12.5, color: "var(--ink-2)" }}>
                      {item.budgetLabel}
                    </span>
                    <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                      {item.platforms.join(" · ")}
                    </span>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="ed-text-link"
                    >
                      Visit ↗
                    </a>
                  </div>
                  );
                })}
              </div>
            )
          ) : (
            <div style={{ padding: "48px 0" }}>
              <h3 style={{ fontSize: 22 }}>No global drops match that search.</h3>
              <button
                type="button"
                className="ed-btn ed-btn-outline ed-btn-sm"
                style={{ marginTop: 14 }}
                onClick={() => {
                  setExtQuery("");
                  setExtPlatform("ALL");
                  setExtPage(1);
                }}
              >
                Reset search
              </button>
            </div>
          )}

          {extPageCount > 1 && (
            <nav className="ed-hub-pagination" aria-label="Global drops pages">
              <button
                type="button"
                className="ed-btn ed-btn-outline ed-btn-sm"
                disabled={safeExtPage <= 1}
                onClick={() => setExtPage((p) => Math.max(1, p - 1))}
              >
                ← Previous
              </button>
              <span className="mono" style={{ fontSize: 13 }}>
                {safeExtPage} / {extPageCount}
              </span>
              <button
                type="button"
                className="ed-btn ed-btn-outline ed-btn-sm"
                disabled={safeExtPage >= extPageCount}
                onClick={() => setExtPage((p) => Math.min(extPageCount, p + 1))}
              >
                Next →
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
