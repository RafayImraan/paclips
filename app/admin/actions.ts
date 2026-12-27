"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/authz";
import { campaignPoolCents, isCampaignReadyForCreators } from "@/lib/campaign-economics";
import { prisma } from "@/lib/prisma";
import { formatPkr } from "@/lib/money";
import { finalizeCampaign } from "@/server/campaigns/finalize";
import { campaignDeadlineExtension } from "@/server/campaigns/deadline-policy";
import { recalculateCampaignEarnings } from "@/server/views/earnings";
import { flagViewSpike } from "@/server/views/fraud";
import { enqueueAgentEvent } from "@/server/agent/webhooks";
import { applyContentReviewAppeal, applyContentReviewDecision } from "@/server/submissions/decision";
import { evaluateSubmissionEligibility } from "@/server/submissions/eligibility";
import { sendMail } from "@/server/leads/mailer";
import { rejectionReasonMatchesBrief } from "@/lib/campaign-rules";
import { debitPayoutWallet, releasePayoutWallet } from "@/server/wallet/wallet";

const idSchema = z.string().trim().min(1).max(40);
const shortNote = z.string().trim().max(500).optional().default("");
const fundingTarget = (campaign: { targetPrizePoolCents: number; budgetCents: number }) => campaignPoolCents(campaign);

export async function reviewBrand(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ brandId: idSchema, decision: z.enum(["APPROVE", "REJECT"]), reason: z.string().trim().max(1000).optional().default("") }).safeParse({ brandId: formData.get("brandId"), decision: formData.get("decision"), reason: formData.get("reason") ?? "" });
  if (!parsed.success || parsed.data.decision === "REJECT" && parsed.data.reason.length < 3) return;
  const approved = parsed.data.decision === "APPROVE";
  const now = new Date();
  const changed = await prisma.brand.updateMany({
    where: { id: parsed.data.brandId, verified: false },
    data: { verified: approved, rejectionReason: approved ? null : parsed.data.reason, reviewedAt: now, reviewedById: admin.id },
  });
  if (!changed.count) return;
  await prisma.auditLog.create({
    data: { actorId: admin.id, action: approved ? "ADMIN_BRAND_APPROVED" : "ADMIN_BRAND_REJECTED", entityType: "BRAND", entityId: parsed.data.brandId, details: approved ? undefined : { reason: parsed.data.reason } },
  });
  revalidatePath("/admin"); revalidatePath("/admin/approvals"); revalidatePath("/admin/users");
}

export async function reviewCampaign(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ campaignId: idSchema, decision: z.enum(["APPROVE", "REJECT"]), termsReviewed: z.literal("yes").optional() }).safeParse({ campaignId: formData.get("campaignId"), decision: formData.get("decision"), termsReviewed: formData.get("termsReviewed") ?? undefined });
  if (!parsed.success) return;
  const campaign = await prisma.campaign.findFirst({ where: { id: parsed.data.campaignId, status: "PENDING_REVIEW" }, select: { id: true, title: true, targetPrizePoolCents: true, budgetCents: true, fundedCents: true, fundingConfirmedAt: true, brand: { select: { verified: true, ownerId: true } } } });
  if (!campaign) return;
  const approved = parsed.data.decision === "APPROVE";
  const requiredCents = fundingTarget(campaign);
  if (approved && (!campaign.brand.verified || parsed.data.termsReviewed !== "yes" || !campaign.fundingConfirmedAt || campaign.fundedCents < requiredCents)) return;
  const now = new Date();
  const status = approved ? "ACTIVE" : "REJECTED";
  const title = approved ? "Campaign approved" : "Campaign needs changes";
  const body = approved ? `“${campaign.title}” was approved and is live after full brief review and confirmed funding of ${formatPkr(campaign.fundedCents)} toward the ${formatPkr(requiredCents)} prize pool.` : `“${campaign.title}” was not approved. Contact PACLIPS for review details.`;
  const changed = await prisma.$transaction(async (tx) => {
    const moved = await tx.campaign.updateMany({ where: { id: campaign.id, status: "PENDING_REVIEW" }, data: { status, ...(approved ? { termsReviewedAt: now, termsReviewedById: admin.id } : {}) } });
    if (!moved.count) return false;
    await tx.auditLog.create({ data: { actorId: admin.id, action: approved ? "ADMIN_CAMPAIGN_APPROVED" : "ADMIN_CAMPAIGN_REJECTED", entityType: "CAMPAIGN", entityId: campaign.id, details: approved ? { termsReviewed: true, fundedCents: campaign.fundedCents, requiredCents } : undefined } });
    if (campaign.brand.ownerId) await tx.notification.create({ data: { userId: campaign.brand.ownerId, type: "CAMPAIGN", title, body } });
    return true;
  });
  if (!changed) return;
  if (campaign.brand.ownerId) {
    const owner = await prisma.user.findUnique({ where: { id: campaign.brand.ownerId }, select: { email: true } });
    if (owner?.email) await sendMail({ to: owner.email, subject: `PACLIPS: ${title}`, text: body }).catch(() => ({ status: "failed" as const }));
  }
  revalidatePath("/admin"); revalidatePath("/admin/approvals"); revalidatePath("/admin/campaigns"); revalidatePath("/campaigns");
}

