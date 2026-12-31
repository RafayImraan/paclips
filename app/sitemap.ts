import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/seo";
import { isCampaignReadyForCreators } from "@/lib/campaign-economics";
import { isLaunchModeEnabled } from "@/lib/launch-mode";
import { isPartnerCampaignPublishable } from "@/server/partner-campaigns/policy";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isLaunchModeEnabled()) return [];
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: absoluteUrl("/campaigns"), lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: absoluteUrl("/ask"), lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: absoluteUrl("/for-creators"), lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: absoluteUrl("/studio"), lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: absoluteUrl("/for-brands"), lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: absoluteUrl("/faq"), lastModified: now, changeFrequency: "monthly", priority: 0.65 },
    { url: absoluteUrl("/contact"), lastModified: now, changeFrequency: "monthly", priority: 0.55 },
    { url: absoluteUrl("/content-guidelines"), lastModified: now, changeFrequency: "monthly", priority: 0.45 },
    { url: absoluteUrl("/terms"), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/privacy"), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/data-deletion"), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  try {
    const [campaigns, partnerCampaigns, activeCreators] = await Promise.all([
      prisma.campaign.findMany({
        where: {
          status: "ACTIVE",
          fundingConfirmedAt: { not: null },
          termsReviewedAt: { not: null },
          accessType: { not: "PRIVATE" },
          brand: { slug: { not: { startsWith: "admin-qa-" } } },
          NOT: { brand: { slug: "paclips-house" } },
        },
        select: { slug: true, updatedAt: true, fundingConfirmedAt: true, termsReviewedAt: true, targetPrizePoolCents: true, budgetCents: true, fundedCents: true },
        orderBy: { updatedAt: "desc" },
        take: 5000,
      }),
      prisma.partnerCampaign.findMany({
        where: { publishedAt: { not: null }, provider: "content_rewards", submissionMode: "PUBLIC_URL" },
        select: { id: true, updatedAt: true, publishedAt: true, sourceStatus: true, sourceVisibility: true, sourceAccess: true, sourceBudgetState: true, sourceRemainingMinor: true, sourcePlatforms: true, creatorEligibility: true, reviewStatus: true, submissionMode: true, sourceCheckState: true, lastSourceCheckedAt: true, sourceTermsHash: true, approvedTermsHash: true, displayBrand: true, contentRecipientName: true, localTitle: true, localBrief: true, localRulesText: true, creatorOfferLabel: true, creatorOfferText: true },
        orderBy: { updatedAt: "desc" },
        take: 1000,
      }),
      prisma.user.findMany({
        where: {
          role: "CREATOR",
          suspendedAt: null,
          submissions: { some: { status: "APPROVED" } },
        },
        select: { id: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 2000,
      }),
    ]);

    const campaignRoutes: MetadataRoute.Sitemap = campaigns.filter(isCampaignReadyForCreators).map((campaign) => ({
      url: absoluteUrl(`/campaigns/${campaign.slug}`),
      lastModified: campaign.updatedAt,
      changeFrequency: "daily",
      priority: 0.9,
    }));

    const creatorRoutes: MetadataRoute.Sitemap = activeCreators.map((creator) => ({
      url: absoluteUrl(`/u/${creator.id}`),
      lastModified: creator.updatedAt,
      changeFrequency: "weekly",
      priority: 0.6,
    }));

    const partnerRoutes: MetadataRoute.Sitemap = partnerCampaigns.filter(isPartnerCampaignPublishable).map((campaign) => ({
      url: absoluteUrl(`/campaigns/${campaign.id}`),
      lastModified: campaign.updatedAt,
      changeFrequency: "daily",
      priority: 0.9,
    }));

    return [...staticRoutes, ...campaignRoutes, ...partnerRoutes, ...creatorRoutes];
  } catch {
    return staticRoutes;
  }
}
