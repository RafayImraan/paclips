import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import { persistContentReviewAppeal, persistContentReviewDecision } from "@/server/submissions/decision";
import { canActivateSubmissionEligibility, financialCalculationSubmissionFilter } from "@/server/submissions/eligibility-policy";
import { isSameSocialPost } from "@/lib/social-post-url";
import { canAcceptCampaignResubmission } from "@/server/submissions/resubmission-policy";
import { campaignDeadlineExtension } from "@/server/campaigns/deadline-policy";
import { calculateModelEarnings } from "@/server/campaigns/economics";
import { clearCampaignIntakeReviewSlaPause, hasUnresolvedOverdueReview, pauseCampaignIntakeForReviewSla, REVIEW_SLA_CONTENT_STATUSES, reviewSlaSubmissionUpdate, shouldClearCampaignIntakePause } from "@/server/submissions/review-sla";
import {
  accessWindowExpired,
  accessWindowExpiryStatus,
  CONTENT_REVIEW_ACCESS_WINDOW_MS,
  contentIncidentStatus,
  contentReviewDecisionStatus,
  creatorPublicReportStatus,
} from "@/server/submissions/content-review-state";

type FakeState = {
  status: "PENDING" | "APPROVED" | "REJECTED";
  contentReviewStatus: string;
  contentReviewPassedAt: Date | null;
  payoutFrozen: boolean;
  appealStatus?: "PENDING" | "UPHELD" | "OVERTURNED" | null;
};

function fakeTransaction(initial: FakeState) {
  const state = { ...initial };
  const calls: string[] = [];
  let submissionUpdate: Record<string, unknown> | null = null;
  let auditDetails: unknown;
  let notification: unknown;
  const models = {
    submission: {
      findUnique: vi.fn(async () => ({ id: "sub-1", userId: "creator-1", contentReviewStatus: state.contentReviewStatus, contentReviewPassedAt: state.contentReviewPassedAt, url: "https://www.tiktok.com/@creator/video/123456" })),
      findFirst: vi.fn(async () => ({ id: "sub-1", userId: "creator-1", status: state.status, appealStatus: state.appealStatus ?? "PENDING", contentReviewStatus: state.contentReviewStatus, contentReviewPassedAt: state.contentReviewPassedAt, campaign: { title: "Campaign" } })),
      updateMany: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        calls.push("submission.updateMany");
        submissionUpdate = data;
        Object.assign(state, data);
        return { count: 1 };
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: { data: { details: unknown } }) => {
        calls.push("auditLog.create");
        auditDetails = data.details;
        return data;
      }),
    },
    notification: {
      create: vi.fn(async ({ data }: { data: unknown }) => {
        calls.push("notification.create");
        notification = data;
        return data;
      }),
    },
  };
  const tx = new Proxy(models, {
    get(target, property, receiver) {
      if (typeof property === "string" && !(property in target)) {
        throw new Error(`Unexpected database model access during content review: ${property}`);
      }
      return Reflect.get(target, property, receiver);
    },
  }) as unknown as Prisma.TransactionClient;
  return { tx, state, calls, getSubmissionUpdate: () => submissionUpdate, getAuditDetails: () => auditDetails, getNotification: () => notification };
}

const readyCampaign = {
  status: "ACTIVE",
  finalizedAt: null,
  budgetPausedByOverdue: false,
  fundingConfirmedAt: new Date("2026-12-18T10:00:00.000Z"),
  termsReviewedAt: new Date("2026-12-18T10:00:00.000Z"),
  fundedCents: 100_000,
  targetPrizePoolCents: 100_000,
  finalPoolCents: null,
  budgetCents: 100_000,
};