export async function approveFinalChecks(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ campaignId: idSchema }).safeParse({ campaignId: formData.get("campaignId") });
  if (!parsed.success) return;
  const campaign = await prisma.campaign.findFirst({
    where: { id: parsed.data.campaignId, finalChecksApprovedAt: null, finalizedAt: null },
    select: { id: true, title: true, status: true, endsAt: true, targetPrizePoolCents: true, budgetCents: true, fundedCents: true, fundingConfirmedAt: true, termsReviewedAt: true, brand: { select: { verified: true } } },
  });
  if (!campaign || !["ACTIVE", "PAUSED", "COMPLETED"].includes(campaign.status)) return;
  const due = campaign.status === "COMPLETED" || Boolean(campaign.endsAt && campaign.endsAt <= new Date());
  const requiredCents = fundingTarget(campaign);
  if (!due || !campaign.brand.verified || !campaign.termsReviewedAt || !campaign.fundingConfirmedAt || campaign.fundedCents < requiredCents) return;
  const now = new Date();
  const changed = await prisma.campaign.updateMany({ where: { id: campaign.id, finalChecksApprovedAt: null, finalizedAt: null }, data: { finalChecksApprovedAt: now, finalChecksApprovedById: admin.id } });
  if (!changed.count) return;
  await finalizeCampaign(campaign.id, admin.id);
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_CAMPAIGN_FINAL_CHECKS_APPROVED", entityType: "CAMPAIGN", entityId: campaign.id, details: { fundedCents: campaign.fundedCents, requiredCents } } });
  revalidatePath("/admin"); revalidatePath("/admin/approvals"); revalidatePath("/admin/campaigns"); revalidatePath("/campaigns"); revalidatePath("/dashboard");
}

export async function changeCampaignAdminState(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ campaignId: idSchema, action: z.enum(["PAUSE", "RESUME", "COMPLETE"]), reason: z.string().trim().min(3).max(500) }).safeParse({ campaignId: formData.get("campaignId"), action: formData.get("action"), reason: formData.get("reason") });
  if (!parsed.success) return;
  const campaign = await prisma.campaign.findUnique({ where: { id: parsed.data.campaignId }, select: { id: true, title: true, status: true, spentCents: true, budgetCents: true, targetPrizePoolCents: true, fundedCents: true, fundingConfirmedAt: true, termsReviewedAt: true, endsAt: true, brandId: true } });
  if (!campaign) return;
  const poolCents = campaignPoolCents(campaign);
  const status = parsed.data.action === "PAUSE" && campaign.status === "ACTIVE" ? "PAUSED" : parsed.data.action === "RESUME" && campaign.status === "PAUSED" && isCampaignReadyForCreators(campaign) && (poolCents <= 0 || campaign.spentCents < poolCents) && (!campaign.endsAt || campaign.endsAt > new Date()) ? "ACTIVE" : parsed.data.action === "COMPLETE" && ["ACTIVE", "PAUSED"].includes(campaign.status) ? "COMPLETED" : null;
  if (!status) return;
  const changed = await prisma.$transaction(async (tx) => {
    const moved = await tx.campaign.updateMany({ where: { id: campaign.id, status: campaign.status }, data: { status } });
    if (!moved.count) return false;
    await tx.auditLog.create({ data: { actorId: admin.id, action: `ADMIN_CAMPAIGN_${status}`, entityType: "CAMPAIGN", entityId: campaign.id, details: { reason: parsed.data.reason } } });
    if (status === "COMPLETED") {
      const type = poolCents > 0 && campaign.spentCents >= poolCents ? "EXHAUSTED" : "ENDED";
      const milestone = await tx.campaignMilestone.createMany({ data: [{ campaignId: campaign.id, type }], skipDuplicates: true });
      if (milestone.count) {
        const [brand, members] = await Promise.all([tx.brand.findUnique({ where: { id: campaign.brandId }, select: { ownerId: true } }), tx.campaignMember.findMany({ where: { campaignId: campaign.id, status: { in: ["JOINED", "ACTIVE"] } }, select: { userId: true } })]);
        const recipients = [...new Set([brand?.ownerId, ...members.map((member) => member.userId)].filter((id): id is string => Boolean(id)))];
        if (recipients.length) await tx.notification.createMany({ data: recipients.map((userId) => ({ userId, type: "CAMPAIGN" as const, title: `Campaign completed: ${campaign.title}`, body: `An administrator completed this campaign. Reason: ${parsed.data.reason}` })) });
      }
    }
    return true;
  });
  if (!changed) return;
  revalidatePath("/admin/campaigns"); revalidatePath("/admin"); revalidatePath("/campaigns"); revalidatePath("/brand"); revalidatePath("/dashboard");
}

