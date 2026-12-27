import { campaignPoolCents } from "@/lib/campaign-economics";
import { prisma } from "@/lib/prisma";
import { calculateModelEarnings, feeSplit } from "@/server/campaigns/economics";
import { earningTimeline } from "@/server/views/campaign-earnings";
import { syncCreatorWallet } from "@/server/wallet/wallet";
import { financialCalculationSubmissionFilter } from "@/server/submissions/eligibility-policy";

function platformRates(value: unknown): Record<string, number> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value).flatMap(([platform, rate]) => typeof rate === "number" && Number.isFinite(rate) ? [[platform, Math.trunc(rate)], [platform.toUpperCase(), Math.trunc(rate)]] : []);
  return entries.length ? Object.fromEntries(entries) : null;
}

export async function recalculateCampaignEarnings(campaignId: string) {
  return prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.findUnique({
      where: { id: campaignId },
      select: {
        id: true, paymentModel: true, payPer1kCents: true, platformRateCents: true,
        flatAmountCents: true, flatMinimumViews: true, retainerAmountCents: true, retainerCycleDays: true,
        minimumClipCents: true, maximumClipCents: true, earningsWindowDays: true,
        budgetCents: true, targetPrizePoolCents: true, finalPoolCents: true,
        entryViewsThreshold: true, creatorFeeBps: true,
        earningPeriodDays: true, holdDays: true, finalizedAt: true,
      },
    });
    if (!campaign || campaign.finalizedAt) return { allocatedCents: 0, updated: 0 };
    const poolCents = campaignPoolCents(campaign);
    const threshold = campaign.entryViewsThreshold || 20_000;
    const submissions = await tx.submission.findMany({
      where: financialCalculationSubmissionFilter(campaignId),
      orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
      select: {
        id: true, userId: true, platform: true, submittedAt: true, approvedAt: true,
        payoutFrozen: true, baselineViews: true,
        snapshots: { orderBy: [{ capturedAt: "desc" }, { id: "desc" }], take: 1, select: { views: true } },
        earning: { select: { status: true, amountCents: true, settlesAt: true, phase: true, lockedAt: true } },
      },
    });
    const now = new Date();
    const result = calculateModelEarnings({
      paymentModel: campaign.paymentModel,
      poolCents,
      threshold,
      campaignRateCents: campaign.payPer1kCents,
      platformRateCents: platformRates(campaign.platformRateCents),
      flatAmountCents: campaign.flatAmountCents,
      flatMinimumViews: campaign.flatMinimumViews,
      retainerAmountCents: campaign.retainerAmountCents,
      retainerCycleDays: campaign.retainerCycleDays,
      minimumClipCents: campaign.minimumClipCents,
      maximumClipCents: campaign.maximumClipCents,
      earningsWindowDays: campaign.earningsWindowDays,
      asOf: now,
      submissions: submissions.map((submission) => ({
        id: submission.id,
        userId: submission.userId,
        platform: submission.platform,
        views: submission.snapshots[0]?.views ?? 0,
        baselineViews: submission.baselineViews,
        submittedAt: submission.submittedAt,
        approvedAt: submission.approvedAt,
        payoutFrozen: submission.payoutFrozen,
      })),
    });
    let updated = 0;
    for (const submission of submissions) {
      if (submission.earning?.status === "PAID") continue;
      const grossCents = result.bySubmission.get(submission.id) ?? 0;
      const split = feeSplit(grossCents, campaign.creatorFeeBps);
      const timeline = earningTimeline({
        paymentModel: campaign.paymentModel,
        submittedAt: submission.submittedAt,
        approvedAt: submission.approvedAt,
        asOf: now,
        earningPeriodDays: campaign.earningPeriodDays,
        holdDays: campaign.holdDays,
        retainerCycleDays: campaign.retainerCycleDays ?? undefined,
        payoutFrozen: submission.payoutFrozen,
        finalizedAt: campaign.finalizedAt,
      });
      const data = {
        amountCents: split.grossCents,
        grossAmountCents: split.grossCents,
        feeAmountCents: split.feeCents,
        feeBpsApplied: campaign.creatorFeeBps,
        eligibleViews: result.eligibleViewsBySubmission.get(submission.id) ?? 0,
        qualified: result.qualifyingUserIds.has(submission.userId),
        finalized: false,
        phase: timeline.phase,
        roundEndsAt: timeline.roundEndsAt ?? undefined,
        holdUntil: timeline.holdUntil ?? undefined,
        settlesAt: submission.earning?.settlesAt ?? timeline.settlesAt ?? undefined,
        lockedAt: timeline.phase === "RECEIVED" ? submission.earning?.lockedAt ?? now : null,
        status: "APPROVED" as const,
        calculatedAt: now,
      };
      await tx.earning.upsert({
        where: { submissionId: submission.id },
        create: { submissionId: submission.id, ...data },
        update: data,
      });
      updated += 1;
    }
    for (const userId of [...new Set(submissions.map((submission) => submission.userId))]) await syncCreatorWallet(userId, tx);
    await tx.campaign.update({ where: { id: campaignId }, data: { spentCents: result.distributedCents } });
    return { allocatedCents: result.distributedCents, updated };
  });
}
