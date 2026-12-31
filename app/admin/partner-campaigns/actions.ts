"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { requireRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { isPartnerCampaignPublishable, manualPartnerSourceTermsHash, partnerPublicTermsHash } from "@/server/partner-campaigns/policy";
import { calculatePartnerCreatorShare, contentRewardsCampaignIdFromUrl, decimalAmountToMinor, manualPartnerPlatforms, manualPartnerResources, PARTNER_CREATOR_SHARE_BPS } from "@/server/partner-campaigns/manual";
import { syncPartnerSubmissionSnapshot } from "@/server/partner-campaigns/google-sheet-sync";

const sourceUrlSchema = z.string().trim().url().max(2048).refine((value) => contentRewardsCampaignIdFromUrl(value) !== null, "Use a valid official campaign page URL.");

const manualCampaignSchema = z.object({
  partnerCampaignId: z.string().trim().max(64).optional().default(""),
  decision: z.enum(["SAVE", "PUBLISH", "UNLIST", "REJECT"]),
  sourceUrl: sourceUrlSchema,
  sourceCampaignId: z.string().trim().max(160).optional().default(""),
  sourceOrganizationId: z.string().trim().max(120).optional().default(""),
  sourceName: z.string().trim().min(3).max(500),
  sourceDescription: z.string().trim().max(20_000).optional().default(""),
  sourceStatus: z.enum(["needs_verification", "active", "paused", "archived", "draft", "scheduled"]),
  sourceVisibility: z.enum(["public", "private"]),
  sourceAccess: z.enum(["open", "application", "private"]),
  sourceType: z.string().trim().min(2).max(80),
  sourcePlatforms: z.string().trim().min(2).max(200),
  sourceResourcesText: z.string().trim().max(10_000).optional().default(""),
  sourceBudgetState: z.enum(["funded", "unfunded", "unknown"]),
  sourceTotalAmount: z.string().trim().max(16).regex(/^\d{0,8}(?:\.\d{1,2})?$/).optional().default(""),
  sourceRemainingAmount: z.string().trim().max(16).regex(/^\d{0,8}(?:\.\d{1,2})?$/).optional().default(""),
  sourceCurrency: z.string().trim().regex(/^[A-Za-z]{3}$/).default("USD"),
  sourceCheckConfirmed: z.enum(["yes", "no"]).default("no"),
  publicationRightsConfirmed: z.enum(["yes", "no"]).default("no"),
  sourceCheckNote: z.string().trim().max(500).optional().default(""),
  submissionMode: z.literal("PUBLIC_URL"),
  displayBrand: z.string().trim().min(2).max(100),
  contentRecipientName: z.string().trim().min(2).max(150),
  localTitle: z.string().trim().min(3).max(180),
  localBrief: z.string().trim().min(10).max(3000),
  localRulesText: z.string().trim().min(10).max(6000),
  creatorEligibility: z.enum(["REVIEW_REQUIRED", "PK_ALLOWED", "PK_EXCLUDED"]),
  creatorOfferLabel: z.string().trim().min(2).max(100),
  creatorOfferText: z.string().trim().min(10).max(3000),
});

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function moneyLabel(amount: number | null, currency: string | null) {
  return amount != null && currency ? `${currency} ${(amount / 100).toFixed(2)}` : "Not recorded";
}

