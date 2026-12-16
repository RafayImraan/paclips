import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { enqueueAgentEvent } from "@/server/agent/webhooks";
import { sendMail } from "@/server/leads/mailer";
import { recalculateCampaignEarnings } from "@/server/views/earnings";

export type SubmissionDecisionInput = {
  submissionId: string;
  campaignId: string;
  decision: "APPROVED" | "REJECTED";
  reason?: string;
  actorId: string | null;
  actorKind: "ADMIN" | "BRAND" | "AUTO";
  auditAction: string;
  title: string;
  body: string;
  details?: Prisma.InputJsonValue;
};

export async function applySubmissionDecision(input: SubmissionDecisionInput) {
  const submission = await prisma.submission.findUnique({
    where: { id: input.submissionId },
    select: { userId: true, user: { select: { email: true } } },
  });
  if (!submission) return false;
  const changed = await prisma.submission.updateMany({
    where: { id: input.submissionId, status: "PENDING" },
    data: { status: input.decision, rejectionReason: input.decision === "REJECTED" ? input.reason ?? null : null },
  });
  if (!changed.count) return false;
  await prisma.auditLog.create({
    data: { actorId: input.actorId, action: input.auditAction, entityType: "SUBMISSION", entityId: input.submissionId, details: input.details },
  });
  await prisma.notification.create({
    data: { userId: submission.userId, type: "SUBMISSION", title: input.title, body: input.body },
  });
  await recalculateCampaignEarnings(input.campaignId);
  await enqueueAgentEvent(input.decision === "APPROVED" ? "submission.approved" : "submission.rejected", {
    submissionId: input.submissionId,
    campaignId: input.campaignId,
    automated: input.actorKind === "AUTO",
    actorKind: input.actorKind,
    reason: input.reason ?? null,
  });
  if (submission.user.email) {
    await sendMail({ to: submission.user.email, subject: `PACLIPS: ${input.title}`, text: input.body }).catch(() => ({ status: "failed" as const }));
  }
  return true;
}