describe("content-review and financial-state separation", () => {
  it("records a human pass without changing financial state or touching money models", async () => {
    const fake = fakeTransaction({
      status: "PENDING",
      contentReviewStatus: "PENDING_REVIEW",
      contentReviewPassedAt: null,
      payoutFrozen: false,
    });
    const now = new Date("2026-12-18T12:00:00.000Z");
    const changed = await persistContentReviewDecision(fake.tx, {
      submissionId: "sub-1",
      campaignId: "campaign-1",
      decision: "PASSED",
      actorId: "reviewer-1",
      actorKind: "ADMIN",
      auditAction: "ADMIN_CONTENT_REVIEW_PASSED",
      title: "Content review passed",
      body: "Human content review passed. Financial eligibility remains separate.",
    }, now);

    expect(changed).toBe(true);
    expect(fake.state.status).toBe("PENDING");
    expect(fake.state.contentReviewStatus).toBe("PASSED");
    expect(fake.state.contentReviewPassedAt).toEqual(now);
    expect(fake.state.payoutFrozen).toBe(false);
    expect(fake.getSubmissionUpdate()).not.toHaveProperty("status");
    expect(fake.getSubmissionUpdate()).not.toHaveProperty("payoutFrozen");
    expect(fake.calls).toEqual(["submission.updateMany", "auditLog.create", "notification.create"]);
    expect(fake.getAuditDetails()).toMatchObject({ fromContentReviewStatus: "PENDING_REVIEW", toContentReviewStatus: "PASSED" });
    expect(fake.getNotification()).toMatchObject({ userId: "creator-1", title: "Content review passed" });
  });

  it("rechecks a passed post without changing already-approved eligibility or earnings state", async () => {
    const previousPass = new Date("2026-12-18T10:00:00.000Z");
    const fake = fakeTransaction({ status: "APPROVED", contentReviewStatus: "MANUAL_REVIEW_REQUIRED", contentReviewPassedAt: previousPass, payoutFrozen: false });
    const changed = await persistContentReviewDecision(fake.tx, {
      submissionId: "sub-1",
      campaignId: "campaign-1",
      decision: "PASSED",
      actorId: "reviewer-2",
      actorKind: "ADMIN",
      auditAction: "ADMIN_CONTENT_REVIEW_PASSED",
      title: "Content recheck passed",
      body: "A human reviewer rechecked the post.",
    }, new Date("2026-12-18T12:00:00.000Z"));

    expect(changed).toBe(true);
    expect(fake.state.status).toBe("APPROVED");
    expect(fake.state.contentReviewPassedAt).toEqual(previousPass);
    expect(fake.calls).toEqual(["submission.updateMany", "auditLog.create", "notification.create"]);
    expect(fake.getSubmissionUpdate()).not.toHaveProperty("status");
  });

  it("keeps an accepted content-review appeal separate from status and earnings", async () => {
    const fake = fakeTransaction({ status: "REJECTED", contentReviewStatus: "REJECTED", contentReviewPassedAt: null, payoutFrozen: false, appealStatus: "PENDING" });
    const changed = await persistContentReviewAppeal(fake.tx, {
      submissionId: "sub-1",
      decision: "OVERTURNED",
      note: "The public post meets the campaign brief.",
      actorId: "reviewer-1",
    }, new Date("2026-12-18T13:00:00.000Z"));
    expect(changed).toBe(true);
    expect(fake.state.status).toBe("REJECTED");
    expect(fake.state.contentReviewStatus).toBe("PASSED");
    expect(fake.state.appealStatus).toBe("OVERTURNED");
    expect(fake.getSubmissionUpdate()).not.toHaveProperty("status");
    expect(fake.calls).toEqual(["submission.updateMany", "auditLog.create", "notification.create"]);
  });

  it("does not accept a content decision from the migration-only legacy state", () => {
    expect(contentReviewDecisionStatus("LEGACY", "PASSED")).toBeNull();
  });

  it("requires a separate financial eligibility trigger and evidence after a content pass", () => {
    const candidate = {
      status: "PENDING" as const,
      appealStatus: null,
      contentReviewStatus: "PASSED",
      payoutFrozen: false,
      hasViewEvidence: true,
      campaign: readyCampaign,
    };
    expect(canActivateSubmissionEligibility(candidate)).toBe(true);
    expect(canActivateSubmissionEligibility({ ...candidate, hasViewEvidence: false })).toBe(false);
    expect(canActivateSubmissionEligibility({ ...candidate, campaign: { ...readyCampaign, fundedCents: 99_999 } })).toBe(false);
    expect(canActivateSubmissionEligibility({ ...candidate, contentReviewStatus: "MANUAL_REVIEW_REQUIRED" })).toBe(false);
    expect(canActivateSubmissionEligibility({ ...candidate, status: "APPROVED" })).toBe(false);
  });

  it("admits new approved submissions to earnings/finalization only with a pass history and view evidence", () => {
    expect(financialCalculationSubmissionFilter("campaign-1")).toEqual({
      campaignId: "campaign-1",
      status: "APPROVED",
      OR: [
        { contentReviewStatus: "LEGACY" },
        { contentReviewPassedAt: { not: null }, snapshots: { some: {} } },
      ],
    });
  });

  it("does not treat a content pass or approved eligibility status as meeting the view threshold", () => {
    const asOf = new Date("2026-12-18T12:00:00.000Z");
    const submission = { id: "sub-1", userId: "creator-1", platform: "TIKTOK", views: 19_999, baselineViews: 0, submittedAt: asOf, approvedAt: asOf, payoutFrozen: false };
    const input = { paymentModel: "CPM" as const, poolCents: 1_000_000, threshold: 20_000, campaignRateCents: 1_000, asOf, submissions: [submission] };
    const belowThreshold = calculateModelEarnings(input);
    expect(belowThreshold.bySubmission.get("sub-1")).toBeUndefined();
    expect(belowThreshold.qualifyingUserIds.has("creator-1")).toBe(false);

    const atThreshold = calculateModelEarnings({ ...input, submissions: [{ ...submission, views: 20_000 }] });
    expect(atThreshold.bySubmission.get("sub-1")).toBe(20_000);
    expect(atThreshold.qualifyingUserIds.has("creator-1")).toBe(true);
  });
});

