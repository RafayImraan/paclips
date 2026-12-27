import { prisma } from "@/lib/prisma";
import { canActivateSubmissionEligibility } from "./eligibility-policy";

export async function evaluateSubmissionEligibility(submissionId: string, trigger: "VIEW_SYNC" | "MANUAL_VIEW" | "CAMPAIGN_CLOSE" = "VIEW_SYNC", now = new Date()) {
  return prisma.$transaction(async (tx) => {
    const locator = await tx.submission.findUnique({ where: { id: submissionId }, select: { campaignId: true } });
    if (!locator) return false;
    await tx.$queryRaw`SELECT "id" FROM "Campaign" WHERE "id" = ${locator.campaignId} FOR UPDATE`;
    const submission = await tx.submission.findUnique({
      where: { id: submissionId },
      select: {
        id: true,
        campaignId: true,
        status: true,
        appealStatus: true,
        contentReviewStatus: true,
        payoutFrozen: true,
        approvedAt: true,
        snapshots: { orderBy: [{ capturedAt: "desc" }, { id: "desc" }], take: 1, select: { id: true } },
        campaign: {
          select: {
            status: true,
            finalizedAt: true,
            budgetPausedByOverdue: true,
            fundingConfirmedAt: true,
            termsReviewedAt: true,
            fundedCents: true,
            targetPrizePoolCents: true,
            finalPoolCents: true,
            budgetCents: true,
          },
        },
      },
    });
    if (!submission) return false;
    const eligible = canActivateSubmissionEligibility({
      status: submission.status,
      appealStatus: submission.appealStatus,
      contentReviewStatus: submission.contentReviewStatus,
      payoutFrozen: submission.payoutFrozen,
      hasViewEvidence: submission.snapshots.length > 0,
      campaign: submission.campaign,
    });
    if (!eligible) return false;

    const changed = await tx.submission.updateMany({
      where: {
        id: submission.id,
        ...(submission.status === "REJECTED" ? { status: "REJECTED", appealStatus: "OVERTURNED" } : { status: "PENDING" }),
        contentReviewStatus: "PASSED",
        payoutFrozen: false,
      },
      data: {
        status: "APPROVED",
        approvedAt: submission.approvedAt ?? now,
        rejectedAt: null,
        rejectionReason: null,
      },
    });
    if (!changed.count) return false;
    await tx.auditLog.create({
      data: {
        actorId: null,
        action: "SUBMISSION_FINANCIAL_ELIGIBILITY_APPROVED",
        entityType: "SUBMISSION",
        entityId: submission.id,
        details: { trigger, contentReviewStatus: "PASSED", viewEvidencePresent: true },
      },
    });
    return true;
  });
}

export async function evaluateCampaignSubmissionEligibility(campaignId: string, now = new Date()) {
  const candidates = await prisma.submission.findMany({
    where: {
      campaignId,
      contentReviewStatus: "PASSED",
      payoutFrozen: false,
      snapshots: { some: {} },
      OR: [{ status: "PENDING" }, { status: "REJECTED", appealStatus: "OVERTURNED" }],
    },
    orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
    take: 500,
    select: { id: true },
  });
  let approved = 0;
  for (const candidate of candidates) {
    if (await evaluateSubmissionEligibility(candidate.id, "CAMPAIGN_CLOSE", now)) approved += 1;
  }
  return { scanned: candidates.length, approved };
}
