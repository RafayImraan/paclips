import { prisma } from "@/lib/prisma";
import { isViewSpike } from "@/server/views/spike";
import { enqueueAgentEvent } from "@/server/agent/webhooks";

const MAX_FLAGS = 30;

export async function flagViewSpike(input: { submissionId: string; previousViews: number | null; currentViews: number; capturedAt: Date; actorId?: string }) {
  const previous = input.previousViews ?? 0;
  if (!isViewSpike(input.previousViews, input.currentViews)) return false;
  const item = await prisma.submission.findUnique({ where: { id: input.submissionId }, select: { flags: true } });
  if (!item) return false;
  const flag = `VIEW_SPIKE: ${previous.toLocaleString()} to ${input.currentViews.toLocaleString()} views on ${input.capturedAt.toISOString()}`;
  if (item.flags.includes(flag)) return false;
  await prisma.$transaction([
    prisma.submission.update({ where: { id: input.submissionId }, data: { flags: [...item.flags, flag].slice(-MAX_FLAGS) } }),
    prisma.auditLog.create({ data: { actorId: input.actorId, action: "VIEW_SPIKE_FLAGGED", entityType: "SUBMISSION", entityId: input.submissionId, details: { previousViews: input.previousViews, currentViews: input.currentViews, automated: !input.actorId } } }),
  ]);
  await enqueueAgentEvent("submission.flagged", { submissionId: input.submissionId, flag, automated: !input.actorId });
  return true;
}