export async function saveManualPartnerCampaign(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = manualCampaignSchema.safeParse({
    partnerCampaignId: formData.get("partnerCampaignId") ?? "",
    decision: formData.get("decision"),
    sourceUrl: formData.get("sourceUrl"),
    sourceCampaignId: formData.get("sourceCampaignId") ?? "",
    sourceOrganizationId: formData.get("sourceOrganizationId") ?? "",
    sourceName: formData.get("sourceName"),
    sourceDescription: formData.get("sourceDescription") ?? "",
    sourceStatus: formData.get("sourceStatus"),
    sourceVisibility: formData.get("sourceVisibility"),
    sourceAccess: formData.get("sourceAccess"),
    sourceType: formData.get("sourceType"),
    sourcePlatforms: formData.get("sourcePlatforms"),
    sourceResourcesText: formData.get("sourceResourcesText") ?? "",
    sourceBudgetState: formData.get("sourceBudgetState"),
    sourceTotalAmount: formData.get("sourceTotalAmount") ?? "",
    sourceRemainingAmount: formData.get("sourceRemainingAmount") ?? "",
    sourceCurrency: formData.get("sourceCurrency") ?? "USD",
    sourceCheckConfirmed: formData.get("sourceCheckConfirmed") ?? "no",
    publicationRightsConfirmed: formData.get("publicationRightsConfirmed") ?? "no",
    sourceCheckNote: formData.get("sourceCheckNote") ?? "",
    submissionMode: formData.get("submissionMode"),
    displayBrand: formData.get("displayBrand"),
    contentRecipientName: formData.get("contentRecipientName"),
    localTitle: formData.get("localTitle"),
    localBrief: formData.get("localBrief"),
    localRulesText: formData.get("localRulesText"),
    creatorEligibility: formData.get("creatorEligibility"),
    creatorOfferLabel: formData.get("creatorOfferLabel"),
    creatorOfferText: formData.get("creatorOfferText"),
  });
  if (!parsed.success) redirect("/admin/partner-campaigns?notice=invalid");

  const sourceCampaignId = parsed.data.sourceCampaignId || contentRewardsCampaignIdFromUrl(parsed.data.sourceUrl);
  if (!sourceCampaignId || !/^[A-Za-z0-9_-]{3,160}$/.test(sourceCampaignId)) redirect("/admin/partner-campaigns?notice=source-url");
  const sourceOrganizationId = parsed.data.sourceOrganizationId || "manual-content-rewards";
  const platforms = manualPartnerPlatforms(parsed.data.sourcePlatforms);
  const resources = manualPartnerResources(parsed.data.sourceResourcesText, sourceCampaignId);
  if (!platforms || !resources) redirect("/admin/partner-campaigns?notice=source-data");

  const sourceCurrency = parsed.data.sourceCurrency.toUpperCase();
  const sourceTotalMinor = parsed.data.sourceTotalAmount ? decimalAmountToMinor(parsed.data.sourceTotalAmount) : null;
  const sourceRemainingMinor = parsed.data.sourceRemainingAmount ? decimalAmountToMinor(parsed.data.sourceRemainingAmount) : null;
  if (parsed.data.sourceBudgetState === "funded" && (!sourceTotalMinor || sourceTotalMinor <= 0 || !sourceRemainingMinor || sourceRemainingMinor <= 0)) redirect("/admin/partner-campaigns?notice=budget");
  if (sourceTotalMinor !== null && sourceRemainingMinor !== null && sourceTotalMinor < sourceRemainingMinor) redirect("/admin/partner-campaigns?notice=budget");

  const sourceTermsInput = {
    sourceCampaignId,
    sourceName: parsed.data.sourceName,
    sourceDescription: parsed.data.sourceDescription || null,
    sourceUrl: parsed.data.sourceUrl,
    sourceAccess: parsed.data.sourceAccess,
    sourceVisibility: parsed.data.sourceVisibility,
    sourceType: parsed.data.sourceType,
    sourcePlatforms: platforms,
    sourceResources: resources,
    sourceBudgetState: parsed.data.sourceBudgetState,
    sourceTotalMinor: sourceTotalMinor ?? sourceRemainingMinor,
    sourceRemainingMinor,
  };
  const sourceTermsHash = manualPartnerSourceTermsHash(sourceTermsInput);
  const now = new Date();
  const checked = parsed.data.sourceCheckConfirmed === "yes" && parsed.data.sourceStatus === "active";
  const sourceCheckState: "SOURCE_UNAVAILABLE" | "MANUALLY_CHECKED" | "CHECK_REQUIRED" = ["paused", "archived"].includes(parsed.data.sourceStatus)
    ? "SOURCE_UNAVAILABLE"
    : checked ? "MANUALLY_CHECKED" : "CHECK_REQUIRED";
  const remaining = sourceRemainingMinor === null ? null : { value: sourceRemainingMinor, currency: sourceCurrency.toLowerCase() };
  const budgetTotal = sourceTotalMinor ?? sourceRemainingMinor;
  const sourceBudget = toJson({ state: parsed.data.sourceBudgetState, budget: budgetTotal === null ? null : { value: budgetTotal, currency: sourceCurrency.toLowerCase() }, remaining });
  const sourceSnapshot = toJson({ ...sourceTermsInput, sourceBudget, manuallyChecked: checked, checkedAt: checked ? now.toISOString() : null });
  const existing = parsed.data.partnerCampaignId
    ? await prisma.partnerCampaign.findUnique({ where: { id: parsed.data.partnerCampaignId } })
    : null;
  if (parsed.data.partnerCampaignId && !existing) redirect("/admin/partner-campaigns?notice=missing");
  if (parsed.data.decision === "PUBLISH" && !checked) redirect("/admin/partner-campaigns?notice=check-source");
  if (parsed.data.decision === "PUBLISH" && parsed.data.publicationRightsConfirmed !== "yes") redirect("/admin/partner-campaigns?notice=rights");

  const reviewStatus: "REVIEW_REQUIRED" | "APPROVED" | "REJECTED" = parsed.data.decision === "REJECT" ? "REJECTED" : parsed.data.decision === "PUBLISH" ? "APPROVED" : "REVIEW_REQUIRED";
  const lastSourceCheckedAt = checked ? now : existing?.lastSourceCheckedAt ?? null;
  const base = {
    provider: "content_rewards",
    sourceCampaignId,
    sourceOrganizationId,
    sourceName: parsed.data.sourceName,
    sourceDescription: parsed.data.sourceDescription || null,
    sourceStatus: parsed.data.sourceStatus,
    sourceVisibility: parsed.data.sourceVisibility,
    sourceAccess: parsed.data.sourceAccess,
    sourceType: parsed.data.sourceType,
    sourcePlatforms: toJson(platforms),
    sourceResources: toJson(resources),
    sourceBudget,
    sourceBudgetState: parsed.data.sourceBudgetState,
    sourceRemainingMinor,
    sourceSnapshot,
    sourceTermsHash,
    sourceUrl: parsed.data.sourceUrl,
    sourceCheckState,
    sourceCheckNote: parsed.data.sourceCheckNote || null,
    displayBrand: parsed.data.displayBrand,
    contentRecipientName: parsed.data.contentRecipientName,
    localTitle: parsed.data.localTitle,
    localBrief: parsed.data.localBrief,
    localRulesText: parsed.data.localRulesText,
    creatorEligibility: parsed.data.creatorEligibility,
    reviewStatus,
    submissionMode: parsed.data.submissionMode,
    creatorOfferLabel: parsed.data.creatorOfferLabel,
    creatorOfferText: parsed.data.creatorOfferText,
    lastSourceCheckedAt,
    reviewedAt: parsed.data.decision === "PUBLISH" || parsed.data.decision === "REJECT" ? now : existing?.reviewedAt ?? null,
    reviewedById: parsed.data.decision === "PUBLISH" || parsed.data.decision === "REJECT" ? admin.id : existing?.reviewedById ?? null,
    publishedAt: null as Date | null,
  };
  const approvedTermsHash = parsed.data.decision === "PUBLISH" ? partnerPublicTermsHash({ ...base, approvedTermsHash: null }) : existing?.approvedTermsHash ?? null;
  const record = { ...base, approvedTermsHash, publishedAt: parsed.data.decision === "PUBLISH" ? now : null };
  if (parsed.data.decision === "PUBLISH" && !isPartnerCampaignPublishable({ ...record, lastSourceCheckedAt })) redirect("/admin/partner-campaigns?notice=review-gates");

  try {
    const saved = existing
      ? await prisma.partnerCampaign.update({ where: { id: existing.id }, data: record })
      : await prisma.partnerCampaign.create({ data: record });
    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: existing ? `ADMIN_PARTNER_CAMPAIGN_${parsed.data.decision}` : "ADMIN_PARTNER_CAMPAIGN_CREATED",
        entityType: "PARTNER_CAMPAIGN",
        entityId: saved.id,
        details: { decision: parsed.data.decision, sourceCampaignId, creatorEligibility: parsed.data.creatorEligibility, sourceChecked: checked, publicationRightsConfirmed: parsed.data.publicationRightsConfirmed === "yes" },
      },
    });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? (error as { code?: unknown }).code : null;
    redirect(code === "P2002" ? "/admin/partner-campaigns?notice=duplicate" : "/admin/partner-campaigns?notice=save-failed");
  }

  revalidatePath("/admin/partner-campaigns");
  revalidatePath("/campaigns");
  if (existing) {
    revalidatePath(`/partner-campaigns/${existing.id}`);
    revalidatePath(`/campaigns/${existing.id}`);
  }
  redirect("/admin/partner-campaigns?notice=saved");
}