export async function extendCampaignDeadline(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({
    campaignId: idSchema,
    newEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reason: z.string().trim().min(10).max(500),
  }).safeParse({ campaignId: formData.get("campaignId"), newEndDate: formData.get("newEndDate"), reason: formData.get("reason") });
  if (!parsed.success) return;
  const newEndsAt = new Date(`${parsed.data.newEndDate}T23:59:59.999Z`);
  const now = new Date();
  if (!Number.isFinite(newEndsAt.getTime()) || newEndsAt <= now) return;
  const campaign = await prisma.campaign.findUnique({
    where: { id: parsed.data.campaignId },
    select: { id: true, title: true, status: true, endsAt: true, finalizedAt: true, finalChecksApprovedAt: true, spentCents: true, budgetCents: true, targetPrizePoolCents: true, fundedCents: true, fundingConfirmedAt: true, termsReviewedAt: true, brandId: true, budgetPausedByOverdue: true },
  });
  if (!campaign) return;
  const poolCents = campaignPoolCents(campaign);
  const extension = campaignDeadlineExtension({
    status: campaign.status as "ACTIVE" | "PAUSED" | "COMPLETED",
    endsAt: campaign.endsAt,
    finalChecksApprovedAt: campaign.finalChecksApprovedAt,
    finalizedAt: campaign.finalizedAt,
    newEndsAt,
    now,
    fullyFunded: isCampaignReadyForCreators(campaign),
    budgetPausedByOverdue: campaign.budgetPausedByOverdue,
    remainingBudget: poolCents <= 0 || campaign.spentCents < poolCents,
  });
  if (!extension) return;
  const nextStatus = extension.status;
  const changed = await prisma.$transaction(async (tx) => {
    const updated = await tx.campaign.updateMany({
      where: { id: campaign.id, status: campaign.status, endsAt: campaign.endsAt, finalizedAt: null, finalChecksApprovedAt: null },
      data: { endsAt: newEndsAt, status: nextStatus },
    });
    if (!updated.count) return false;
    await tx.auditLog.create({
      data: { actorId: admin.id, action: "ADMIN_CAMPAIGN_DEADLINE_EXTENDED", entityType: "CAMPAIGN", entityId: campaign.id, details: { oldEndsAt: campaign.endsAt?.toISOString() ?? null, newEndsAt: newEndsAt.toISOString(), reason: parsed.data.reason, reopened: extension.reopened } },
    });
    const [brand, members] = await Promise.all([
      tx.brand.findUnique({ where: { id: campaign.brandId }, select: { ownerId: true } }),
      tx.campaignMember.findMany({ where: { campaignId: campaign.id, status: { in: ["JOINED", "ACTIVE"] } }, select: { userId: true } }),
    ]);
    const recipients = [...new Set([brand?.ownerId, ...members.map((member) => member.userId)].filter((id): id is string => Boolean(id)))];
    if (recipients.length) await tx.notification.createMany({ data: recipients.map((userId) => ({ userId, type: "CAMPAIGN" as const, title: `Campaign deadline extended: ${campaign.title}`, body: `An administrator extended the submission deadline to ${newEndsAt.toISOString()}. Reason: ${parsed.data.reason}` })) });
    return true;
  });
  if (!changed) return;
  revalidatePath("/admin/campaigns");
  revalidatePath("/admin");
  revalidatePath("/campaigns");
  revalidatePath("/brand");
  revalidatePath("/dashboard");
}

export async function processFundingRequest(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ requestId: idSchema, decision: z.enum(["RECEIVED", "REJECTED"]), reference: z.string().trim().max(120).optional().default(""), note: shortNote }).safeParse({ requestId: formData.get("requestId"), decision: formData.get("decision"), reference: formData.get("reference") ?? "", note: formData.get("note") ?? "" });
  if (!parsed.success) return;
  const sideEffects: { brandId?: string; title?: string; body?: string } = {};
  try {
    await prisma.$transaction(async (tx) => {
      const request = await tx.fundingRequest.findUnique({ where: { id: parsed.data.requestId }, select: { id: true, brandId: true, campaignId: true, amountCents: true, status: true } });
      if (!request || request.status !== "REQUESTED") return;
      if (parsed.data.decision === "REJECTED") {
        const changed = await tx.fundingRequest.updateMany({ where: { id: request.id, status: "REQUESTED" }, data: { status: "REJECTED", adminNote: parsed.data.note || null, processedAt: new Date() } });
        if (changed.count !== 1) throw new Error("Funding request already processed.");
      } else {
        const changed = await tx.fundingRequest.updateMany({ where: { id: request.id, status: "REQUESTED" }, data: { status: "RECEIVED", reference: parsed.data.reference || null, adminNote: parsed.data.note || null, processedAt: new Date() } });
        if (changed.count !== 1) throw new Error("Funding request already processed.");
        let feeCents = 0;
        if (request.campaignId) {
          const linked = await tx.campaign.findFirst({ where: { id: request.campaignId, brandId: request.brandId }, select: { id: true, platformFeeBps: true } });
          if (!linked) throw new Error("Linked campaign is unavailable.");
          feeCents = Math.round(request.amountCents * linked.platformFeeBps / 10_000);
          const campaign = await tx.campaign.updateMany({ where: { id: linked.id, brandId: request.brandId }, data: { budgetCents: { increment: request.amountCents - feeCents }, fundedCents: { increment: request.amountCents - feeCents }, platformFeeCents: { increment: feeCents }, fundingConfirmedAt: new Date() } });
          if (campaign.count !== 1) throw new Error("Linked campaign is unavailable.");
        }
        await tx.transaction.create({ data: { brandId: request.brandId, fundingRequestId: request.id, type: "BRAND_FUNDING", amountCents: request.amountCents, provider: "MANUAL_BANK_TRANSFER", reference: parsed.data.reference || null } });
        if (feeCents) await tx.transaction.create({ data: { brandId: request.brandId, type: "PLATFORM_FEE", amountCents: feeCents, provider: "INTERNAL_LEDGER", reference: `Funding request ${request.id}` } });
      }
      await tx.auditLog.create({ data: { actorId: admin.id, action: parsed.data.decision === "RECEIVED" ? "ADMIN_FUNDING_CONFIRMED" : "ADMIN_FUNDING_REJECTED", entityType: "FUNDING_REQUEST", entityId: request.id, details: { campaignId: request.campaignId, amountCents: request.amountCents, noteProvided: Boolean(parsed.data.note) } } });
      const title = parsed.data.decision === "RECEIVED" ? "Funding confirmed" : "Funding request rejected";
      const body = parsed.data.decision === "RECEIVED" ? `PACLIPS confirmed receipt of ${formatPkr(request.amountCents)}. ${request.campaignId ? "The linked campaign prize pool funding has been updated." : "The funds are available for campaign planning."}` : `Your ${formatPkr(request.amountCents)} funding request was rejected. ${parsed.data.note}`;
      const brand = await tx.brand.findUnique({ where: { id: request.brandId }, select: { ownerId: true } });
      if (brand?.ownerId) {
        sideEffects.brandId = request.brandId;
        sideEffects.title = title;
        sideEffects.body = body;
        await tx.notification.create({ data: { userId: brand.ownerId, type: "GENERAL", title, body } });
      }
    });
  } catch {
    return;
  }
  if (sideEffects.brandId && sideEffects.title && sideEffects.body) {
    const brand = await prisma.brand.findUnique({ where: { id: sideEffects.brandId }, select: { owner: { select: { email: true } } } });
    if (brand?.owner?.email) await sendMail({ to: brand.owner.email, subject: `PACLIPS: ${sideEffects.title}`, text: sideEffects.body }).catch(() => ({ status: "failed" as const }));
  }
  revalidatePath("/admin"); revalidatePath("/admin/approvals"); revalidatePath("/admin/payouts"); revalidatePath("/brand"); revalidatePath("/brand/billing");
}

