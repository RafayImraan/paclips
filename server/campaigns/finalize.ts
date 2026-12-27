import { campaignPoolCents } from "@/lib/campaign-economics";
import { prisma } from "@/lib/prisma";
import { calculateModelEarnings, feeSplit } from "@/server/campaigns/economics";
import { earningTimeline } from "@/server/views/campaign-earnings";
import { evaluateCampaignSubmissionEligibility } from "@/server/submissions/eligibility";
import { financialCalculationSubmissionFilter } from "@/server/submissions/eligibility-policy";

function platformRates(value: unknown): Record<string, number> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value).flatMap(([platform, rate]) => typeof rate === "number" && Number.isFinite(rate) ? [[platform, Math.trunc(rate)], [platform.toUpperCase(), Math.trunc(rate)]] : []);
  return entries.length ? Object.fromEntries(entries) : null;
}

export async function finalizeCampaign(campaignId: string, actorId?: string): Promise<{ finalized: boolean; reason?: "NOT_FOUND" | "NOT_DUE" | "UNFUNDED" | "FINAL_CHECKS_REQUIRED" | "ALREADY_FINALIZED"; campaignId: string; distributedCents?: number }> {
  const preflight = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: { id: true, status: true, endsAt: true, finalizedAt: true, finalChecksApprovedAt: true, fundedCents: true, targetPrizePoolCents: true, budgetCents: true, finalPoolCents: true, budgetPausedByOverdue: true },
  });
  const now = new Date();
  if (preflight && !preflight.finalizedAt && preflight.finalChecksApprovedAt && !preflight.budgetPausedByOverdue && (preflight.status === "COMPLETED" || Boolean(preflight.endsAt && preflight.endsAt <= now)) && preflight.fundedCents >= campaignPoolCents(preflight)) {
    let batch: { scanned: number; approved: number };
    do {
      batch = await evaluateCampaignSubmissionEligibility(campaignId, now);
    } while (batch.scanned >= 500 && batch.approved > 0);
  }

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Campaign" WHERE "id" = ${campaignId} FOR UPDATE`;
    if (!locked.length) return { finalized: false, reason: "NOT_FOUND", campaignId };
    const campaign = await tx.campaign.findUnique({
      where: { id: campaignId },
      select: {
        id: true, title: true, status: true, endsAt: true, finalizedAt: true, finalChecksApprovedAt: true,
        fundedCents: true, budgetCents: true, targetPrizePoolCents: true, finalPoolCents: true,
        paymentModel: true, payPer1kCents: true, platformRateCents: true,
        flatAmountCents: true, flatMinimumViews: true, retainerAmountCents: true, retainerCycleDays: true,
        minimumClipCents: true, maximumClipCents: true, earningsWindowDays: true,
        entryViewsThreshold: true, creatorFeeBps: true, earningPeriodDays: true, holdDays: true,
        brand: { select: { ownerId: true, name: true } },
      },
    });
    if (!campaign) return { finalized: false, reason: "NOT_FOUND", campaignId };
    if (campaign.finalizedAt) return { finalized: false, reason: "ALREADY_FINALIZED", campaignId };
    const now = new Date();
    if (campaign.status !== "COMPLETED" && !(campaign.endsAt && campaign.endsAt <= now)) return { finalized: false, reason: "NOT_DUE", campaignId };
    const poolCents = campaignPoolCents(campaign);
    if (campaign.fundedCents < poolCents) return { finalized: false, reason: "UNFUNDED", campaignId };
    if (!campaign.finalChecksApprovedAt) return { finalized: false, reason: "FINAL_CHECKS_REQUIRED", campaignId };
    const threshold = campaign.entryViewsThreshold || 20_000;
    const submissions = await tx.submission.findMany({
      where: financialCalculationSubmissionFilter(campaignId),
      orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
      select: {
        id: true, userId: true, platform: true, submittedAt: true, approvedAt: true,
        payoutFrozen: true, baselineViews: true,
        snapshots: { orderBy: [{ capturedAt: "desc" }, { id: "desc" }], take: 1, select: { views: true } },
        earning: { select: { status: true, amountCents: true, feeAmountCents: true, settlesAt: true, phase: true, lockedAt: true } },
      },
    });
    const priced = submissions.map((submission) => ({
      id: submission.id,
      userId: submission.userId,
      platform: submission.platform,
      views: submission.snapshots[0]?.views ?? 0,
      baselineViews: submission.baselineViews,
      submittedAt: submission.submittedAt,
      approvedAt: submission.approvedAt,
      payoutFrozen: submission.payoutFrozen,
    }));
    const baseInput = {
      paymentModel: campaign.paymentModel,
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
    };
    const qualification = calculateModelEarnings({ ...baseInput, poolCents, submissions: priced });
    const paidCents = submissions.reduce((sum, submission) => submission.earning?.status === "PAID" ? sum + submission.earning.amountCents : sum, 0);
    const unpaid = priced.filter((submission) => submissions.find((item) => item.id === submission.id)?.earning?.status !== "PAID");
    const allocation = calculateModelEarnings({ ...baseInput, poolCents: Math.max(0, poolCents - paidCents), submissions: unpaid });
    const amountBySubmission = new Map(allocation.bySubmission);
    for (const submission of submissions) {
      if (submission.earning?.status === "PAID") amountBySubmission.set(submission.id, submission.earning.amountCents);
    }
    const distributedCents = [...amountBySubmission.values()].reduce((sum, cents) => sum + cents, 0);
    for (const submission of submissions) {
      if (submission.earning?.status === "PAID") continue;
      const grossCents = amountBySubmission.get(submission.id) ?? 0;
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
        finalizedAt: now,
      });
      const data = {
        amountCents: split.grossCents,
        grossAmountCents: split.grossCents,
        feeAmountCents: split.feeCents,
        feeBpsApplied: campaign.creatorFeeBps,
        eligibleViews: allocation.eligibleViewsBySubmission.get(submission.id) ?? 0,
        qualified: qualification.qualifyingUserIds.has(submission.userId),
        finalized: true,
        phase: timeline.phase,
        roundEndsAt: timeline.roundEndsAt ?? undefined,
        holdUntil: timeline.holdUntil ?? undefined,
        settlesAt: submission.earning?.settlesAt ?? timeline.settlesAt ?? undefined,
        lockedAt: now,
        status: "APPROVED" as const,
        calculatedAt: now,
      };
      await tx.earning.upsert({ where: { submissionId: submission.id }, create: { submissionId: submission.id, ...data }, update: data });
    }
    const byUser = new Map<string, { userId: string; eligibleViews: number; approvedClips: number; amountCents: number }>();
    for (const submission of submissions) {
      const row = byUser.get(submission.userId) ?? { userId: submission.userId, eligibleViews: 0, approvedClips: 0, amountCents: 0 };
      row.eligibleViews += qualification.eligibleViewsBySubmission.get(submission.id) ?? 0;
      row.approvedClips += 1;
      row.amountCents += amountBySubmission.get(submission.id) ?? 0;
      byUser.set(submission.userId, row);
    }
    const entries = [...byUser.values()]
      .map((row) => ({ ...row, qualified: qualification.qualifyingUserIds.has(row.userId) }))
      .sort((a, b) => b.eligibleViews - a.eligibleViews || a.userId.localeCompare(b.userId))
      .map((row, index) => ({ campaignId, userId: row.userId, rank: index + 1, eligibleViews: row.eligibleViews, approvedClips: row.approvedClips, qualified: row.qualified, amountCents: row.amountCents }));
    await tx.campaignLeaderboardEntry.deleteMany({ where: { campaignId } });
    if (entries.length) await tx.campaignLeaderboardEntry.createMany({ data: entries });
    await tx.campaign.update({
      where: { id: campaignId },
      data: { finalizedAt: now, leaderboardLockedAt: now, finalPoolCents: poolCents, distributedCents, qualifiedCreators: qualification.qualifyingUserIds.size, spentCents: distributedCents, status: "COMPLETED" },
    });
    const [members, admins] = await Promise.all([
      tx.campaignMember.findMany({ where: { campaignId, status: { in: ["JOINED", "ACTIVE"] } }, select: { userId: true } }),
      tx.user.findMany({ where: { role: "ADMIN", suspendedAt: null }, select: { id: true } }),
    ]);
    const recipients = [...new Set([campaign.brand.ownerId, ...members.map((member) => member.userId), ...admins.map((admin) => admin.id)].filter((id): id is string => Boolean(id)))];
    if (recipients.length) {
      await tx.notification.createMany({ data: recipients.map((userId) => ({ userId, type: "CAMPAIGN" as const, title: `Campaign finalized: ${campaign.title}`, body: `Final earnings and the leaderboard for ${campaign.brand.name} are now locked.` })) });
    }
    await tx.auditLog.create({ data: { actorId: actorId ?? null, action: "CAMPAIGN_FINALIZED", entityType: "CAMPAIGN", entityId: campaignId, details: { poolCents, paidCents, distributedCents, qualifiedCreators: qualification.qualifyingUserIds.size, finalChecksApprovedAt: campaign.finalChecksApprovedAt.toISOString() } } });
    return { finalized: true, campaignId, distributedCents };
  }, { isolationLevel: "Serializable" });
}
