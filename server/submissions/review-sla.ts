import { prisma } from "@/lib/prisma";

export const REVIEW_SLA_CONTENT_STATUSES = ["PENDING_REVIEW", "MANUAL_REVIEW_REQUIRED", "CHANGES_REQUESTED"] as const;

export function reviewSlaSubmissionUpdate(flags: string[], now: Date) {
  const flag = "REVIEW_SLA_OVERDUE: reviewer decision passed the deadline";
  return { overdueAt: now, flags: flags.includes(flag) ? flags : [...flags, flag] };
}

export function pauseCampaignIntakeForReviewSla() {
  return { budgetPausedByOverdue: true };
}

export function clearCampaignIntakeReviewSlaPause() {
  return { budgetPausedByOverdue: false };
}

type OverdueReviewRecord = {
  status: string;
  contentReviewStatus: string;
  overdueAt: Date | null;
  resubmissionCount: number;
};

export function hasUnresolvedOverdueReview(records: OverdueReviewRecord[]) {
  return records.some((record) =>
    record.status === "PENDING" &&
    record.overdueAt !== null &&
    REVIEW_SLA_CONTENT_STATUSES.includes(record.contentReviewStatus as typeof REVIEW_SLA_CONTENT_STATUSES[number]) &&
    (record.contentReviewStatus !== "CHANGES_REQUESTED" || record.resubmissionCount === 0));
}

export function shouldClearCampaignIntakePause(records: OverdueReviewRecord[]) {
  return !hasUnresolvedOverdueReview(records);
}

export async function applyReviewSla(campaignId?: string) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const pending = await tx.submission.findMany({
      where: {
        status: "PENDING",
        contentReviewStatus: { in: [...REVIEW_SLA_CONTENT_STATUSES] },
        ...(campaignId ? { campaignId } : {}),
        reviewDueAt: { lte: now },
        overdueAt: null,
      },
      select: { id: true, userId: true, campaignId: true, flags: true, campaign: { select: { title: true } } },
    });
    if (!pending.length) {
      const pausedCampaigns = campaignId
        ? [{ id: campaignId }]
        : await tx.campaign.findMany({ where: { budgetPausedByOverdue: true }, select: { id: true } });
      const clearedCampaignIds: string[] = [];
      for (const campaign of pausedCampaigns) {
        const overdue = await tx.submission.findMany({
          where: { campaignId: campaign.id, status: "PENDING", overdueAt: { not: null }, contentReviewStatus: { in: [...REVIEW_SLA_CONTENT_STATUSES] } },
          select: { status: true, contentReviewStatus: true, overdueAt: true, _count: { select: { resubmissions: true } } },
        });
        const shouldClear = shouldClearCampaignIntakePause(overdue.map((row) => ({
          status: row.status,
          contentReviewStatus: row.contentReviewStatus,
          overdueAt: row.overdueAt,
          resubmissionCount: row._count.resubmissions,
        })));
        if (shouldClear) {
          const cleared = await tx.campaign.updateMany({ where: { id: campaign.id, budgetPausedByOverdue: true }, data: clearCampaignIntakeReviewSlaPause() });
          if (cleared.count) clearedCampaignIds.push(campaign.id);
        }
      }
      return { markedOverdue: 0, pausedCampaignIds: [], clearedCampaignIds };
    }
    for (const submission of pending) {
      await tx.submission.update({
        where: { id: submission.id },
        data: reviewSlaSubmissionUpdate(submission.flags, now),
      });
      await tx.notification.create({ data: { userId: submission.userId, type: "SUBMISSION", title: "Review is taking longer than expected", body: `Your post for “${submission.campaign.title}” is still waiting for a decision. PACLIPS has paused new submissions for this campaign until review catches up.` } });
    }
    const pausedCampaignIds = [...new Set(pending.map((submission) => submission.campaignId))];
    await tx.campaign.updateMany({ where: { id: { in: pausedCampaignIds } }, data: pauseCampaignIntakeForReviewSla() });
    await tx.auditLog.createMany({ data: pausedCampaignIds.map((id) => ({ actorId: null, action: "REVIEW_SLA_OVERDUE_BUDGET_PAUSED", entityType: "CAMPAIGN", entityId: id, details: { markedAt: now.toISOString(), count: pending.filter((row) => row.campaignId === id).length } })) });
    return { markedOverdue: pending.length, pausedCampaignIds, clearedCampaignIds: [] as string[] };
  });
}