export async function reviewSubmission(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ submissionId: idSchema, decision: z.enum(["APPROVE", "REJECT", "CHANGES_REQUESTED", "NEEDS_PUBLIC_ACCESS", "MANUAL_REVIEW_REQUIRED", "FLAG"]), reason: z.string().trim().max(500).optional().default("") }).safeParse({ submissionId: formData.get("submissionId"), decision: formData.get("decision"), reason: formData.get("reason") ?? "" });
  if (!parsed.success || parsed.data.decision !== "APPROVE" && parsed.data.reason.length < 3) return;
  const item = await prisma.submission.findUnique({ where: { id: parsed.data.submissionId }, select: { id: true, userId: true, contentReviewStatus: true, flags: true, campaignId: true, campaign: { select: { title: true, brief: true, rules: true, reviewMode: true } } } });
  if (!item) return;
  if (parsed.data.decision !== "FLAG" && item.campaign.reviewMode !== "ADMIN") return;
  if (parsed.data.decision === "REJECT" && !rejectionReasonMatchesBrief(item.campaign.brief, item.campaign.rules, parsed.data.reason)) return;
  if (parsed.data.decision === "FLAG") {
    const flag = `ADMIN_REVIEW: ${parsed.data.reason.slice(0, 450)}`;
    await prisma.$transaction([
      prisma.submission.update({ where: { id: item.id }, data: { flags: item.flags.includes(flag) ? item.flags : [...item.flags, flag], payoutFrozen: true } }),
      prisma.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_SUBMISSION_FLAGGED", entityType: "SUBMISSION", entityId: item.id, details: { reason: parsed.data.reason } } }),
    ]);
    await enqueueAgentEvent("submission.flagged", { submissionId: item.id, flag, automated: false });
  } else {
    const decision = parsed.data.decision === "APPROVE" ? "PASSED" : parsed.data.decision === "REJECT" ? "REJECTED" : parsed.data.decision;
    const title = decision === "PASSED" ? "Content review passed" : decision === "NEEDS_PUBLIC_ACCESS" ? "Public access needed" : decision === "MANUAL_REVIEW_REQUIRED" ? "Manual content recheck required" : decision === "CHANGES_REQUESTED" ? "Content changes requested" : "Content review rejected";
    const body = decision === "PASSED"
      ? `A human reviewer accepted the content of your post for “${item.campaign.title}”. This is only a content-review decision; eligibility, earnings, and payout are handled separately.`
      : decision === "NEEDS_PUBLIC_ACCESS"
        ? `A reviewer could not access your post for “${item.campaign.title}”. Make the same post public, then tell PACLIPS within 48 hours. Public access alone does not approve the content.`
        : decision === "MANUAL_REVIEW_REQUIRED"
          ? `A reviewer requested a manual recheck for “${item.campaign.title}”. No financial state was changed.`
          : decision === "CHANGES_REQUESTED"
            ? `A reviewer requested changes to your post for “${item.campaign.title}”. ${parsed.data.reason}`
            : `A reviewer rejected the content for “${item.campaign.title}”. ${parsed.data.reason}`;
    await applyContentReviewDecision({
      submissionId: item.id,
      campaignId: item.campaignId,
      decision,
      reason: parsed.data.reason || undefined,
      actorId: admin.id,
      actorKind: "ADMIN",
      auditAction: `ADMIN_CONTENT_REVIEW_${decision}`,
      title,
      body,
      details: parsed.data.reason ? { reason: parsed.data.reason } : undefined,
    });
  }
  revalidatePath("/admin"); revalidatePath("/admin/submissions"); revalidatePath("/dashboard"); revalidatePath("/brand");
}

