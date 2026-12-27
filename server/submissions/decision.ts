import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { contentReviewDecisionStatus, CONTENT_REVIEW_ACCESS_WINDOW_MS, type ContentReviewDecision } from "./content-review-state";

export type SubmissionDecisionInput = {
  submissionId: string;
  campaignId: string;
  decision: ContentReviewDecision;
  reason?: string;
  actorId: string | null;
  actorKind: "ADMIN" | "BRAND";
  auditAction: string;
  title: string;
  body: string;
  details?: Prisma.InputJsonValue;
};

export async function persistContentReviewDecision(
  tx: Prisma.TransactionClient,
  input: SubmissionDecisionInput,
  now = new Date(),
) {
  const submission = await tx.submission.findUnique({
    where: { id: input.submissionId },
    select: { id: true, userId: true, contentReviewStatus: true, contentReviewPassedAt: true, url: true },
  });
  if (!submission) return false;

  const nextStatus = contentReviewDecisionStatus(submission.contentReviewStatus, input.decision);
  if (!nextStatus) return false;

  const accessWindowExpiresAt = input.decision === "NEEDS_PUBLIC_ACCESS"
    ? new Date(now.getTime() + CONTENT_REVIEW_ACCESS_WINDOW_MS)
    : undefined;
  const data = input.decision === "NEEDS_PUBLIC_ACCESS"
    ? {
        contentReviewStatus: nextStatus,
        contentReviewNote: input.reason || null,
        contentReviewedAt: now,
        contentReviewedById: input.actorId,
        accessRequestedAt: now,
        accessWindowExpiresAt,
        creatorReportedPublicAt: null,
      }
    : input.decision === "MANUAL_REVIEW_REQUIRED"
      ? {
          contentReviewStatus: nextStatus,
          contentReviewNote: input.reason || null,
          contentReviewedAt: now,
          contentReviewedById: input.actorId,
          contentReviewIncidentAt: now,
          contentReviewIncidentNote: input.reason || null,
        }
      : {
          contentReviewStatus: nextStatus,
          contentReviewNote: input.reason || null,
          contentReviewedAt: now,
          contentReviewedById: input.actorId,
          ...(input.decision === "PASSED" ? { contentReviewPassedAt: submission.contentReviewPassedAt ?? now } : {}),
        };

  const updated = await tx.submission.updateMany({
    where: { id: submission.id, contentReviewStatus: submission.contentReviewStatus },
    data,
  });
  if (!updated.count) return false;

  await tx.auditLog.create({
    data: {
      actorId: input.actorId,
      action: input.auditAction,
      entityType: "SUBMISSION",
      entityId: submission.id,
      details: {
        ...(input.details && typeof input.details === "object" && !Array.isArray(input.details) ? input.details : {}),
        actorKind: input.actorKind,
        fromContentReviewStatus: submission.contentReviewStatus,
        toContentReviewStatus: nextStatus,
        note: input.reason || null,
        url: submission.url,
        ...(accessWindowExpiresAt ? { accessWindowExpiresAt: accessWindowExpiresAt.toISOString() } : {}),
      },
    },
  });
  await tx.notification.create({
    data: { userId: submission.userId, type: "SUBMISSION", title: input.title, body: input.body },
  });
  return true;
}

export async function applyContentReviewDecision(input: SubmissionDecisionInput) {
  return prisma.$transaction((tx) => persistContentReviewDecision(tx, input));
}

export type ContentReviewAppealInput = {
  submissionId: string;
  decision: "UPHELD" | "OVERTURNED";
  note: string;
  actorId: string;
};

export async function persistContentReviewAppeal(
  tx: Prisma.TransactionClient,
  input: ContentReviewAppealInput,
  now = new Date(),
) {
  const submission = await tx.submission.findFirst({
    where: {
      id: input.submissionId,
      appealStatus: "PENDING",
      OR: [{ contentReviewStatus: "REJECTED" }, { contentReviewStatus: "LEGACY", status: "REJECTED" }],
    },
    select: { id: true, userId: true, status: true, contentReviewStatus: true, contentReviewPassedAt: true, campaign: { select: { title: true } } },
  });
  if (!submission) return false;
  const overturned = input.decision === "OVERTURNED";
  const where = submission.contentReviewStatus === "LEGACY"
    ? { id: submission.id, appealStatus: "PENDING" as const, contentReviewStatus: "LEGACY" as const, status: "REJECTED" as const }
    : { id: submission.id, appealStatus: "PENDING" as const, contentReviewStatus: "REJECTED" as const };
  const updated = await tx.submission.updateMany({
    where,
    data: {
      appealStatus: input.decision,
      contentReviewStatus: overturned ? "PASSED" : "REJECTED",
      contentReviewNote: input.note,
      contentReviewedAt: now,
      contentReviewedById: input.actorId,
      ...(overturned ? { contentReviewPassedAt: submission.contentReviewPassedAt ?? now } : {}),
    },
  });
  if (!updated.count) return false;
  await tx.auditLog.create({
    data: {
      actorId: input.actorId,
      action: `ADMIN_CONTENT_REVIEW_APPEAL_${input.decision}`,
      entityType: "SUBMISSION",
      entityId: submission.id,
      details: {
        fromContentReviewStatus: submission.contentReviewStatus,
        toContentReviewStatus: overturned ? "PASSED" : "REJECTED",
        appealDecision: input.decision,
        note: input.note,
        submissionStatusUnchanged: submission.status,
      },
    },
  });
  await tx.notification.create({
    data: {
      userId: submission.userId,
      type: "SUBMISSION",
      title: overturned ? "Content-review appeal accepted" : "Content-review appeal upheld",
      body: overturned
        ? `A human reviewer accepted the content appeal for “${submission.campaign.title}”. Eligibility, earnings and payout remain separate.`
        : `Your content-review appeal for “${submission.campaign.title}” was reviewed. The content decision stands; financial state was not changed.`,
    },
  });
  return true;
}

export async function applyContentReviewAppeal(input: ContentReviewAppealInput) {
  return prisma.$transaction((tx) => persistContentReviewAppeal(tx, input));
}
