import type { PartnerCampaignListing } from "@/components/campaigns/PartnerCampaignBoard";
import { prisma } from "@/lib/prisma";
import { PARTNER_CREATOR_SHARE_BPS } from "@/server/partner-campaigns/manual";
import { isPartnerCampaignPublishable } from "@/server/partner-campaigns/policy";

function partnerPlatformLabels(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  const labels = raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const platform = (item as { platform?: unknown }).platform;
    if (typeof platform !== "string") return [];
    const key = platform.toLowerCase();
    const label: Record<string, string> = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube", x: "X", facebook: "Facebook" };
    return label[key] ? [label[key]] : [];
  });
  return [...new Set(labels)];
}

export async function getApprovedPartnerCampaigns(): Promise<PartnerCampaignListing[]> {
  try {
    const rows = await prisma.partnerCampaign.findMany({
      where: {
        provider: "content_rewards",
        publishedAt: { not: null },
        sourceStatus: "active",
        sourceVisibility: "public",
        sourceAccess: "open",
        sourceBudgetState: "funded",
        sourceRemainingMinor: { gt: 0 },
        creatorEligibility: "PK_ALLOWED",
        reviewStatus: "APPROVED",
        submissionMode: "PUBLIC_URL",
      },
      orderBy: { publishedAt: "desc" },
      take: 60,
    });

    return rows.filter(isPartnerCampaignPublishable).flatMap((campaign) => {
      if (campaign.submissionMode !== "PUBLIC_URL") return [];
      if (!campaign.displayBrand || !campaign.localTitle || !campaign.localBrief || !campaign.creatorOfferLabel || !campaign.creatorOfferText) return [];

      const root = campaign.sourceBudget && typeof campaign.sourceBudget === "object" ? campaign.sourceBudget as Record<string, unknown> : {};
      const budget = root.budget && typeof root.budget === "object" ? root.budget as Record<string, unknown> : {};
      const remaining = root.remaining && typeof root.remaining === "object" ? root.remaining as Record<string, unknown> : {};
      const sourceBudget = root.sourceBudget && typeof root.sourceBudget === "object" ? root.sourceBudget as Record<string, unknown> : {};
      const sourceRemaining = root.sourceRemaining && typeof root.sourceRemaining === "object" ? root.sourceRemaining as Record<string, unknown> : {};
      const currency = typeof budget.currency === "string" ? budget.currency.toUpperCase() : "USD";
      const sourceTotalMinor = typeof sourceBudget.value === "number"
        ? sourceBudget.value
        : typeof budget.value === "number" ? budget.value : campaign.sourceRemainingMinor ?? 0;
      const remainingBeforeShare = typeof sourceRemaining.value === "number"
        ? sourceRemaining.value
        : typeof remaining.value === "number" ? remaining.value : campaign.sourceRemainingMinor ?? sourceTotalMinor;
      const sourceRemainingMinor = Math.max(0, Math.min(sourceTotalMinor, remainingBeforeShare));
      const totalMinor = Math.floor(sourceTotalMinor * PARTNER_CREATOR_SHARE_BPS / 10_000);
      const remainingMinor = Math.floor(sourceRemainingMinor * PARTNER_CREATOR_SHARE_BPS / 10_000);
      const money = (minor: number) => `${currency === "USD" ? "$" : ""}${(minor / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${currency === "USD" ? "" : ` ${currency}`}`;

      return [{
        id: campaign.id,
        localTitle: campaign.localTitle,
        localBrief: campaign.localBrief,
        creatorOfferLabel: campaign.creatorOfferLabel,
        creatorOfferText: campaign.creatorOfferText,
        platforms: partnerPlatformLabels(campaign.sourcePlatforms),
        poolTotal: money(totalMinor),
        poolRemaining: money(remainingMinor),
        poolProgress: totalMinor > 0 ? Math.min(100, Math.round((totalMinor - remainingMinor) / totalMinor * 100)) : 0,
      }];
    });
  } catch {
    return [];
  }
}