export async function setSubmissionFreeze(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ submissionId: idSchema, frozen: z.enum(["true", "false"]), note: z.string().trim().max(500).optional().default("") }).safeParse({ submissionId: formData.get("submissionId"), frozen: formData.get("frozen"), note: formData.get("note") ?? "" });
  if (!parsed.success || parsed.data.frozen === "true" && parsed.data.note.length < 3) return;
  const item = await prisma.submission.findUnique({ where: { id: parsed.data.submissionId }, select: { id: true, campaignId: true, flags: true, payoutFrozen: true } });
  if (!item) return;
  const frozen = parsed.data.frozen === "true";
  await prisma.$transaction(async (tx) => {
    await tx.submission.update({ where: { id: item.id }, data: { payoutFrozen: frozen } });
    await tx.auditLog.create({ data: { actorId: admin.id, action: frozen ? "ADMIN_PAYOUT_FROZEN" : "ADMIN_PAYOUT_UNFROZEN", entityType: "SUBMISSION", entityId: item.id, details: { note: parsed.data.note || null } } });
  });
  await recalculateCampaignEarnings(item.campaignId);
  revalidatePath("/admin/submissions");
  revalidatePath("/dashboard");
}

export async function rejectAndBanCreator(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ submissionId: idSchema, reason: z.string().trim().min(10).max(500) }).safeParse({ submissionId: formData.get("submissionId"), reason: formData.get("reason") });
  if (!parsed.success) return;
  const now = new Date();
  const outcome = await prisma.$transaction(async (tx) => {
    const submission = await tx.submission.findUnique({
      where: { id: parsed.data.submissionId },
      select: { id: true, userId: true, campaignId: true, status: true, earning: { select: { id: true, amountCents: true, settlesAt: true, status: true, payoutAllocations: { where: { payout: { status: { in: ["REQUESTED", "APPROVED", "PAID"] } } }, select: { id: true } } } }, campaign: { select: { brandId: true, title: true } } },
    });
    if (!submission || submission.status !== "APPROVED" || !submission.earning || submission.earning.status === "PAID" || submission.earning.settlesAt && submission.earning.settlesAt <= now || submission.earning.payoutAllocations.length) return null;
    await tx.submission.update({ where: { id: submission.id }, data: { status: "REJECTED", rejectionReason: parsed.data.reason, payoutFrozen: true, flags: { push: `BANNED_BY_BRAND: ${parsed.data.reason.slice(0, 400)}` } } });
    await tx.earning.update({ where: { id: submission.earning.id }, data: { amountCents: 0, grossAmountCents: 0, feeAmountCents: 0, status: "PENDING", reversedAt: now, phase: "QUEUED" } });
    await tx.brandBan.upsert({ where: { brandId_userId: { brandId: submission.campaign.brandId, userId: submission.userId } }, create: { brandId: submission.campaign.brandId, userId: submission.userId, reason: parsed.data.reason, createdById: admin.id }, update: { active: true, reason: parsed.data.reason, createdById: admin.id } });
    await tx.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_CREATOR_BANNED_FROM_BRAND", entityType: "CREATOR", entityId: submission.userId, details: { submissionId: submission.id, brandId: submission.campaign.brandId, reason: parsed.data.reason } } });
    await tx.notification.create({ data: { userId: submission.userId, type: "SUBMISSION", title: "Removed from a brand campaign", body: `Your post for “${submission.campaign.title}” was rejected and you were removed from this brand’s campaigns. Reason: ${parsed.data.reason}` } });
    return submission.campaignId;
  });
  if (!outcome) return;
  await recalculateCampaignEarnings(outcome);
  revalidatePath("/admin/submissions");
  revalidatePath("/dashboard");
  revalidatePath("/brand");
}

export async function reviewDraft(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({
    draftId: idSchema,
    decision: z.enum(["APPROVE", "NEEDS_CHANGES", "REJECTED"]),
    note: z.string().trim().max(500).optional().default(""),
  }).safeParse({ draftId: formData.get("draftId"), decision: formData.get("decision"), note: formData.get("note") ?? "" });
  if (!parsed.success || parsed.data.decision !== "APPROVE" && parsed.data.note.length < 3) return;
  const draft = await prisma.draftSubmission.findUnique({
    where: { id: parsed.data.draftId },
    select: { id: true, userId: true, status: true, version: true, campaign: { select: { title: true } } },
  });
  if (!draft || !["PENDING", "NEEDS_CHANGES"].includes(draft.status)) return;
  const status = parsed.data.decision === "APPROVE" ? "APPROVED" : parsed.data.decision === "REJECTED" ? "REJECTED" : "NEEDS_CHANGES";
  const title = parsed.data.decision === "APPROVE" ? "Draft approved" : parsed.data.decision === "REJECTED" ? "Draft rejected" : "Draft needs changes";
  const body = parsed.data.decision === "APPROVE"
    ? `Your draft v${draft.version} for “${draft.campaign.title}” was approved. You can now submit its public links.`
    : `${title} for “${draft.campaign.title}”: ${parsed.data.note}`;
  const changed = await prisma.$transaction(async (tx) => {
    const updated = await tx.draftSubmission.updateMany({ where: { id: draft.id, status: { in: ["PENDING", "NEEDS_CHANGES"] } }, data: { status, reviewedById: admin.id, reviewedAt: new Date(), reviewNote: parsed.data.note || null } });
    if (!updated.count) return false;
    await tx.auditLog.create({ data: { actorId: admin.id, action: `ADMIN_DRAFT_${status}`, entityType: "DRAFT", entityId: draft.id, details: { note: parsed.data.note || null } } });
    await tx.notification.create({ data: { userId: draft.userId, type: "SUBMISSION", title, body } });
    return true;
  });
  if (!changed) return;
  revalidatePath("/admin/submissions");
  revalidatePath("/dashboard");
}

