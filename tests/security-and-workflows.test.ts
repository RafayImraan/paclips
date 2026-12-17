import { describe, expect, it } from "vitest";
import { isPublicAddress } from "../server/security/public-network";
import {
  constantTimeEqual,
  matchesVideoMagicBytes,
  readBoundedJson,
  sanitizeNextPath,
} from "../server/security/guards";
import { calculatePrizePoolEarnings } from "../server/campaigns/economics";
import { matchAssistantQuery } from "../content/assistant-kb";
import { computeCreatorTier } from "../lib/creator-tier";
import { isCampaignReadyForCreators } from "../lib/campaign-economics";
import { missingRequiredEnvironmentVariables } from "../lib/required-env";
import { env } from "../lib/env";

describe("Security invariants & defaults", () => {
  it("enforces human QA by default (AUTO_APPROVE_SUBMISSIONS is false)", () => {
    expect(env.AUTO_APPROVE_SUBMISSIONS).toBe("false");
  });

  it("disables unauthenticated auto-email relay by default", () => {
    expect(env.LEAD_AUTO_EMAIL_ENABLED).toBe("false");
  });

  it("compares secret tokens in constant time", () => {
    expect(constantTimeEqual("secret-token-123", "secret-token-123")).toBe(true);
    expect(constantTimeEqual("secret-token-123", "secret-token-124")).toBe(false);
    expect(constantTimeEqual("short", "much-longer-token")).toBe(false);
    expect(constantTimeEqual("", "")).toBe(false);
    expect(constantTimeEqual(null, "abc")).toBe(false);
  });

  it("blocks private, loopback, link-local, CGNAT, and metadata IPv4/IPv6 addresses (SSRF defense)", () => {
    expect(isPublicAddress("127.0.0.1")).toBe(false);
    expect(isPublicAddress("10.0.0.5")).toBe(false);
    expect(isPublicAddress("172.16.0.1")).toBe(false);
    expect(isPublicAddress("192.168.1.1")).toBe(false);
    expect(isPublicAddress("169.254.169.254")).toBe(false); // AWS IMDS
    expect(isPublicAddress("100.64.0.1")).toBe(false); // CGNAT
    expect(isPublicAddress("0.0.0.0")).toBe(false);
    expect(isPublicAddress("::1")).toBe(false);
    expect(isPublicAddress("fe80::1")).toBe(false);
    expect(isPublicAddress("fc00::1")).toBe(false);
    expect(isPublicAddress("::ffff:169.254.169.254")).toBe(false);
    // Real public addresses allowed
    expect(isPublicAddress("1.1.1.1")).toBe(true);
    expect(isPublicAddress("8.8.8.8")).toBe(true);
    expect(isPublicAddress("2606:4700:4700::1111")).toBe(true);
  });

  it("rejects spoofed HTML/SVG/text files claiming video MIME types", () => {
    const htmlPayload = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    const svgPayload = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    expect(matchesVideoMagicBytes(htmlPayload, "video/mp4")).toBe(false);
    expect(matchesVideoMagicBytes(svgPayload, "video/webm")).toBe(false);
    expect(matchesVideoMagicBytes(new Uint8Array(4), "video/mp4")).toBe(false);

    // Real MP4 ftyp header
    const validMp4 = new Uint8Array([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    expect(matchesVideoMagicBytes(validMp4, "video/mp4")).toBe(true);

    // Real WebM/MKV EBML header
    const validWebm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81]);
    expect(matchesVideoMagicBytes(validWebm, "video/webm")).toBe(true);
    expect(matchesVideoMagicBytes(validWebm, "video/mp4")).toBe(false);
  });

  it("blocks open-redirect payloads in next paths", () => {
    expect(sanitizeNextPath("/campaigns")).toBe("/campaigns");
    expect(sanitizeNextPath("/campaigns/karachi-roast?ref=1")).toBe("/campaigns/karachi-roast?ref=1");
    expect(sanitizeNextPath("//evil.com/phish")).toBe("/dashboard");
    expect(sanitizeNextPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/dashboard");
    expect(sanitizeNextPath("/ok\r\nSet-Cookie: bad=1")).toBe("/dashboard");
  });

  it("enforces strict JSON payload size caps", async () => {
    const bigBody = JSON.stringify({ message: "a".repeat(40_000) });
    const req = new Request("https://paclips.com/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: bigBody,
    });
    const res = await readBoundedJson(req, 1024);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(413);
  });
});