describe("authorized campaign deadline extensions", () => {
  const now = new Date("2026-12-18T12:00:00.000Z");
  const base = { status: "ACTIVE" as const, endsAt: new Date("2026-12-19T00:00:00.000Z"), finalChecksApprovedAt: null, finalizedAt: null, newEndsAt: new Date("2026-12-21T23:59:59.999Z"), now, fullyFunded: true, budgetPausedByOverdue: false, remainingBudget: true };

  it("accepts a reasoned active-campaign extension and reopens only eligible due campaigns", () => {
    expect(campaignDeadlineExtension(base)).toEqual({ status: "ACTIVE", reopened: false });
    expect(campaignDeadlineExtension({ ...base, status: "COMPLETED", endsAt: new Date("2026-12-17T23:59:59.999Z") })).toEqual({ status: "ACTIVE", reopened: true });
    expect(campaignDeadlineExtension({ ...base, status: "COMPLETED", endsAt: new Date("2026-12-17T23:59:59.999Z"), fullyFunded: false })).toBeNull();
    expect(campaignDeadlineExtension({ ...base, finalChecksApprovedAt: now })).toBeNull();
    expect(campaignDeadlineExtension({ ...base, finalizedAt: now })).toBeNull();
  });
});

describe("campaign resubmission deadline gate", () => {
  const now = new Date("2026-12-18T12:00:00.000Z");
  const base = { allowResubmission: true, campaignStatus: "ACTIVE", endsAt: new Date("2026-12-20T23:59:59.999Z"), finalizedAt: null, now };

  it("allows replacement only when resubmissions are enabled and the extended campaign is open", () => {
    expect(canAcceptCampaignResubmission(base)).toBe(true);
    expect(canAcceptCampaignResubmission({ ...base, allowResubmission: false })).toBe(false);
    expect(canAcceptCampaignResubmission({ ...base, endsAt: new Date("2026-12-18T11:59:59.999Z") })).toBe(false);
    expect(canAcceptCampaignResubmission({ ...base, campaignStatus: "COMPLETED" })).toBe(false);
    expect(canAcceptCampaignResubmission({ ...base, finalizedAt: now })).toBe(false);
  });
});

describe("same-post URL corrections", () => {
  it("accepts only a corrected link that resolves to the same platform post", () => {
    expect(isSameSocialPost("https://www.tiktok.com/@first/video/123456", "https://www.tiktok.com/@new-handle/video/123456")).toBe(true);
    expect(isSameSocialPost("https://www.instagram.com/p/SHORTCODE/", "https://instagram.com/reel/SHORTCODE")).toBe(true);
    expect(isSameSocialPost("https://youtu.be/abc123", "https://www.youtube.com/shorts/abc123")).toBe(true);
    expect(isSameSocialPost("https://www.tiktok.com/@first/video/123456", "https://www.tiktok.com/@first/video/654321")).toBe(false);
    expect(isSameSocialPost("https://www.instagram.com/p/ONE/", "https://www.youtube.com/shorts/ONE")).toBe(false);
  });
});