export async function reviewSubmissionAppeal(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ submissionId: idSchema, decision: z.enum(["UPHELD", "OVERTURNED"]), note: z.string().trim().min(3).max(500) }).safeParse({ submissionId: formData.get("submissionId"), decision: formData.get("decision"), note: formData.get("note") });
  if (!parsed.success) return;
  const changed = await applyContentReviewAppeal({ submissionId: parsed.data.submissionId, decision: parsed.data.decision, note: parsed.data.note, actorId: admin.id });
  if (!changed) return;
  revalidatePath("/admin/submissions"); revalidatePath("/dashboard"); revalidatePath("/brand");
}

export async function reverseUnsettledSubmission(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ submissionId: idSchema, reason: z.string().trim().min(10).max(500) }).safeParse({ submissionId: formData.get("submissionId"), reason: formData.get("reason") });
  if (!parsed.success) return;
  const now = new Date();
  const reversed = await prisma.$transaction(async (tx) => {
    const submission = await tx.submission.findUnique({ where: { id: parsed.data.submissionId }, select: { id: true, campaignId: true, status: true, userId: true, earning: { select: { id: true, amountCents: true, feeAmountCents: true, status: true, settlesAt: true, reversedAt: true, payoutAllocations: { where: { payout: { status: { in: ["REQUESTED", "APPROVED", "PAID"] } } }, select: { id: true } } } } } });
    const earning = submission?.earning;
    if (!submission || submission.status !== "APPROVED" || !earning || earning.status === "PAID" || earning.reversedAt || !earning.settlesAt || earning.settlesAt <= now || earning.payoutAllocations.length) return null;
    const changed = await tx.submission.updateMany({ where: { id: submission.id, status: "APPROVED" }, data: { status: "REJECTED", rejectionReason: parsed.data.reason } });
    if (!changed.count) return null;
    if (earning.amountCents > 0) await tx.transaction.create({ data: { userId: submission.userId, earningId: earning.id, type: "ADJUSTMENT", amountCents: -earning.amountCents, provider: "INTERNAL_LEDGER", reference: "Unsettled earning reversal" } });
    await tx.earning.update({ where: { id: earning.id }, data: { amountCents: 0, grossAmountCents: 0, feeAmountCents: 0, status: "PENDING", reversedAt: now } });
    await tx.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_UNSETTLED_EARNING_REVERSED", entityType: "SUBMISSION", entityId: submission.id, details: { reason: parsed.data.reason, reversedGrossCents: earning.amountCents, reversedFeeCents: earning.feeAmountCents } } });
    await tx.notification.create({ data: { userId: submission.userId, type: "SUBMISSION", title: "Clip decision updated", body: `The review for your post changed before settlement. Reason: ${parsed.data.reason}` } });
    return submission.campaignId;
  });
  if (!reversed) return;
  await recalculateCampaignEarnings(reversed);
  revalidatePath("/admin/submissions"); revalidatePath("/dashboard"); revalidatePath("/brand");
}

export async function reviewAdminCampaignApplication(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ applicationId: idSchema, decision: z.enum(["APPROVED", "NOT_ELIGIBLE"]) }).safeParse({ applicationId: formData.get("applicationId"), decision: formData.get("decision") });
  if (!parsed.success) return;
  const application = await prisma.campaignApplication.findFirst({ where: { id: parsed.data.applicationId, status: "PENDING", campaign: { reviewMode: "ADMIN" } }, select: { id: true, campaignId: true, userId: true, campaign: { select: { title: true } } } });
  if (!application) return;
  const changed = await prisma.$transaction(async (tx) => {
    const updated = await tx.campaignApplication.updateMany({ where: { id: application.id, status: "PENDING" }, data: { status: parsed.data.decision, reviewedById: admin.id, reviewedAt: new Date() } });
    if (!updated.count) return false;
    if (parsed.data.decision === "APPROVED") await tx.campaignMember.upsert({ where: { campaignId_userId: { campaignId: application.campaignId, userId: application.userId } }, create: { campaignId: application.campaignId, userId: application.userId, status: "JOINED" }, update: { status: "JOINED", joinedAt: new Date() } });
    await tx.notification.create({ data: { userId: application.userId, type: "CAMPAIGN", title: parsed.data.decision === "APPROVED" ? "Campaign application approved" : "Campaign application update", body: parsed.data.decision === "APPROVED" ? `Your application for “${application.campaign.title}” was approved. The campaign brief is ready in your workspace.` : `Your application for “${application.campaign.title}” was reviewed and marked not eligible.` } });
    await tx.auditLog.create({ data: { actorId: admin.id, action: `ADMIN_CAMPAIGN_APPLICATION_${parsed.data.decision}`, entityType: "CAMPAIGN_APPLICATION", entityId: application.id, details: { campaignId: application.campaignId, creatorId: application.userId } } });
    return true;
  });
  if (changed) { revalidatePath("/admin/approvals"); revalidatePath("/dashboard"); }
}