export async function recordPartnerReceipt(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({
    submissionId: z.string().trim().min(1).max(64),
    receivedAmount: z.string().trim().regex(/^\d{1,10}(?:\.\d{1,2})?$/),
    currency: z.enum(["USD", "PKR"]),
    reference: z.string().trim().max(160).optional().default(""),
  }).safeParse({
    submissionId: formData.get("submissionId"),
    receivedAmount: formData.get("receivedAmount"),
    currency: formData.get("currency"),
    reference: formData.get("reference") ?? "",
  });
  if (!parsed.success) return;
  const submission = await prisma.partnerSubmission.findUnique({ where: { id: parsed.data.submissionId }, select: { id: true, userId: true, partnerCampaignId: true, status: true, sourceReceiptMinor: true, partnerCampaign: { select: { localTitle: true } } } });
  if (!submission || !["SOURCE_APPROVED", "ADMIN_APPROVED"].includes(submission.status) || submission.sourceReceiptMinor !== null) return;
  const receivedMinor = decimalAmountToMinor(parsed.data.receivedAmount);
  if (!Number.isSafeInteger(receivedMinor) || receivedMinor === null || receivedMinor <= 0) return;
  const creatorShareBps = PARTNER_CREATOR_SHARE_BPS;
  const creatorPayoutMinor = calculatePartnerCreatorShare(receivedMinor, creatorShareBps);

  await prisma.$transaction(async (tx) => {
    await tx.partnerSubmission.update({
      where: { id: submission.id },
      data: {
        sourceReceiptMinor: receivedMinor,
        sourceReceiptCurrency: parsed.data.currency,
        creatorShareBps,
        creatorPayoutMinor,
        creatorPayoutCurrency: parsed.data.currency,
        sourceReceiptReference: parsed.data.reference || null,
        receiptRecordedAt: new Date(),
        status: "SOURCE_SETTLED",
      },
    });
    await tx.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_PARTNER_RECEIPT_RECORDED", entityType: "PARTNER_SUBMISSION", entityId: submission.id, details: { receivedMinor, currency: parsed.data.currency, creatorPayoutMinor, creatorShareBps, referenceProvided: Boolean(parsed.data.reference) } } });
    await tx.notification.create({ data: { userId: submission.userId, type: "PAYOUT", title: "Campaign funds cleared", body: `${moneyLabel(creatorPayoutMinor, parsed.data.currency)} is queued for your approved clip in “${submission.partnerCampaign.localTitle ?? "PACLIPS campaign"}”.` } });
  });
  await syncPartnerSubmissionSnapshot(submission.id);
  revalidatePath("/admin/partner-campaigns");
  revalidatePath(`/partner-campaigns/${submission.partnerCampaignId}`);
  revalidatePath(`/campaigns/${submission.partnerCampaignId}`);
  revalidatePath("/dashboard");
}

