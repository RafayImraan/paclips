"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, LayoutGrid, List, SlidersHorizontal } from "lucide-react";
import { CampaignCard, type CampaignCardData } from "@/components/campaigns/CampaignCard";
import { campaignPoolCents } from "@/lib/campaign-economics";
import { formatPkr } from "@/lib/money";
import { PartnerCampaignCard, type PartnerCampaignListing } from "@/components/campaigns/PartnerCampaignBoard";

type ViewMode = "grid" | "list";

function shortPlatform(platform: string) {
  if (platform === "INSTAGRAM") return "IG";
  if (platform === "YOUTUBE") return "YT";
  return "TT";
}

export function CampaignBoardHub({
  campaigns,
  partnerCampaigns = [],
  totalPaclips,
  currentPage,
  pageCount,
  searchQuery,
  hasActiveFilters = false,
  filterSlot,
  paginationSlot,
  emptySlot,
}: {
  campaigns: CampaignCardData[];
  partnerCampaigns?: PartnerCampaignListing[];
  totalPaclips: number;
  currentPage: number;
  pageCount: number;
  searchQuery: string;
  hasActiveFilters?: boolean;
  filterSlot: ReactNode;
  paginationSlot: ReactNode;
  emptySlot: ReactNode;
}) {
  const [view, setView] = useState<ViewMode>("grid");

  return (
    <div>
      <div className="ed-hub-bar">
        <div className="ed-hub-tabs" role="tablist" aria-label="Campaign boards">
          <span role="tab" aria-selected="true" className="ed-hub-tab is-active">
            <span>PACLIPS Campaigns</span>
            <em className="mono">{totalPaclips}</em>
          </span>
        </div>

        <div className="ed-view-toggle" role="group" aria-label="Switch layout density">
          <button type="button" className={view === "grid" ? "is-active" : ""} onClick={() => setView("grid")} aria-pressed={view === "grid"} title="Visual card grid">
            <LayoutGrid size={14} aria-hidden="true" />
            <span>Cards</span>
          </button>
          <button type="button" className={view === "list" ? "is-active" : ""} onClick={() => setView("list")} aria-pressed={view === "list"} title="Compact high-density list">
            <List size={14} aria-hidden="true" />
            <span>Compact</span>
          </button>
        </div>
      </div>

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

      {campaigns.length > 0 || partnerCampaigns.length > 0 ? (
        <>
          <div className="ed-hub-meta">
            <span>
              Showing <strong className="mono" style={{ color: "var(--ink)" }}>{totalPaclips}</strong>{" "}
              active {totalPaclips === 1 ? "brief" : "briefs"}
              {searchQuery ? ` for “${searchQuery}”` : ""} · fee shown on each brief
            </span>
            {pageCount > 1 && <span className="mono">Page {currentPage} / {pageCount}</span>}
          </div>

          {view === "grid" ? (
            <div className="ed-campaign-grid">
              {campaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
              {partnerCampaigns.map((campaign) => <PartnerCampaignCard key={`partner-${campaign.id}`} campaign={campaign} />)}
            </div>
          ) : (
            <div className="ed-compact-list" role="table" aria-label="Compact PACLIPS campaign list">
              <div className="ed-compact-head" role="row">
                <span>Brief &amp; Brand</span><span>Type</span><span>Prize Pool</span><span>Qualifies</span><span>Platforms</span><span>Action</span>
              </div>
              {campaigns.map((campaign) => {
                const poolCents = campaignPoolCents(campaign);
                const threshold = campaign.entryViewsThreshold || 20_000;
                const href = campaign.referenceUrl ?? `/campaigns/${campaign.slug}`;
                return (
                  <div className="ed-compact-row" role="row" key={campaign.id}>
                    <div className="ed-compact-main">
                      <Link href={href} className="ed-compact-title">{campaign.title}</Link>
                      <span className="ed-compact-sub">
                        {campaign.brand.name}
                        {campaign.brand.verified && <span className="ed-verified-dot" aria-label="Verified brand"><Check size={8} strokeWidth={3} /></span>}
                        <span>· {campaign.category}</span>
                      </span>
                    </div>
                    <span className="ed-partner-tag">{campaign.type}</span>
                    <strong className="mono">{formatPkr(poolCents)}</strong>
                    <span className="mono" style={{ fontSize: 12.5, color: "var(--ink-2)" }}>{threshold.toLocaleString()}+</span>
                    <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>{campaign.platforms.map(shortPlatform).join(" · ")}</span>
                    <Link href={href} className="ed-text-link">Open <ArrowUpRight size={13} aria-hidden="true" /></Link>
                  </div>
                );
              })}
              {partnerCampaigns.map((campaign) => <div className="ed-compact-row" role="row" key={`partner-${campaign.id}`}><div className="ed-compact-main"><Link href={`/campaigns/${campaign.id}`} className="ed-compact-title">{campaign.localTitle}</Link><span className="ed-compact-sub">PACLIPS · Pakistan creators</span></div><span className="ed-partner-tag">CLIPPING</span><strong className="mono">{campaign.poolTotal}</strong><span className="mono" style={{ fontSize: 12.5, color: "var(--ink-2)" }}>{campaign.creatorOfferLabel}</span><span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>{campaign.platforms.join(" · ")}</span><Link href={`/campaigns/${campaign.id}`} className="ed-text-link">Open <ArrowUpRight size={13} aria-hidden="true" /></Link></div>)}
            </div>
          )}
          {paginationSlot}
        </>
      ) : (
        emptySlot
      )}
    </div>
  );
}