export async function reviewAgentApproval(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ approvalId: idSchema, decision: z.enum(["APPROVED", "REJECTED"]), note: z.string().trim().max(1000).optional().default("") }).safeParse({ approvalId: formData.get("approvalId"), decision: formData.get("decision"), note: formData.get("note") ?? "" });
  if (!parsed.success) return;
  const now = new Date();
  const changed = await prisma.agentApproval.updateMany({ where: { id: parsed.data.approvalId, status: "PENDING", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, data: { status: parsed.data.decision, reviewedById: admin.id, reviewNote: parsed.data.note || null, decidedAt: now } });
  if (!changed.count) return;
  await prisma.auditLog.create({ data: { actorId: admin.id, action: parsed.data.decision === "APPROVED" ? "ADMIN_AGENT_PROPOSAL_APPROVED" : "ADMIN_AGENT_PROPOSAL_REJECTED", entityType: "AGENT_APPROVAL", entityId: parsed.data.approvalId, details: { note: parsed.data.note || null, sideEffectExecuted: false } } });
  revalidatePath("/admin/approvals"); revalidatePath("/admin/agents"); revalidatePath("/admin/audit");
}

export async function processPayout(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ payoutId: idSchema, decision: z.enum(["APPROVE", "PAID", "REJECT"]), reference: z.string().trim().max(120).optional().default(""), note: shortNote }).safeParse({ payoutId: formData.get("payoutId"), decision: formData.get("decision"), reference: formData.get("reference") ?? "", note: formData.get("note") ?? "" });
  if (!parsed.success || parsed.data.decision === "PAID" && !parsed.data.reference) return;
  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Payout" WHERE "id" = ${parsed.data.payoutId} FOR UPDATE`;
    const payout = await tx.payout.findUnique({ where: { id: parsed.data.payoutId }, select: { id: true, userId: true, amountCents: true, feeCents: true, netAmountCents: true, status: true, walletDebitedAt: true } });
    if (!payout) return null;
    const allowed = parsed.data.decision === "APPROVE" ? ["REQUESTED"] : parsed.data.decision === "REJECT" ? ["REQUESTED", "APPROVED"] : ["APPROVED"];
    if (!allowed.includes(payout.status)) return null;
    const now = new Date();
    const data = parsed.data.decision === "APPROVE" ? { status: "APPROVED" as const } : parsed.data.decision === "REJECT" ? { status: "REJECTED" as const, processedAt: now } : { status: "PAID" as const, reference: parsed.data.reference, processedAt: now, walletDebitedAt: payout.walletDebitedAt ?? now };
    const changed = await tx.payout.updateMany({ where: { id: payout.id, status: payout.status }, data });
    if (changed.count !== 1) return null;
    const netAmountCents = payout.netAmountCents || Math.max(0, payout.amountCents - payout.feeCents);
    let campaignIds: string[] = [];
    if (parsed.data.decision === "PAID") {
      if (!payout.walletDebitedAt) await debitPayoutWallet(payout.userId, netAmountCents, payout.id, tx);
      await tx.transaction.upsert({ where: { payoutId: payout.id }, create: { payoutId: payout.id, type: "CREATOR_PAYOUT", amountCents: netAmountCents, provider: "MANUAL_BANK_TRANSFER", reference: parsed.data.reference }, update: {} });
      const allocations = await tx.payoutAllocation.findMany({ where: { payoutId: payout.id }, select: { earningId: true } });
      for (const { earningId } of allocations) {
        const earning = await tx.earning.findUnique({ where: { id: earningId }, select: { amountCents: true, payoutAllocations: { where: { payout: { status: "PAID" } }, select: { amountCents: true } } } });
        if (earning && earning.payoutAllocations.reduce((sum, allocation) => sum + allocation.amountCents, 0) >= earning.amountCents) await tx.earning.update({ where: { id: earningId }, data: { status: "PAID" } });
      }
    } else if (parsed.data.decision === "REJECT") {
      await releasePayoutWallet(payout.userId, netAmountCents, payout.id, tx);
      const allocations = await tx.payoutAllocation.findMany({ where: { payoutId: payout.id }, select: { earning: { select: { submission: { select: { campaignId: true } } } } } });
      campaignIds = [...new Set(allocations.map((allocation) => allocation.earning.submission.campaignId))];
    }
    await tx.auditLog.create({ data: { actorId: admin.id, action: `ADMIN_PAYOUT_${parsed.data.decision}`, entityType: "PAYOUT", entityId: payout.id, details: { grossAmountCents: payout.amountCents, feeCents: payout.feeCents, netAmountCents: payout.netAmountCents, noteProvided: Boolean(parsed.data.note), referenceProvided: Boolean(parsed.data.reference) } } });
    const title = parsed.data.decision === "PAID" ? "Payout marked paid" : parsed.data.decision === "REJECT" ? "Payout request rejected" : "Payout request approved";
    const body = parsed.data.decision === "PAID" ? `Your ${formatPkr(netAmountCents)} net manual transfer was recorded. Reference: ${parsed.data.reference}.` : parsed.data.decision === "REJECT" ? `Your ${formatPkr(netAmountCents)} payout request was rejected. Contact PACLIPS if you need more information.` : `Your ${formatPkr(netAmountCents)} payout request was approved and is awaiting a manual transfer.`;
    await tx.notification.create({ data: { userId: payout.userId, type: "PAYOUT", title, body } });
    return { userId: payout.userId, title, body, campaignIds };
  }, { isolationLevel: "Serializable" });
  if (!outcome) return;
  for (const campaignId of outcome.campaignIds) await recalculateCampaignEarnings(campaignId).catch(() => undefined);
  const recipient = await prisma.user.findUnique({ where: { id: outcome.userId }, select: { email: true } });
  if (recipient?.email) await sendMail({ to: recipient.email, subject: `PACLIPS: ${outcome.title}`, text: outcome.body }).catch(() => ({ status: "failed" as const }));
  revalidatePath("/admin"); revalidatePath("/admin/payouts"); revalidatePath("/dashboard");
}