export async function markPartnerPayoutPaid(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({
    submissionId: z.string().trim().min(1).max(64),
    paymentReference: z.string().trim().min(3).max(160),
  }).safeParse({ submissionId: formData.get("submissionId"), paymentReference: formData.get("paymentReference") });
  if (!parsed.success) return;
  const submission = await prisma.partnerSubmission.findUnique({ where: { id: parsed.data.submissionId }, select: { id: true, userId: true, partnerCampaignId: true, status: true, creatorPayoutMinor: true, creatorPayoutCurrency: true, partnerCampaign: { select: { localTitle: true } } } });
  if (!submission || submission.status !== "SOURCE_SETTLED" || !submission.creatorPayoutMinor || !submission.creatorPayoutCurrency) return;

  await prisma.$transaction(async (tx) => {
    await tx.partnerSubmission.update({ where: { id: submission.id }, data: { status: "PAID", paymentReference: parsed.data.paymentReference, paidAt: new Date() } });
    await tx.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_PARTNER_CREATOR_PAYOUT_PAID", entityType: "PARTNER_SUBMISSION", entityId: submission.id, details: { amountMinor: submission.creatorPayoutMinor, currency: submission.creatorPayoutCurrency, paymentReferenceProvided: true } } });
    await tx.notification.create({ data: { userId: submission.userId, type: "PAYOUT", title: "Campaign payout sent", body: `${moneyLabel(submission.creatorPayoutMinor, submission.creatorPayoutCurrency)} was marked paid for “${submission.partnerCampaign.localTitle ?? "PACLIPS campaign"}”.` } });
  });
  await syncPartnerSubmissionSnapshot(submission.id);
  revalidatePath("/admin/partner-campaigns");
  revalidatePath(`/partner-campaigns/${submission.partnerCampaignId}`);
  revalidatePath(`/campaigns/${submission.partnerCampaignId}`);
  revalidatePath("/dashboard");
}

export async function retryPartnerSubmissionSheetSync(formData: FormData) {
  await requireRole("ADMIN");
  const submissionId = z.string().trim().min(1).max(64).safeParse(formData.get("submissionId"));
  if (!submissionId.success) return;
  await syncPartnerSubmissionSnapshot(submissionId.data);
  revalidatePath("/admin/partner-campaigns");
}
