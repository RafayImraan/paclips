import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { syncPartnerSubmissionSnapshot } from "@/server/partner-campaigns/google-sheet-sync";

const reviewSchema = z.object({
  submissionId: z.string().trim().min(1).max(64),
  status: z.enum(["FORWARDED", "SOURCE_APPROVED", "SOURCE_REJECTED", "ON_HOLD"]),
  sourceSubmissionId: z.string().trim().max(160).optional().default(""),
  reviewerNote: z.string().trim().max(1000).optional().default(""),
});

function isAuthorized(provided: string | null) {
  const expected = env.GOOGLE_SHEETS_REVIEW_SECRET;
  if (!provided || !expected) return false;
  const suppliedBytes = Buffer.from(provided);
  const expectedBytes = Buffer.from(expected);
  return suppliedBytes.length === expectedBytes.length && timingSafeEqual(suppliedBytes, expectedBytes);
}

function transitionAllowed(current: string, next: string) {
  const transitions: Record<string, string[]> = {
    RECEIVED: ["FORWARDED", "ON_HOLD"],
    ON_HOLD: ["FORWARDED", "SOURCE_APPROVED", "SOURCE_REJECTED"],
    FORWARDED: ["SOURCE_APPROVED", "SOURCE_REJECTED", "ON_HOLD"],
  };
  return transitions[current]?.includes(next) ?? false;
}

export async function POST(request: Request) {
  if (!isAuthorized(request.headers.get("x-paclips-review-secret"))) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 16_000) return NextResponse.json({ error: "Payload too large." }, { status: 413 });

  let payload: unknown;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, "utf8") > 16_000) return NextResponse.json({ error: "Payload too large." }, { status: 413 });
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Invalid review update." }, { status: 400 });
  const submission = await prisma.partnerSubmission.findUnique({
    where: { id: parsed.data.submissionId },
    select: { id: true, status: true, partnerCampaignId: true, userId: true, partnerCampaign: { select: { localTitle: true } } },
  });
  if (!submission) return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  if (submission.status === parsed.data.status) return NextResponse.json({ ok: true, unchanged: true });
  if (!transitionAllowed(submission.status, parsed.data.status)) {
    return NextResponse.json({ error: "That status change is not allowed from the current status.", currentStatus: submission.status }, { status: 409 });
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.partnerSubmission.update({
      where: { id: submission.id },
      data: {
        status: parsed.data.status,
        sourceSubmissionId: parsed.data.sourceSubmissionId || undefined,
        reviewerNote: parsed.data.reviewerNote || null,
        forwardedAt: parsed.data.status === "FORWARDED" ? now : undefined,
      },
    });
    await tx.auditLog.create({
      data: {
        action: `SHEETS_PARTNER_SUBMISSION_${parsed.data.status}`,
        entityType: "PARTNER_SUBMISSION",
        entityId: submission.id,
        details: {
          source: "GOOGLE_SHEETS_REVIEW",
          previousStatus: submission.status,
          sourceSubmissionIdRecorded: Boolean(parsed.data.sourceSubmissionId),
          noteProvided: Boolean(parsed.data.reviewerNote),
        },
      },
    });
    const finalDecision = parsed.data.status === "SOURCE_APPROVED" || parsed.data.status === "SOURCE_REJECTED";
    const statusCopy: Record<string, { title: string; body: string }> = {
      FORWARDED: { title: "Your clip was forwarded", body: `Your clip for “${submission.partnerCampaign.localTitle ?? "PACLIPS campaign"}” was sent for campaign review.` },
      SOURCE_APPROVED: { title: "Your clip was approved", body: `Your clip for “${submission.partnerCampaign.localTitle ?? "PACLIPS campaign"}” received its final campaign approval. Payout becomes available after campaign funds clear.` },
      SOURCE_REJECTED: { title: "Your clip was not approved", body: parsed.data.reviewerNote || `Your clip for “${submission.partnerCampaign.localTitle ?? "PACLIPS campaign"}” was not approved.` },
      ON_HOLD: { title: "Your clip is on hold", body: parsed.data.reviewerNote || `Your clip for “${submission.partnerCampaign.localTitle ?? "PACLIPS campaign"}” needs more review.` },
    };
    const copy = statusCopy[parsed.data.status];
    if (copy && (finalDecision || parsed.data.status === "ON_HOLD" || parsed.data.status === "FORWARDED")) {
      await tx.notification.create({
        data: { userId: submission.userId, type: "SUBMISSION", title: copy.title, body: copy.body },
      });
    }
  });

  const sheetSynced = await syncPartnerSubmissionSnapshot(submission.id);
  revalidatePath("/dashboard");
  revalidatePath("/admin/partner-campaigns");
  revalidatePath(`/campaigns/${submission.partnerCampaignId}`);
  revalidatePath(`/partner-campaigns/${submission.partnerCampaignId}`);
  return NextResponse.json({ ok: true, status: parsed.data.status, sheetSynced });
}