export async function recordManualViews(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({
    submissionId: idSchema,
    views: z.coerce.number().int().min(0).max(2_000_000_000),
    evidenceUrl: z.string().trim().url().max(2000).refine((value) => value.startsWith("https://"), "Use a secure HTTPS evidence link."),
    note: z.string().trim().max(300).optional().default(""),
  }).safeParse({ submissionId: formData.get("submissionId"), views: formData.get("views"), evidenceUrl: formData.get("evidenceUrl"), note: formData.get("note") ?? "" });
  if (!parsed.success) return;
  const submission = await prisma.submission.findUnique({ where: { id: parsed.data.submissionId }, select: { id: true, status: true, contentReviewStatus: true, contentReviewPassedAt: true, appealStatus: true, campaignId: true } });
  if (!submission || !(submission.status === "APPROVED" && (submission.contentReviewPassedAt !== null || submission.contentReviewStatus === "LEGACY") || submission.status === "PENDING" && submission.contentReviewStatus === "PASSED" || submission.status === "REJECTED" && submission.appealStatus === "OVERTURNED" && submission.contentReviewStatus === "PASSED")) return;
  const capturedAt = new Date();
  const previous = await prisma.viewSnapshot.findFirst({ where: { submissionId: submission.id }, orderBy: [{ capturedAt: "desc" }, { id: "desc" }], select: { views: true } });
  await prisma.$transaction([
    prisma.viewSnapshot.create({ data: { submissionId: submission.id, views: parsed.data.views, source: "MANUAL_ADMIN", evidenceUrl: parsed.data.evidenceUrl, capturedAt } }),
    prisma.submission.update({ where: { id: submission.id }, data: { lastViewSyncAt: capturedAt, nextViewSyncAt: new Date(capturedAt.getTime() + 24 * 60 * 60 * 1000), viewSyncFailures: 0 } }),
    prisma.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_VIEWS_RECORDED", entityType: "SUBMISSION", entityId: submission.id, details: { views: parsed.data.views, evidenceUrl: parsed.data.evidenceUrl, note: parsed.data.note || null } } }),
  ]);
  await flagViewSpike({ submissionId: submission.id, previousViews: previous?.views ?? null, currentViews: parsed.data.views, capturedAt, actorId: admin.id });
  await evaluateSubmissionEligibility(submission.id, "MANUAL_VIEW");
  await recalculateCampaignEarnings(submission.campaignId);
  revalidatePath("/admin"); revalidatePath("/admin/views"); revalidatePath("/admin/submissions"); revalidatePath("/dashboard"); revalidatePath("/brand");
}

export async function reviewSocialVerification(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ requestId: idSchema, decision: z.enum(["APPROVE", "REJECT"]), note: z.string().trim().max(300).optional().default(""), confirmedProfile: z.literal("yes").optional() }).safeParse({ requestId: formData.get("requestId"), decision: formData.get("decision"), note: formData.get("note") ?? "", confirmedProfile: formData.get("confirmedProfile") ?? undefined });
  if (!parsed.success || parsed.data.decision === "APPROVE" && parsed.data.confirmedProfile !== "yes") return;
  const request = await prisma.socialVerificationRequest.findFirst({ where: { id: parsed.data.requestId, status: "PENDING" }, select: { id: true, userId: true, platform: true, handle: true, verificationCode: true } });
  if (!request) return;
  if (parsed.data.decision === "APPROVE") {
    const existing = await prisma.socialAccount.findUnique({ where: { platform_handle: { platform: request.platform, handle: request.handle } }, select: { creatorProfile: { select: { userId: true } } } });
    if (existing && existing.creatorProfile.userId !== request.userId) return;
  }
  await prisma.$transaction(async (tx) => {
    const changed = await tx.socialVerificationRequest.updateMany({ where: { id: request.id, status: "PENDING" }, data: { status: parsed.data.decision === "APPROVE" ? "APPROVED" : "REJECTED", reviewedById: admin.id, reviewedAt: new Date() } });
    if (!changed.count) return;
    if (parsed.data.decision === "APPROVE") {
      const profile = await tx.creatorProfile.upsert({ where: { userId: request.userId }, create: { userId: request.userId }, update: {}, select: { id: true } });
      await tx.socialAccount.upsert({ where: { platform_handle: { platform: request.platform, handle: request.handle } }, create: { creatorProfileId: profile.id, platform: request.platform, handle: request.handle, verified: true }, update: { creatorProfileId: profile.id, verified: true, verificationCode: null } });
    }
    await tx.auditLog.create({ data: { actorId: admin.id, action: parsed.data.decision === "APPROVE" ? "ADMIN_SOCIAL_ACCOUNT_VERIFIED" : "ADMIN_SOCIAL_VERIFICATION_REJECTED", entityType: "SOCIAL_VERIFICATION", entityId: request.id, details: { platform: request.platform, handle: request.handle, note: parsed.data.note || null } } });
    await tx.notification.create({ data: { userId: request.userId, type: "GENERAL", title: parsed.data.decision === "APPROVE" ? "Social profile verified" : "Social profile verification not approved", body: parsed.data.decision === "APPROVE" ? `Your ${request.platform} profile @${request.handle} was verified by PACLIPS.` : `Your ${request.platform} profile @${request.handle} was not approved. ${parsed.data.note || "You can submit a new request after checking the profile details."}` } });
  });
  revalidatePath("/admin/social"); revalidatePath("/dashboard"); revalidatePath("/admin/submissions");
}

