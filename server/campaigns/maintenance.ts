import { campaignPoolCents } from "@/lib/campaign-economics";
import { prisma } from "@/lib/prisma";
import { finalizeCampaign } from "@/server/campaigns/finalize";

export async function completeDueCampaigns(now = new Date()) {
  const exhausted = await prisma.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Campaign" WHERE "status" IN ('ACTIVE', 'PAUSED') AND COALESCE(NULLIF("targetPrizePoolCents", 0), "budgetCents") > 0 AND "spentCents" >= COALESCE(NULLIF("targetPrizePoolCents", 0), "budgetCents") ORDER BY "id" LIMIT 100`;
  const ended = await prisma.campaign.findMany({ where: { status: { in: ["ACTIVE", "PAUSED"] }, endsAt: { lte: now } }, orderBy: [{ endsAt: "asc" }, { id: "asc" }], take: 100, select: { id: true } });
  const due = await prisma.campaign.findMany({ where: { id: { in: [...new Set([...exhausted.map((row) => row.id), ...ended.map((row) => row.id)])] }, status: { in: ["ACTIVE", "PAUSED"] }, finalizedAt: null }, select: { id: true, title: true, brandId: true, budgetCents: true, targetPrizePoolCents: true, fundedCents: true, spentCents: true, endsAt: true, finalChecksApprovedAt: true } });
  let completed = 0;
  let finalized = 0;
  for (const item of due) {
    await prisma.$transaction(async (tx) => {
      const exhausted = item.spentCents >= campaignPoolCents(item) && campaignPoolCents(item) > 0;
      const changed = await tx.campaign.updateMany({ where: { id: item.id, status: { in: ["ACTIVE", "PAUSED"] }, finalizedAt: null }, data: { status: "COMPLETED" } });
      if (!changed.count) return;
      completed += 1;
      const type = exhausted ? "EXHAUSTED" : "ENDED";
      const milestone = await tx.campaignMilestone.createMany({ data: [{ campaignId: item.id, type }], skipDuplicates: true });
      if (milestone.count) {
        const [brand, members, admins] = await Promise.all([
          tx.brand.findUnique({ where: { id: item.brandId }, select: { ownerId: true } }),
          tx.campaignMember.findMany({ where: { campaignId: item.id, status: { in: ["JOINED", "ACTIVE"] } }, select: { userId: true } }),
          tx.user.findMany({ where: { role: "ADMIN", suspendedAt: null }, select: { id: true } }),
        ]);
        const recipients = [...new Set([brand?.ownerId, ...members.map((member) => member.userId), ...admins.map((admin) => admin.id)].filter((id): id is string => Boolean(id)))];
        if (recipients.length) await tx.notification.createMany({ data: recipients.map((userId) => ({ userId, type: "CAMPAIGN" as const, title: exhausted ? `Campaign budget reached: ${item.title}` : `Campaign ended: ${item.title}`, body: exhausted ? "This campaign has reached its allocated budget and is now complete." : "This campaign has reached its end date and is now complete." })) });
        await tx.auditLog.create({ data: { action: exhausted ? "CAMPAIGN_BUDGET_EXHAUSTED" : "CAMPAIGN_ENDED", entityType: "CAMPAIGN", entityId: item.id, details: { completedAt: now.toISOString(), endsAt: item.endsAt?.toISOString() ?? null } } });
      }
    });
    const poolCents = campaignPoolCents(item);
    if (item.fundedCents >= poolCents && item.finalChecksApprovedAt) {
      const result = await finalizeCampaign(item.id);
      if (result.finalized) finalized += 1;
    }
  }
  return { checked: due.length, completed, finalized };
}
