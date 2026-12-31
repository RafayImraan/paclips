import { createHash } from "node:crypto";

type PartnerCampaignPolicyInput = {
  sourceStatus: string;
  sourceVisibility: string;
  sourceAccess: string;
  sourceBudgetState: string | null;
  sourceRemainingMinor: number | null;
  sourcePlatforms: unknown;
  sourceTermsHash: string;
  approvedTermsHash: string | null;
  creatorEligibility: string;
  reviewStatus: string;
  submissionMode: string;
  displayBrand: string | null;
  contentRecipientName: string | null;
  localTitle: string | null;
  localBrief: string | null;
  localRulesText: string | null;
  creatorOfferLabel: string | null;
  creatorOfferText: string | null;
  lastSourceCheckedAt: Date | null;
  sourceCheckState: string;
};

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => [key, stableValue(item)]),
  );
}

export function manualPartnerSourceTermsHash(source: {
  sourceCampaignId: string;
  sourceName: string;
  sourceDescription: string | null;
  sourceUrl: string;
  sourceAccess: string;
  sourceVisibility: string;
  sourceType: string;
  sourcePlatforms: unknown;
  sourceResources: unknown;
  sourceBudgetState: string | null;
  sourceTotalMinor: number | null;
  sourceRemainingMinor: number | null;
}) {
  return createHash("sha256").update(JSON.stringify(stableValue(source))).digest("hex");
}

export function partnerPublicTermsHash(campaign: PartnerCampaignPolicyInput) {
  const publicTerms = {
    sourceTermsHash: campaign.sourceTermsHash,
    creatorEligibility: campaign.creatorEligibility,
    submissionMode: campaign.submissionMode,
    displayBrand: campaign.displayBrand?.trim() ?? null,
    contentRecipientName: campaign.contentRecipientName?.trim() ?? null,
    localTitle: campaign.localTitle?.trim() ?? null,
    localBrief: campaign.localBrief?.trim() ?? null,
    localRulesText: campaign.localRulesText?.trim() ?? null,
    creatorOfferLabel: campaign.creatorOfferLabel?.trim() ?? null,
    creatorOfferText: campaign.creatorOfferText?.trim() ?? null,
  };
  return createHash("sha256").update(JSON.stringify(stableValue(publicTerms))).digest("hex");
}

function isSourceCheckFresh(lastSourceCheckedAt: Date | null) {
  if (!lastSourceCheckedAt) return false;
  const ageMs = Date.now() - lastSourceCheckedAt.getTime();
  return ageMs >= -5 * 60_000 && ageMs <= 48 * 60 * 60_000;
}

const supportedPartnerPlatforms = new Set(["tiktok", "instagram", "youtube", "x", "facebook"]);

function hasSupportedPartnerPlatform(raw: unknown) {
  return Array.isArray(raw) && raw.some((item) => {
    if (!item || typeof item !== "object") return false;
    const platform = (item as { platform?: unknown }).platform;
    return typeof platform === "string" && supportedPartnerPlatforms.has(platform.toLowerCase());
  });
}

export function isPartnerCampaignPublishable(campaign: PartnerCampaignPolicyInput) {
  return isSourceCheckFresh(campaign.lastSourceCheckedAt) &&
    campaign.sourceCheckState === "MANUALLY_CHECKED" &&
    hasSupportedPartnerPlatform(campaign.sourcePlatforms) &&
    campaign.sourceStatus.toLowerCase() === "active" &&
    campaign.sourceVisibility.toLowerCase() === "public" &&
    campaign.sourceAccess.toLowerCase() === "open" &&
    campaign.sourceBudgetState === "funded" &&
    (campaign.sourceRemainingMinor ?? 0) > 0 &&
    campaign.creatorEligibility === "PK_ALLOWED" &&
    campaign.reviewStatus === "APPROVED" &&
    campaign.approvedTermsHash === partnerPublicTermsHash(campaign) &&
    campaign.submissionMode === "PUBLIC_URL" &&
    Boolean(campaign.displayBrand?.trim()) &&
    Boolean(campaign.contentRecipientName?.trim()) &&
    Boolean(campaign.localTitle?.trim()) &&
    Boolean(campaign.localBrief?.trim()) &&
    Boolean(campaign.localRulesText?.trim()) &&
    Boolean(campaign.creatorOfferLabel?.trim()) &&
    Boolean(campaign.creatorOfferText?.trim());
}

const SOCIAL_HOSTS = [
  "tiktok.com",
  "instagram.com",
  "youtube.com",
  "youtu.be",
  "x.com",
  "twitter.com",
  "facebook.com",
] as const;

export function platformForPublicSocialPostUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (url.protocol !== "https:" || !SOCIAL_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))) return null;
    if (host === "youtu.be" || host.endsWith(".youtube.com") || host === "youtube.com") return "youtube";
    if (host === "twitter.com" || host.endsWith(".twitter.com") || host === "x.com" || host.endsWith(".x.com")) return "x";
    if (host === "tiktok.com" || host.endsWith(".tiktok.com")) return "tiktok";
    if (host === "instagram.com" || host.endsWith(".instagram.com")) return "instagram";
    if (host === "facebook.com" || host.endsWith(".facebook.com")) return "facebook";
    return null;
  } catch {
    return null;
  }
}

export function isPublicSocialPostUrl(value: string) {
  return platformForPublicSocialPostUrl(value) !== null;
}

export function campaignAcceptsSocialPlatform(rawPlatforms: unknown, platform: string) {
  if (!Array.isArray(rawPlatforms)) return false;
  return rawPlatforms.some((item) => {
    if (!item || typeof item !== "object") return false;
    const value = (item as { platform?: unknown }).platform;
    return typeof value === "string" && value.toLowerCase() === platform.toLowerCase();
  });
}