describe("review SLA financial separation", () => {
  it("keeps the queue-intake pause but never automatically freezes payout or changes campaign status", () => {
    const now = new Date("2026-12-18T12:00:00.000Z");
    const submissionUpdate = reviewSlaSubmissionUpdate([], now);
    expect(submissionUpdate.overdueAt).toEqual(now);
    expect(submissionUpdate.flags).toContain("REVIEW_SLA_OVERDUE: reviewer decision passed the deadline");
    expect(submissionUpdate).not.toHaveProperty("payoutFrozen");
    expect(pauseCampaignIntakeForReviewSla()).toEqual({ budgetPausedByOverdue: true });
    expect(pauseCampaignIntakeForReviewSla()).not.toHaveProperty("status");
    expect(clearCampaignIntakeReviewSlaPause()).toEqual({ budgetPausedByOverdue: false });
    expect(REVIEW_SLA_CONTENT_STATUSES).toContain("MANUAL_REVIEW_REQUIRED");
    expect(REVIEW_SLA_CONTENT_STATUSES).toContain("CHANGES_REQUESTED");
    expect(REVIEW_SLA_CONTENT_STATUSES).not.toContain("NEEDS_PUBLIC_ACCESS");
    const previouslyMarkedOverdue = [{ status: "PENDING", contentReviewStatus: "MANUAL_REVIEW_REQUIRED", overdueAt: new Date("2026-12-17T12:00:00.000Z"), resubmissionCount: 0 }];
    expect(hasUnresolvedOverdueReview(previouslyMarkedOverdue)).toBe(true);
    expect(shouldClearCampaignIntakePause(previouslyMarkedOverdue)).toBe(false);
    expect(shouldClearCampaignIntakePause([{ ...previouslyMarkedOverdue[0], contentReviewStatus: "PASSED" }])).toBe(true);
    expect(shouldClearCampaignIntakePause([{ ...previouslyMarkedOverdue[0], contentReviewStatus: "CHANGES_REQUESTED", resubmissionCount: 1 }])).toBe(true);
  });
});

describe("public-access review transitions", () => {
  it("starts the proposed window at the reviewer request and expires exactly at 48 hours", () => {
    const requestedAt = new Date("2026-12-18T12:00:00.000Z");
    const expiresAt = new Date(requestedAt.getTime() + CONTENT_REVIEW_ACCESS_WINDOW_MS);
    expect(expiresAt.getTime() - requestedAt.getTime()).toBe(48 * 60 * 60 * 1000);
    expect(accessWindowExpired("NEEDS_PUBLIC_ACCESS", expiresAt, new Date(expiresAt.getTime() - 1))).toBe(false);
    expect(accessWindowExpired("NEEDS_PUBLIC_ACCESS", expiresAt, expiresAt)).toBe(true);
    expect(accessWindowExpiryStatus("NEEDS_PUBLIC_ACCESS", expiresAt, expiresAt)).toBe("MANUAL_REVIEW_REQUIRED");
    expect(accessWindowExpiryStatus("NEEDS_PUBLIC_ACCESS", expiresAt, expiresAt)).not.toBe("REJECTED");
    expect(accessWindowExpired("MANUAL_REVIEW_REQUIRED", expiresAt, expiresAt)).toBe(false);
  });

  it("keeps a creator public-access report in manual review until a reviewer rechecks it", () => {
    const next = creatorPublicReportStatus("NEEDS_PUBLIC_ACCESS");
    expect(next).toBe("MANUAL_REVIEW_REQUIRED");
    expect(next).not.toBe("PASSED");
    expect(contentReviewDecisionStatus(next!, "PASSED")).toBe("PASSED");
  });

  it("turns a reported post-access or material-edit incident into manual review, not a financial action", () => {
    expect(contentIncidentStatus("PASSED")).toBe("MANUAL_REVIEW_REQUIRED");
    expect(contentIncidentStatus("PENDING_REVIEW")).toBeNull();
  });
});
