import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { canonicalizeSocialPost, isSameSocialPost } from "@/lib/social-post-url";
import { accessWindowExpired, accessWindowExpiryStatus } from "./content-review-state";

async function notifyReviewers(
  tx: Prisma.TransactionClient,
  campaign: { id: string; brandId: string; reviewMode: "ADMIN" | "BRAND" },
  title: string,
  body: string,
) {
  const reviewers = campaign.reviewMode === "ADMIN"
    ? await tx.user.findMany({ where: { role: "ADMIN", suspendedAt: null }, select: { id: true } })
    : await tx.user.findMany({
        where: {
          suspendedAt: null,
          OR: [
            { ownedBrands: { some: { id: campaign.brandId } } },
            { brandMemberships: { some: { brandId: campaign.brandId, role: { in: ["ADMIN", "MODERATOR"] } } } },
          ],
        },
        select: { id: true },
      });
  if (reviewers.length) {
    await tx.notification.createMany({ data: reviewers.map((reviewer) => ({ userId: reviewer.id, type: "SUBMISSION" as const, title, body })) });
  }
}

export async function reportPostMadePublic(userId: string, submissionId: string, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    const submission = await tx.submission.findFirst({
      where: { id: submissionId, userId, contentReviewStatus: "NEEDS_PUBLIC_ACCESS" },
      select: { id: true, userId: true, url: true, accessWindowExpiresAt: true, campaign: { select: { id: true, title: true, brandId: true, reviewMode: true } } },
    });
    if (!submission) return false;
    const updated = await tx.submission.updateMany({
      where: { id: submission.id, userId, contentReviewStatus: "NEEDS_PUBLIC_ACCESS" },
      data: { contentReviewStatus: "MANUAL_REVIEW_REQUIRED", creatorReportedPublicAt: now },
    });
    if (!updated.count) return false;

    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "CREATOR_CONTENT_ACCESS_REPORTED",
        entityType: "SUBMISSION",
        entityId: submission.id,
        details: {
          fromContentReviewStatus: "NEEDS_PUBLIC_ACCESS",
          toContentReviewStatus: "MANUAL_REVIEW_REQUIRED",
          url: submission.url,
          reportedAt: now.toISOString(),
          accessWindowExpiresAt: submission.accessWindowExpiresAt?.toISOString() ?? null,
          windowWasExpired: accessWindowExpired("NEEDS_PUBLIC_ACCESS", submission.accessWindowExpiresAt, now),
        },
      },
    });
    await tx.notification.create({
      data: { userId, type: "SUBMISSION", title: "Public access reported", body: `Your update for “${submission.campaign.title}” was recorded. A human reviewer must recheck the post; it has not been automatically approved.` },
    });
    await notifyReviewers(tx, submission.campaign, "Post needs a manual recheck", `The creator reports that a post for “${submission.campaign.title}” is public. Open the URL and decide the content review manually.`);
    return true;
  });
}

export async function reportContentReviewIncident(
  userId: string,
  submissionId: string,
  reason: "INACCESSIBLE" | "MATERIAL_EDIT",
  note: string,
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const submission = await tx.submission.findFirst({
      where: { id: submissionId, userId, contentReviewStatus: "PASSED" },
      select: { id: true, userId: true, url: true, campaign: { select: { id: true, title: true, brandId: true, reviewMode: true } } },
    });
    if (!submission) return false;
    const updated = await tx.submission.updateMany({
      where: { id: submission.id, userId, contentReviewStatus: "PASSED" },
      data: {
        contentReviewStatus: "MANUAL_REVIEW_REQUIRED",
        contentReviewIncidentAt: now,
        contentReviewIncidentNote: note,
      },
    });
    if (!updated.count) return false;

    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: reason === "INACCESSIBLE" ? "CREATOR_CONTENT_ACCESS_LOST_REPORTED" : "CREATOR_CONTENT_EDIT_REPORTED",
        entityType: "SUBMISSION",
        entityId: submission.id,
        details: {
          fromContentReviewStatus: "PASSED",
          toContentReviewStatus: "MANUAL_REVIEW_REQUIRED",
          reason,
          note,
          url: submission.url,
          reportedAt: now.toISOString(),
          previousDecisionRemainsInAudit: true,
        },
      },
    });
    await tx.notification.create({
      data: { userId, type: "SUBMISSION", title: "Content review follow-up recorded", body: `Your report for “${submission.campaign.title}” was recorded. A human reviewer will recheck the post; no earning or payout decision was changed.` },
    });
    await notifyReviewers(tx, submission.campaign, "Content review incident needs a human recheck", `A creator reported an access or material-edit issue for “${submission.campaign.title}”. Review the public post and history manually.`);
    return true;
  });
}

