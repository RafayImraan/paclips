"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CampaignCard, type CampaignCardData } from "@/components/campaigns/CampaignCard";
import { PartnerCampaignCard, type PartnerCampaignListing } from "@/components/campaigns/PartnerCampaignBoard";

export function CampaignFilter({ campaigns, partnerCampaigns = [] }: { campaigns: CampaignCardData[]; partnerCampaigns?: PartnerCampaignListing[] }) {
  const [filter, setFilter] = useState<"ALL" | "CLIPPING" | "UGC">("ALL");
  const totalAvailable = campaigns.length + partnerCampaigns.length;
  const clippingCount = campaigns.filter((campaign) => campaign.type === "CLIPPING").length + partnerCampaigns.length;

  const filtered = useMemo(() => {
    if (filter === "ALL") return campaigns;
    return campaigns.filter((c) => c.type === filter);
  }, [campaigns, filter]);
  const filteredPartners = filter === "UGC" ? [] : partnerCampaigns;

  return (
    <div>
      <div className="ed-tabs" role="tablist" aria-label="Filter campaigns by type">
        {(
          [
            ["ALL", `All (${totalAvailable})`],
            ["CLIPPING", `Clipping (${clippingCount})`],
            ["UGC", "UGC"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            className={`ed-tab${filter === key ? " is-active" : ""}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 && filteredPartners.length === 0 ? (
        <div style={{ padding: "48px 0", borderTop: "1px solid var(--rule)" }}>
          <h3 style={{ fontSize: 20 }}>{totalAvailable === 0 ? "No funded PACLIPS campaigns are published right now." : "No briefs open under this filter right now."}</h3>
          <p style={{ marginTop: 8, color: "var(--ink-2)" }}>
            {totalAvailable === 0 ? "Campaigns appear after funding and terms review." : "Switch back to All to browse funded campaigns."}{" "}
            {totalAvailable === 0 && <Link href="/campaigns" className="ed-text-link">Browse campaign briefs</Link>}
          </p>
        </div>
      ) : (
        <div className="ed-campaign-grid">
          {filtered.map((campaign) => (
            <CampaignCard key={campaign.id} campaign={campaign} />
          ))}
          {filteredPartners.map((campaign) => (
            <PartnerCampaignCard key={`partner-${campaign.id}`} campaign={campaign} />
          ))}
        </div>
      )}
    </div>
  );
}
