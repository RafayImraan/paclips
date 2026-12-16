import { prisma } from "@/lib/prisma";

export async function applyReviewSla(campaignId?: string) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const pending = await tx.submission.findMany({
      where: {
        status: "PENDING",
        ...(campaignId ? { campaignId } : {}),
        reviewDueAt: { lte: now },
        overdueAt: null,
      },
      select: { id: true, userId: true, campaignId: true, flags: true, campaign: { select: { title: true } } },
    });
    if (!pending.length) {
      if (campaignId) await tx.campaign.updateMany({ where: { id: campaignId, budgetPausedByOverdue: true }, data: { budgetPausedByOverdue: false } });
      return { markedOverdue: 0, pausedCampaignIds: [] as string[] };
    }
    for (const submission of pending) {
      const flag = "REVIEW_SLA_OVERDUE: reviewer decision passed the deadline";
      await tx.submission.update({
        where: { id: submission.id },
        data: { overdueAt: now, payoutFrozen: true, flags: submission.flags.includes(flag) ? submission.flags : [...submission.flags, flag] },
      });
      await tx.notification.create({ data: { userId: submission.userId, type: "SUBMISSION", title: "Review is taking longer than expected", body: `Your post for “${submission.campaign.title}” is still waiting for a decision. PACLIPS has paused new submissions for this campaign until review catches up.` } });
    }
    const pausedCampaignIds = [...new Set(pending.map((submission) => submission.campaignId))];
    await tx.campaign.updateMany({ where: { id: { in: pausedCampaignIds } }, data: { budgetPausedByOverdue: true } });
    await tx.auditLog.createMany({ data: pausedCampaignIds.map((id) => ({ actorId: null, action: "REVIEW_SLA_OVERDUE_BUDGET_PAUSED", entityType: "CAMPAIGN", entityId: id, details: { markedAt: now.toISOString(), count: pending.filter((row) => row.campaignId === id).length } })) });
    return { markedOverdue: pending.length, pausedCampaignIds };
  });
}
