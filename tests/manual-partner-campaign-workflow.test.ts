import { describe, expect, it } from "vitest";
import {
  calculatePartnerCreatorShare,
  contentRewardsCampaignIdFromUrl,
  decimalAmountToMinor,
  manualPartnerPlatforms,
  manualPartnerResources,
  PARTNER_CREATOR_SHARE_BPS,
} from "@/server/partner-campaigns/manual";
import {
  campaignAcceptsSocialPlatform,
  isPartnerCampaignPublishable,
  isPublicSocialPostUrl,
  manualPartnerSourceTermsHash,
  partnerPublicTermsHash,
  platformForPublicSocialPostUrl,
} from "@/server/partner-campaigns/policy";

const sourceTerms = {
  sourceCampaignId: "campaign-123",
  sourceName: "Authorized brief",
  sourceDescription: "Manually checked source brief.",
  sourceUrl: "https://contentrewards.com/c/campaigns/campaign-123",
  sourceAccess: "open",
  sourceVisibility: "public",
  sourceType: "cpm",
  sourcePlatforms: [{ platform: "tiktok" }],
  sourceResources: [{ name: "Approved footage", url: "https://assets.example/video.mp4" }],
  sourceBudgetState: "funded",
  sourceTotalMinor: 10_000,
  sourceRemainingMinor: 10_000,
};

describe("manual Content Rewards campaign workflow", () => {
  it("extracts campaign IDs only from the official HTTPS campaign URL", () => {
    expect(contentRewardsCampaignIdFromUrl(sourceTerms.sourceUrl)).toBe("campaign-123");
    expect(contentRewardsCampaignIdFromUrl("http://contentrewards.com/c/campaigns/campaign-123")).toBeNull();
    expect(contentRewardsCampaignIdFromUrl("https://evil.example/c/campaigns/campaign-123")).toBeNull();
  });

  it("normalizes supported platforms and rejects unknown ones", () => {
    expect(manualPartnerPlatforms("TT, Instagram, yt, x")).toEqual([
      { platform: "tiktok" }, { platform: "instagram" }, { platform: "youtube" }, { platform: "x" },
    ]);
    expect(manualPartnerPlatforms("tiktok, not-a-platform")).toBeNull();
  });

  it("accepts only HTTPS resource links", () => {
    expect(manualPartnerResources("Footage | https://assets.example/clip.mp4", "campaign-123")).toEqual([
      { id: "manual-1", campaign: "campaign-123", kind: "link", type: "resource", name: "Footage", position: 0, url: "https://assets.example/clip.mp4" },
    ]);
    expect(manualPartnerResources("Bad | http://assets.example/clip.mp4", "campaign-123")).toBeNull();
  });

  it("records receipt amounts and calculates the agreed 75% creator share in minor units", () => {
    expect(decimalAmountToMinor("12.34")).toBe(1234);
    expect(decimalAmountToMinor("not-money")).toBeNull();
    expect(PARTNER_CREATOR_SHARE_BPS).toBe(7500);
    expect(calculatePartnerCreatorShare(1235)).toBe(926);
  });

  it("invalidates source review when a manually copied material term changes", () => {
    const first = manualPartnerSourceTermsHash(sourceTerms);
    expect(manualPartnerSourceTermsHash({ ...sourceTerms, sourceDescription: "Changed source requirements." })).not.toBe(first);
  });
});

describe("partner campaign publishing policy", () => {
  const base = {
    sourceStatus: "active",
    sourceVisibility: "public",
    sourceAccess: "open",
    sourceBudgetState: "funded",
    sourceRemainingMinor: 10_000,
    sourcePlatforms: [{ platform: "tiktok" }],
    sourceTermsHash: "source-hash",
    approvedTermsHash: null as string | null,
    creatorEligibility: "PK_ALLOWED",
    reviewStatus: "APPROVED",
    submissionMode: "PUBLIC_URL",
    displayBrand: "Client Brand",
    contentRecipientName: "Campaign Partner",
    localTitle: "Local brief",
    localBrief: "Approved campaign brief for Pakistani creators.",
    localRulesText: "Use cleared assets. The public post URL is shared with the named campaign partner.",
    creatorOfferLabel: "$0.75 / 1K eligible views",
    creatorOfferText: "USD. Paid under the published conditions after source settlement and final review.",
    lastSourceCheckedAt: new Date(),
    sourceCheckState: "MANUALLY_CHECKED",
  };

  it("publishes only fresh, manually checked and Pakistan-eligible campaigns with explicit terms", () => {
    const approved = { ...base, approvedTermsHash: partnerPublicTermsHash(base) };
    expect(isPartnerCampaignPublishable(approved)).toBe(true);
    const direct = { ...base, submissionMode: "CONTENT_REWARDS_DIRECT" };
    expect(isPartnerCampaignPublishable({ ...direct, approvedTermsHash: partnerPublicTermsHash(direct) })).toBe(true);
    expect(isPartnerCampaignPublishable({ ...approved, sourceStatus: "needs_verification" })).toBe(false);
    expect(isPartnerCampaignPublishable({ ...approved, creatorEligibility: "REVIEW_REQUIRED" })).toBe(false);
    expect(isPartnerCampaignPublishable({ ...approved, sourceCheckState: "CHECK_REQUIRED" })).toBe(false);
    expect(isPartnerCampaignPublishable({ ...approved, sourceAccess: "application" })).toBe(false);
    expect(isPartnerCampaignPublishable({ ...approved, sourceBudgetState: "unknown" })).toBe(false);
    expect(isPartnerCampaignPublishable({ ...approved, sourcePlatforms: [] })).toBe(false);
    expect(isPartnerCampaignPublishable({ ...approved, submissionMode: "DRAFT_FILE" })).toBe(false);
    expect(isPartnerCampaignPublishable({ ...approved, lastSourceCheckedAt: new Date(Date.now() - 49 * 60 * 60 * 1000) })).toBe(false);
  });

  it("requires a new approval if source or creator-facing terms change", () => {
    const approved = { ...base, approvedTermsHash: partnerPublicTermsHash(base) };
    expect(isPartnerCampaignPublishable({ ...approved, creatorOfferText: "Changed creator reward terms." })).toBe(false);
  });

  it("accepts only HTTPS social posts from platforms allowed by the source brief", () => {
    const url = "https://www.tiktok.com/@maker/video/123";
    expect(isPublicSocialPostUrl(url)).toBe(true);
    expect(platformForPublicSocialPostUrl("https://youtu.be/abc123")).toBe("youtube");
    expect(campaignAcceptsSocialPlatform([{ platform: "tiktok" }], "tiktok")).toBe(true);
    expect(campaignAcceptsSocialPlatform([{ platform: "tiktok" }], "instagram")).toBe(false);
    expect(isPublicSocialPostUrl("http://www.tiktok.com/@maker/video/123")).toBe(false);
    expect(isPublicSocialPostUrl("https://evilinstagram.com/post/1")).toBe(false);
  });
});