describe("Campaign launch and funding safety", () => {
  const readyCampaign = {
    targetPrizePoolCents: 3_000_000,
    budgetCents: 3_000_000,
    fundedCents: 3_000_000,
    fundingConfirmedAt: new Date("2026-12-17T12:00:00Z"),
    termsReviewedAt: new Date("2026-12-17T12:00:00Z"),
  };

  it("requires full confirmed funding and reviewed terms before creators can join", () => {
    expect(isCampaignReadyForCreators(readyCampaign)).toBe(true);
    expect(isCampaignReadyForCreators({ ...readyCampaign, fundedCents: 2_999_999 })).toBe(false);
    expect(isCampaignReadyForCreators({ ...readyCampaign, fundingConfirmedAt: null })).toBe(false);
    expect(isCampaignReadyForCreators({ ...readyCampaign, termsReviewedAt: null })).toBe(false);
  });

  it("rejects placeholder production environment values", () => {
    const valid = {
      DATABASE_URL: "postgresql://user:pass@db.paclips.net:6543/app?pgbouncer=true",
      AUTH_SECRET: "a-secure-test-secret-that-is-longer-than-thirty-two-characters",
      NEXT_PUBLIC_SITE_URL: "https://www.paclips.com",
      NEXT_PUBLIC_CONTACT_EMAIL: "team@paclips.com",
      PAYOUT_METHOD_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
      CRON_SECRET: "cron-secret-for-unit-tests-only",
      AUTH_GOOGLE_ID: "client-id",
      AUTH_GOOGLE_SECRET: "client-secret",
    };
    expect(missingRequiredEnvironmentVariables(valid, "production")).toEqual([]);
    expect(missingRequiredEnvironmentVariables({ ...valid, NEXT_PUBLIC_SITE_URL: "https://your-domain.example" }, "production")).toContain("NEXT_PUBLIC_SITE_URL (real https URL)");
    expect(missingRequiredEnvironmentVariables({ ...valid, NEXT_PUBLIC_CONTACT_EMAIL: "hello@example.com" }, "production")).toContain("NEXT_PUBLIC_CONTACT_EMAIL (real monitored address)");
  });
});

describe("Prize-pool workflow math", () => {
  it("excludes creators below 20,000 eligible views and allocates exact pool cents with zero overflow", () => {
    const result = calculatePrizePoolEarnings({
      poolCents: 8_000_000, // PKR 80,000
      threshold: 20_000,
      submissions: [
        { id: "s1", userId: "u1", views: 60_000, baselineViews: 0 }, // 60K (75%)
        { id: "s2", userId: "u2", views: 25_000, baselineViews: 5_000 }, // 20K (25%)
        { id: "s3", userId: "u3", views: 19_999, baselineViews: 0 }, // Not qualified
      ],
    });

    expect(result.qualifyingUserIds.has("u1")).toBe(true);
    expect(result.qualifyingUserIds.has("u2")).toBe(true);
    expect(result.qualifyingUserIds.has("u3")).toBe(false);
    expect(result.byUser.get("u1")).toBe(6_000_000);
    expect(result.byUser.get("u2")).toBe(2_000_000);
    expect(result.byUser.get("u3")).toBeUndefined();
    expect(result.distributedCents).toBe(8_000_000);
  });
});

describe("Ask PACLIPS Knowledge Engine", () => {
  it("matches English and Roman Urdu queries accurately with zero hallucination", () => {
    const urduViews = matchAssistantQuery("20k views par kitne paise milte hain?", "creator");
    expect(urduViews.entry?.id).toBe("prize-pool-math");

    const jazzcash = matchAssistantQuery("JazzCash se withdraw kab milega?", "rules");
    expect(jazzcash.entry?.id).toBe("payouts-withdrawal");

    const brand = matchAssistantQuery("I want to promote my brand product", "brand");
    expect(brand.entry?.id).toBe("brand-launch");

    const unknown = matchAssistantQuery("quantum astrophysics rocket fuel formula", "creator");
    expect(unknown.entry).toBeNull();
    expect(unknown.confidence).toBe("fallback");
  });
});

describe("Creator Tier & Trust Score engine", () => {
  it("promotes high-quality editors to Verified Clipper and Pro Editor while penalizing flags", () => {
    const starter = computeCreatorTier({ approvedClips: 1, rejectedClips: 0, flaggedClips: 0, totalEligibleViews: 5_000, verifiedSocialCount: 0 });
    expect(starter.id).toBe("STARTER");

    const verified = computeCreatorTier({ approvedClips: 3, rejectedClips: 0, flaggedClips: 0, totalEligibleViews: 45_000, verifiedSocialCount: 1 });
    expect(verified.id).toBe("VERIFIED_CLIPPER");
    expect(verified.trustScore).toBeGreaterThanOrEqual(75);

    const pro = computeCreatorTier({ approvedClips: 6, rejectedClips: 0, flaggedClips: 0, totalEligibleViews: 140_000, verifiedSocialCount: 2 });
    expect(pro.id).toBe("PRO_EDITOR");
    expect(pro.trustScore).toBeGreaterThanOrEqual(90);

    const flagged = computeCreatorTier({ approvedClips: 6, rejectedClips: 1, flaggedClips: 1, totalEligibleViews: 140_000, verifiedSocialCount: 1 });
    expect(flagged.id).toBe("STARTER");
  });
});