export async function correctSamePostUrl(userId: string, submissionId: string, submittedUrl: string, now = new Date()) {
  const canonical = canonicalizeSocialPost(submittedUrl);
  if (!canonical) return false;
  return prisma.$transaction(async (tx) => {
    const submission = await tx.submission.findFirst({
      where: { id: submissionId, userId, contentReviewStatus: { in: ["NEEDS_PUBLIC_ACCESS", "MANUAL_REVIEW_REQUIRED", "PASSED"] } },
      select: {
        id: true,
        userId: true,
        url: true,
        platform: true,
        contentReviewStatus: true,
        campaign: { select: { id: true, title: true, brandId: true, reviewMode: true, status: true, endsAt: true, finalizedAt: true } },
      },
    });
    if (!submission || submission.platform !== canonical.platform || !isSameSocialPost(submission.url, canonical.canonicalUrl)) return false;
    if (submission.campaign.finalizedAt || submission.campaign.status !== "ACTIVE" || submission.campaign.endsAt && submission.campaign.endsAt <= now) return false;
    const duplicate = await tx.submission.findFirst({ where: { url: canonical.canonicalUrl, id: { not: submission.id } }, select: { id: true } });
    if (duplicate) return false;
    const updated = await tx.submission.updateMany({
      where: { id: submission.id, userId, url: submission.url, contentReviewStatus: submission.contentReviewStatus },
      data: { url: canonical.canonicalUrl, contentReviewStatus: "MANUAL_REVIEW_REQUIRED" },
    });
    if (!updated.count) return false;
    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "CREATOR_SAME_POST_URL_CORRECTED",
        entityType: "SUBMISSION",
        entityId: submission.id,
        details: {
          fromContentReviewStatus: submission.contentReviewStatus,
          toContentReviewStatus: "MANUAL_REVIEW_REQUIRED",
          previousUrl: submission.url,
          correctedUrl: canonical.canonicalUrl,
          correctedAt: now.toISOString(),
          samePostIdentityVerified: true,
        },
      },
    });
    await tx.notification.create({ data: { userId, type: "SUBMISSION", title: "URL correction recorded", body: `Your corrected link for “${submission.campaign.title}” was recorded. A human reviewer must recheck it; content was not automatically passed.` } });
    await notifyReviewers(tx, submission.campaign, "Corrected post URL needs a human recheck", `A creator corrected the public URL for “${submission.campaign.title}”. Verify the same post manually before changing content-review status.`);
    return true;
  });
}

export async function expireDueContentReviewWindows(now = new Date(), batchSize = 100) {
  const due = await prisma.submission.findMany({
    where: { contentReviewStatus: "NEEDS_PUBLIC_ACCESS", accessWindowExpiresAt: { lte: now } },
    orderBy: [{ accessWindowExpiresAt: "asc" }, { id: "asc" }],
    take: batchSize,
    select: {
      id: true,
      userId: true,
      url: true,
      accessWindowExpiresAt: true,
      campaign: { select: { id: true, title: true, brandId: true, reviewMode: true } },
    },
  });
  let transitioned = 0;
  for (const submission of due) {
    const nextStatus = accessWindowExpiryStatus("NEEDS_PUBLIC_ACCESS", submission.accessWindowExpiresAt, now);
    if (!nextStatus) continue;
    const changed = await prisma.$transaction(async (tx) => {
      const updated = await tx.submission.updateMany({
        where: { id: submission.id, contentReviewStatus: "NEEDS_PUBLIC_ACCESS", accessWindowExpiresAt: { lte: now } },
        data: { contentReviewStatus: nextStatus },
      });
      if (!updated.count) return false;
      await tx.auditLog.create({
        data: {
          actorId: null,
          action: "CONTENT_ACCESS_WINDOW_EXPIRED",
          entityType: "SUBMISSION",
          entityId: submission.id,
          details: {
            fromContentReviewStatus: "NEEDS_PUBLIC_ACCESS",
            toContentReviewStatus: nextStatus,
            url: submission.url,
            expiredAt: submission.accessWindowExpiresAt?.toISOString() ?? null,
            processedAt: now.toISOString(),
            automaticReviewDecisionMade: false,
          },
        },
      });
      await tx.notification.create({
        data: { userId: submission.userId, type: "SUBMISSION", title: "Post needs a manual recheck", body: `The public-access response window for “${submission.campaign.title}” ended. This did not automatically pass or reject the post; a human reviewer must decide.` },
      });
      await notifyReviewers(tx, submission.campaign, "Public-access window expired", `“${submission.campaign.title}” is still awaiting a human content-review decision after its public-access window.`);
      return true;
    });
    if (changed) transitioned += 1;
  }
  return { scanned: due.length, transitioned };
}

