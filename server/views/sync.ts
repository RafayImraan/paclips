import { prisma } from "@/lib/prisma";
import { recalculateCampaignEarnings } from "@/server/views/earnings";
import { flagViewSpike } from "@/server/views/fraud";
import { viewProvider } from "@/server/views/provider";
import { evaluateSubmissionEligibility } from "@/server/submissions/eligibility";

const HOUR = 60 * 60 * 1000;

export async function runViewSyncBatch(now = new Date()) {
  const due = await prisma.submission.findMany({
    where: { campaign: { finalizedAt: null }, OR: [
      { status: "APPROVED", OR: [{ contentReviewPassedAt: { not: null } }, { contentReviewStatus: "LEGACY" }], nextViewSyncAt: null },
      { status: "APPROVED", OR: [{ contentReviewPassedAt: { not: null } }, { contentReviewStatus: "LEGACY" }], nextViewSyncAt: { lte: now } },
      { status: "PENDING", contentReviewStatus: "PASSED", nextViewSyncAt: null },
      { status: "PENDING", contentReviewStatus: "PASSED", nextViewSyncAt: { lte: now } },
      { status: "REJECTED", appealStatus: "OVERTURNED", contentReviewStatus: "PASSED", nextViewSyncAt: null },
      { status: "REJECTED", appealStatus: "OVERTURNED", contentReviewStatus: "PASSED", nextViewSyncAt: { lte: now } },
    ] },
    orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
    take: 30,
    select: { id: true, url: true, platform: true, campaignId: true, status: true, contentReviewStatus: true, contentReviewPassedAt: true, appealStatus: true, nextViewSyncAt: true, viewSyncFailures: true, campaign: { select: { finalizedAt: true } } },
  });
  const counts = { checked: 0, captured: 0, deferred: 0, failed: 0, eligibilityApproved: 0 };
  for (const item of due) {
    if (item.campaign.finalizedAt) continue;
    const claim = await prisma.submission.updateMany({
      where: {
        id: item.id,
        status: item.status,
        contentReviewStatus: item.contentReviewStatus,
        contentReviewPassedAt: item.contentReviewPassedAt,
        appealStatus: item.appealStatus,
        nextViewSyncAt: item.nextViewSyncAt,
      },
      data: { nextViewSyncAt: new Date(now.getTime() + 15 * 60 * 1000) },
    });
    if (!claim.count) continue;
    const campaign = await prisma.campaign.findUnique({ where: { id: item.campaignId }, select: { finalizedAt: true } });
    if (campaign?.finalizedAt) continue;
    counts.checked += 1;
    try {
      const result = await viewProvider.getViews(item.url, item.platform);
      if (!result.supported) {
        await prisma.submission.update({ where: { id: item.id }, data: { nextViewSyncAt: new Date(now.getTime() + 24 * HOUR) } });
        counts.deferred += 1;
        continue;
      }
      const latest = await prisma.viewSnapshot.findFirst({ where: { submissionId: item.id }, orderBy: [{ capturedAt: "desc" }, { id: "desc" }], select: { views: true } });
      const capturedAt = new Date();
      await prisma.$transaction([
        prisma.viewSnapshot.create({ data: { submissionId: item.id, views: result.views, source: result.source, capturedAt } }),
        prisma.submission.update({ where: { id: item.id }, data: { lastViewSyncAt: capturedAt, nextViewSyncAt: new Date(capturedAt.getTime() + 6 * HOUR), viewSyncFailures: 0 } }),
      ]);
      await flagViewSpike({ submissionId: item.id, previousViews: latest?.views ?? null, currentViews: result.views, capturedAt });
      if (await evaluateSubmissionEligibility(item.id, "VIEW_SYNC")) counts.eligibilityApproved += 1;
      await recalculateCampaignEarnings(item.campaignId);
      counts.captured += 1;
    } catch {
      const failures = item.viewSyncFailures + 1;
      const delay = Math.min(24 * HOUR, Math.max(HOUR, 2 ** Math.min(failures, 5) * HOUR));
      await prisma.submission.updateMany({
        where: { id: item.id, status: item.status, contentReviewStatus: item.contentReviewStatus, contentReviewPassedAt: item.contentReviewPassedAt, appealStatus: item.appealStatus },
        data: { viewSyncFailures: failures, nextViewSyncAt: new Date(now.getTime() + delay) },
      });
      counts.failed += 1;
    }
  }
  return counts;
}
