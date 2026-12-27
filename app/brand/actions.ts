"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole, requireUser } from "@/lib/authz";
import { campaignPoolCents, isCampaignReadyForCreators } from "@/lib/campaign-economics";
import { prisma } from "@/lib/prisma";
import { getFundingProvider, manualFundingProvider } from "@/server/payments/provider";
import { enqueueAgentEvent } from "@/server/agent/webhooks";
import { rejectionReasonMatchesBrief } from "@/lib/campaign-rules";
import { applyContentReviewDecision } from "@/server/submissions/decision";

export type BrandActionState = { ok: boolean; message: string };
const id = z.string().trim().min(1).max(40);
const moneyInput = z.string().trim().regex(/^\d{1,7}(?:\.\d{1,2})?$/, "Enter an amount in PKR with up to two decimals.");
const httpsUrl = z.preprocess((value) => typeof value === "string" && !value.trim() || value === null ? undefined : value,
  z.string().trim().url().max(500).refine((value) => {
    try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; } catch { return false; }
  }, "Use a secure https link.").optional());

const campaignFormSchema = z.object({
  brandId: id,
  title: z.string().trim().min(4).max(100),
  type: z.enum(["CLIPPING", "UGC"]),
  category: z.string().trim().min(2).max(50),
  brief: z.string().trim().min(40).max(5000),
  doRules: z.string().trim().max(1500),
  dontRules: z.string().trim().max(1500),
  payPer1k: moneyInput,
  budget: moneyInput,
  targetPrizePool: moneyInput,
  entryViewsThreshold: z.preprocess((value) => value === "" || value === undefined ? 20_000 : value, z.coerce.number().int().min(0).max(2_000_000_000).default(20_000)),
  requirePostingOtp: z.enum(["true", "false"]).default("false"),
  postingInstructions: z.string().trim().max(4000).optional().default(""),
  allowResubmission: z.enum(["true", "false"]).default("true"),
  platforms: z.array(z.enum(["TIKTOK", "INSTAGRAM", "YOUTUBE"])).min(1).max(3),
  languages: z.string().trim().max(200),
  regions: z.string().trim().max(300),
  startsAt: z.preprocess((value) => value === "" ? undefined : value, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  endsAt: z.preprocess((value) => value === "" ? undefined : value, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  contentFolderUrl: httpsUrl,
  thumbnail: httpsUrl,
  requireVerifiedSocial: z.enum(["true", "false"]).default("true"),
  paymentModel: z.enum(["CPM", "FLAT_PER_POST", "RETAINER", "POOL"]).default("CPM"),
  flatAmount: z.preprocess((value) => value === "" || value === undefined ? undefined : value, moneyInput.optional()),
  flatMinimumViews: z.preprocess((value) => value === "" || value === undefined ? undefined : value, z.coerce.number().int().min(0).max(2_000_000_000).optional()),
  retainerAmount: z.preprocess((value) => value === "" || value === undefined ? undefined : value, moneyInput.optional()),
  retainerCycleDays: z.preprocess((value) => value === "" || value === undefined ? 30 : value, z.coerce.number().int().min(1).max(365).default(30)),
  draftApprovalRequired: z.enum(["true", "false"]).default("false"),
  autoFlagThreshold: z.coerce.number().int().min(0).max(100).default(70),
  reviewDeadlineHours: z.coerce.number().int().min(1).max(336).default(48),
  minimumClip: z.preprocess((value) => value === "" || value === undefined ? undefined : value, moneyInput.optional()),
  maximumClip: z.preprocess((value) => value === "" || value === undefined ? undefined : value, moneyInput.optional()),
  rateTikTok: z.preprocess((value) => value === "" || value === undefined ? undefined : value, moneyInput.optional()),
  rateInstagram: z.preprocess((value) => value === "" || value === undefined ? undefined : value, moneyInput.optional()),
  rateYouTube: z.preprocess((value) => value === "" || value === undefined ? undefined : value, moneyInput.optional()),
  accessType: z.enum(["OPEN", "APPLICATION", "PRIVATE"]).default("OPEN"),
  applicationQuestions: z.string().trim().max(1500).optional().default(""),
  reviewMode: z.enum(["ADMIN", "BRAND"]).default("ADMIN"),
  trackFromSubmission: z.enum(["true", "false"]).default("false"),
  earningsWindowDays: z.coerce.number().int().min(0).max(365).default(0),
  earningPeriodDays: z.coerce.number().int().min(0).max(90).default(0),
  holdDays: z.coerce.number().int().min(0).max(90).default(0),
  creatorFeePercent: z.preprocess((value) => value === "" || value === undefined ? "0" : value, z.string().regex(/^\d{1,2}(?:\.\d{1,2})?$/).transform(Number).pipe(z.number().min(0).max(25))),
  submissionWindowMinutes: z.preprocess((value) => value === "" || value === undefined ? 30 : value, z.coerce.number().int().min(1).max(10_080).default(30)),
}).superRefine((value, ctx) => {
  for (const [field, date] of [["startsAt", value.startsAt], ["endsAt", value.endsAt]] as const) {
    if (date && new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date) ctx.addIssue({ code: "custom", path: [field], message: "Enter a real calendar date." });
  }
  if (value.startsAt && value.endsAt && value.endsAt < value.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "End date must be on or after the start date." });
  if (value.paymentModel === "FLAT_PER_POST" && (!value.flatAmount || value.flatMinimumViews === undefined)) ctx.addIssue({ code: "custom", path: ["flatAmount"], message: "Set the flat amount and minimum views for this payment model." });
  if (value.paymentModel === "RETAINER" && !value.retainerAmount) ctx.addIssue({ code: "custom", path: ["retainerAmount"], message: "Set the retainer amount for this payment model." });
  if (value.minimumClip && value.maximumClip && cents(value.maximumClip) < cents(value.minimumClip)) ctx.addIssue({ code: "custom", path: ["maximumClip"], message: "The maximum per-clip amount must be at least the minimum." });
});

function cents(value: string) { return Math.round(Number(value) * 100); }
function lines(value: string) { return [...new Set(value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean))].slice(0, 12); }
function words(value: string) { return [...new Set(value.split(/[\n,]/).map((word) => word.trim()).filter(Boolean))].slice(0, 20); }
function slugPart(value: string) { return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 55) || "campaign"; }

export async function createCampaign(_previous: BrandActionState, formData: FormData): Promise<BrandActionState> {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  if (!isAdmin && user.role !== "BRAND") return { ok: false, message: "Only a brand owner or PACLIPS admin can submit a campaign." };
  const parsed = campaignFormSchema.safeParse({
    brandId: formData.get("brandId"), title: formData.get("title"), type: formData.get("type"), category: formData.get("category"),
    brief: formData.get("brief"), doRules: formData.get("doRules") ?? "", dontRules: formData.get("dontRules") ?? "",
    payPer1k: formData.get("payPer1k"), budget: formData.get("budget"), targetPrizePool: formData.get("targetPrizePool"),
    entryViewsThreshold: formData.get("entryViewsThreshold") ?? "", requirePostingOtp: formData.get("requirePostingOtp") ?? "false",
    postingInstructions: formData.get("postingInstructions") ?? "", allowResubmission: formData.get("allowResubmission") ?? "true",
    platforms: formData.getAll("platforms"),
    languages: formData.get("languages") ?? "", regions: formData.get("regions") ?? "", startsAt: formData.get("startsAt") ?? "", endsAt: formData.get("endsAt") ?? "",
    contentFolderUrl: formData.get("contentFolderUrl"), thumbnail: formData.get("thumbnail"),     requireVerifiedSocial: formData.get("requireVerifiedSocial") ?? "true",
    paymentModel: formData.get("paymentModel") ?? "CPM", flatAmount: formData.get("flatAmount") ?? "", flatMinimumViews: formData.get("flatMinimumViews") ?? "",
    retainerAmount: formData.get("retainerAmount") ?? "", retainerCycleDays: formData.get("retainerCycleDays") ?? 30,
    draftApprovalRequired: formData.get("draftApprovalRequired") ?? "false", autoFlagThreshold: formData.get("autoFlagThreshold") ?? 70, reviewDeadlineHours: formData.get("reviewDeadlineHours") ?? 48,

    minimumClip: formData.get("minimumClip") ?? "", maximumClip: formData.get("maximumClip") ?? "", rateTikTok: formData.get("rateTikTok") ?? "", rateInstagram: formData.get("rateInstagram") ?? "", rateYouTube: formData.get("rateYouTube") ?? "",
    accessType: formData.get("accessType") ?? "OPEN", applicationQuestions: formData.get("applicationQuestions") ?? "", reviewMode: formData.get("reviewMode") ?? "ADMIN", trackFromSubmission: formData.get("trackFromSubmission") ?? "false",
    earningsWindowDays: formData.get("earningsWindowDays") ?? 0, earningPeriodDays: formData.get("earningPeriodDays") ?? 0, holdDays: formData.get("holdDays") ?? 0,
    creatorFeePercent: formData.get("creatorFeePercent") ?? "0", submissionWindowMinutes: formData.get("submissionWindowMinutes") ?? 30,
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Review the campaign fields and try again." };
  if (cents(parsed.data.payPer1k) < 1 || cents(parsed.data.targetPrizePool) < 100) return { ok: false, message: "Set a positive creator rate and a prize pool of at least PKR 1.00." };
  const brand = await prisma.brand.findFirst({
    where: { id: parsed.data.brandId, ...(isAdmin ? { verified: true } : { ownerId: user.id }) },
    select: { id: true, ownerId: true },
  });
  if (!brand) return { ok: false, message: isAdmin ? "Choose a verified brand for the campaign." : "You can only create campaigns for a brand you manage." };
  const slug = `${slugPart(parsed.data.title)}-${randomUUID().slice(0, 8)}`;
  const inviteToken = parsed.data.accessType === "PRIVATE" ? randomUUID().replaceAll("-", "") : null;
  const rateEntries = Object.entries({ TIKTOK: parsed.data.rateTikTok, INSTAGRAM: parsed.data.rateInstagram, YOUTUBE: parsed.data.rateYouTube }).filter((entry): entry is [string, string] => Boolean(entry[1]));
  const campaign = await prisma.campaign.create({ data: {
    slug,
    title: parsed.data.title,
    type: parsed.data.type,
    brief: parsed.data.brief,
    rules: { do: lines(parsed.data.doRules), dont: lines(parsed.data.dontRules) },
    category: parsed.data.category,
    platforms: parsed.data.platforms,
    requireVerifiedSocial: parsed.data.requireVerifiedSocial === "true",
    paymentModel: parsed.data.paymentModel,
    flatAmountCents: parsed.data.flatAmount ? cents(parsed.data.flatAmount) : null,
    flatMinimumViews: parsed.data.flatMinimumViews ?? null,
    retainerAmountCents: parsed.data.retainerAmount ? cents(parsed.data.retainerAmount) : null,
    retainerCycleDays: parsed.data.retainerCycleDays,
    minimumClipCents: parsed.data.minimumClip ? cents(parsed.data.minimumClip) : null,
    maximumClipCents: parsed.data.maximumClip ? cents(parsed.data.maximumClip) : null,
    platformRateCents: rateEntries.length ? Object.fromEntries(rateEntries.map(([platform, value]) => [platform, cents(value)])) : undefined,
    accessType: parsed.data.accessType,
    inviteToken,
    applicationQuestions: lines(parsed.data.applicationQuestions),
    reviewMode: parsed.data.reviewMode,
    trackFromSubmission: parsed.data.trackFromSubmission === "true",
    earningsWindowDays: parsed.data.earningsWindowDays,
    earningPeriodDays: parsed.data.earningPeriodDays,
    holdDays: parsed.data.holdDays,
    creatorFeeBps: Math.round(parsed.data.creatorFeePercent * 100),
    platformFeeBps: 1000,
    submissionWindowMinutes: parsed.data.submissionWindowMinutes,
    draftApprovalRequired: parsed.data.draftApprovalRequired === "true",
    autoFlagThreshold: parsed.data.autoFlagThreshold,
    reviewDeadlineHours: parsed.data.reviewDeadlineHours,
    languages: words(parsed.data.languages),
    regions: words(parsed.data.regions),
    payPer1kCents: cents(parsed.data.payPer1k),
    budgetCents: 0,
    targetPrizePoolCents: cents(parsed.data.targetPrizePool),
    entryViewsThreshold: parsed.data.entryViewsThreshold,
    requirePostingOtp: parsed.data.requirePostingOtp === "true",
    postingInstructions: parsed.data.postingInstructions || null,
    allowResubmission: parsed.data.allowResubmission === "true",
    startsAt: parsed.data.startsAt ? new Date(`${parsed.data.startsAt}T00:00:00.000Z`) : null,
    endsAt: parsed.data.endsAt ? new Date(`${parsed.data.endsAt}T23:59:59.999Z`) : null,
    contentFolderUrl: parsed.data.contentFolderUrl ?? null,
    thumbnail: parsed.data.thumbnail ?? null,
    brandId: brand.id,
    status: "PENDING_REVIEW",
  } });
  const admins = isAdmin ? [] : await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  await prisma.$transaction(async (tx) => {
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: isAdmin ? "ADMIN_CAMPAIGN_CREATED_FOR_REVIEW" : "BRAND_CAMPAIGN_SUBMITTED",
        entityType: "CAMPAIGN",
        entityId: campaign.id,
        details: { reviewStatus: campaign.status, createdByAdmin: isAdmin },
      },
    });
    if (!isAdmin && admins.length) {
      await tx.notification.createMany({ data: admins.map((admin) => ({ userId: admin.id, type: "CAMPAIGN" as const, title: `Campaign for review: ${campaign.title}`, body: "A brand submitted a native PACLIPS campaign for admin review." })) });
    }
    if (isAdmin && brand.ownerId) {
      await tx.notification.create({ data: { userId: brand.ownerId, type: "CAMPAIGN", title: `Campaign created: ${campaign.title}`, body: "PACLIPS created this campaign in your brand workspace. It remains pending review and funding before it can go live." } });
    }
  });
  await enqueueAgentEvent("campaign.submitted", { campaignId: campaign.id, brandId: brand.id, title: campaign.title, status: campaign.status });
  revalidatePath("/brand");
  revalidatePath("/brand/campaigns/new");
  revalidatePath("/admin/campaigns");
  revalidatePath("/admin/approvals");
  revalidatePath("/campaigns");
  const invite = inviteToken ? ` Private invite link (share only with invited creators): /campaigns/${campaign.slug}?invite=${inviteToken}` : "";
  const message = isAdmin
    ? `“${campaign.title}” was created in the native PACLIPS marketplace and queued for terms review. It stays offline until approved and funded.${invite}`
    : `“${campaign.title}” was submitted for PACLIPS review. It is not live until approved and funded.${invite}`;
  return { ok: true, message };
}

export async function reviewCampaignApplication(formData: FormData) {
  const user = await requireRole("BRAND");
  const parsed = z.object({ applicationId: id, decision: z.enum(["APPROVED", "NOT_ELIGIBLE"]) }).safeParse({ applicationId: formData.get("applicationId"), decision: formData.get("decision") });
  if (!parsed.success) return;
  const application = await prisma.campaignApplication.findFirst({ where: { id: parsed.data.applicationId, status: "PENDING", campaign: { reviewMode: "BRAND", OR: [{ brand: { ownerId: user.id } }, { brand: { members: { some: { userId: user.id, role: { in: ["ADMIN", "MODERATOR"] } } } } }] } }, select: { id: true, campaignId: true, userId: true, campaign: { select: { title: true } } } });
  if (!application) return;
  const changed = await prisma.$transaction(async (tx) => {
    const updated = await tx.campaignApplication.updateMany({ where: { id: application.id, status: "PENDING" }, data: { status: parsed.data.decision, reviewedById: user.id, reviewedAt: new Date() } });
    if (!updated.count) return false;
    if (parsed.data.decision === "APPROVED") await tx.campaignMember.upsert({ where: { campaignId_userId: { campaignId: application.campaignId, userId: application.userId } }, create: { campaignId: application.campaignId, userId: application.userId, status: "JOINED" }, update: { status: "JOINED", joinedAt: new Date() } });
    const approved = parsed.data.decision === "APPROVED";
    await tx.notification.create({ data: { userId: application.userId, type: "CAMPAIGN", title: approved ? "Campaign application approved" : "Campaign application update", body: approved ? `Your application for “${application.campaign.title}” was approved. The campaign brief is available in your workspace.` : `Your application for “${application.campaign.title}” was reviewed and marked not eligible.` } });
    await tx.auditLog.create({ data: { actorId: user.id, action: `BRAND_CAMPAIGN_APPLICATION_${parsed.data.decision}`, entityType: "CAMPAIGN_APPLICATION", entityId: application.id, details: { campaignId: application.campaignId, creatorId: application.userId } } });
    return true;
  });
  if (changed) { revalidatePath("/brand"); revalidatePath("/dashboard"); revalidatePath("/campaigns"); }
}

export async function reviewBrandSubmission(formData: FormData) {
  const user = await requireRole("BRAND");
  const parsed = z.object({ submissionId: id, decision: z.enum(["APPROVE", "REJECT", "CHANGES_REQUESTED", "NEEDS_PUBLIC_ACCESS", "MANUAL_REVIEW_REQUIRED"]), reason: z.string().trim().max(500).optional().default("") }).safeParse({ submissionId: formData.get("submissionId"), decision: formData.get("decision"), reason: formData.get("reason") ?? "" });
  if (!parsed.success || parsed.data.decision !== "APPROVE" && parsed.data.reason.length < 3) return;
  const item = await prisma.submission.findFirst({ where: { id: parsed.data.submissionId, contentReviewStatus: { in: ["PENDING_REVIEW", "NEEDS_PUBLIC_ACCESS", "MANUAL_REVIEW_REQUIRED", "CHANGES_REQUESTED", "PASSED"] }, campaign: { reviewMode: "BRAND", OR: [{ brand: { ownerId: user.id } }, { brand: { members: { some: { userId: user.id, role: { in: ["ADMIN", "MODERATOR"] } } } } }] } }, select: { id: true, userId: true, campaignId: true, campaign: { select: { title: true, brief: true, rules: true } } } });
  if (!item) return;
  if (parsed.data.decision === "REJECT" && !rejectionReasonMatchesBrief(item.campaign.brief, item.campaign.rules, parsed.data.reason)) return;
  const decision = parsed.data.decision === "APPROVE" ? "PASSED" : parsed.data.decision === "REJECT" ? "REJECTED" : parsed.data.decision;
  const title = decision === "PASSED" ? "Content review passed" : decision === "NEEDS_PUBLIC_ACCESS" ? "Public access needed" : decision === "MANUAL_REVIEW_REQUIRED" ? "Manual content recheck required" : decision === "CHANGES_REQUESTED" ? "Content changes requested" : "Content review rejected";
  const body = decision === "PASSED"
    ? `A human reviewer accepted the content of your post for “${item.campaign.title}”. This is only a content-review decision; eligibility, earnings, and payout are handled separately.`
    : decision === "NEEDS_PUBLIC_ACCESS"
      ? `A reviewer could not access your post for “${item.campaign.title}”. Make the same post public, then tell PACLIPS within 48 hours. Public access alone does not approve the content.`
      : decision === "MANUAL_REVIEW_REQUIRED"
        ? `A reviewer requested a manual content recheck for “${item.campaign.title}”. No financial state was changed.`
        : decision === "CHANGES_REQUESTED"
          ? `A reviewer requested changes to your post for “${item.campaign.title}”. ${parsed.data.reason}`
          : `A reviewer rejected the content for “${item.campaign.title}”. ${parsed.data.reason}`;
  const changed = await applyContentReviewDecision({
    submissionId: item.id,
    campaignId: item.campaignId,
    decision,
    reason: parsed.data.reason || undefined,
    actorId: user.id,
    actorKind: "BRAND",
    auditAction: `BRAND_CONTENT_REVIEW_${decision}`,
    title,
    body,
    details: parsed.data.reason ? { reason: parsed.data.reason } : undefined,
  });
  if (changed) { revalidatePath("/brand"); revalidatePath("/dashboard"); revalidatePath("/admin/submissions"); }
}

const fundingSchema = z.object({ brandId: id, campaignId: z.preprocess((value) => typeof value === "string" && !value || value === null ? undefined : value, id.optional()), amount: moneyInput, reference: z.string().trim().max(120).optional().default("") });

export async function requestFunding(_previous: BrandActionState, formData: FormData): Promise<BrandActionState> {
  const user = await requireRole("BRAND");
  const parsed = fundingSchema.safeParse({ brandId: formData.get("brandId"), campaignId: formData.get("campaignId"), amount: formData.get("amount"), reference: formData.get("reference") ?? "" });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Enter a valid funding amount." };
  if (getFundingProvider() !== manualFundingProvider) return { ok: false, message: "The selected payment provider is not enabled. Contact the PACLIPS team." };
  const brand = await prisma.brand.findFirst({ where: { id: parsed.data.brandId, ownerId: user.id }, select: { id: true } });
  if (!brand) return { ok: false, message: "You can only request funding for a brand you manage." };
  const amountCents = cents(parsed.data.amount);
  if (amountCents < 100 || amountCents > 100_000_000) return { ok: false, message: "Funding requests must be between PKR 1.00 and PKR 1,000,000." };
  if (parsed.data.campaignId && !await prisma.campaign.findFirst({ where: { id: parsed.data.campaignId, brandId: brand.id }, select: { id: true } })) return { ok: false, message: "Choose a campaign owned by this brand." };
  const request = await prisma.fundingRequest.create({ data: { brandId: brand.id, campaignId: parsed.data.campaignId ?? null, amountCents, reference: parsed.data.reference || null } });
  const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  await prisma.$transaction([
    prisma.auditLog.create({ data: { actorId: user.id, action: "BRAND_FUNDING_REQUESTED", entityType: "FUNDING_REQUEST", entityId: request.id, details: { amountCents, campaignId: request.campaignId, referenceProvided: Boolean(request.reference) } } }),
    ...(admins.length ? [prisma.notification.createMany({ data: admins.map((admin) => ({ userId: admin.id, type: "GENERAL" as const, title: "Brand funding request", body: "A brand requested manual bank transfer instructions or receipt confirmation." })) })] : []),
  ]);
  revalidatePath("/brand");
  revalidatePath("/brand/billing");
  return { ok: true, message: "Funding request sent. The PACLIPS team will share bank transfer instructions and confirm receipt; no balance or campaign budget has changed yet." };
}

const campaignActionSchema = z.object({ campaignId: id, action: z.enum(["PAUSE", "RESUME"]) });
export async function changeCampaignState(formData: FormData): Promise<void> {
  const user = await requireRole("BRAND");
  const parsed = campaignActionSchema.safeParse({ campaignId: formData.get("campaignId"), action: formData.get("action") });
  if (!parsed.success) return;
  const campaign = await prisma.campaign.findFirst({ where: { id: parsed.data.campaignId, brand: { ownerId: user.id } }, select: { id: true, status: true, spentCents: true, budgetCents: true, targetPrizePoolCents: true, fundedCents: true, fundingConfirmedAt: true, termsReviewedAt: true, endsAt: true } });
  if (!campaign || !["ACTIVE", "PAUSED"].includes(campaign.status)) return;
  const status = parsed.data.action === "PAUSE" && campaign.status === "ACTIVE" ? "PAUSED" : parsed.data.action === "RESUME" && campaign.status === "PAUSED" ? "ACTIVE" : null;
  if (!status || status === "ACTIVE" && (!isCampaignReadyForCreators(campaign) || campaignPoolCents(campaign) > 0 && campaign.spentCents >= campaignPoolCents(campaign) || campaign.endsAt && campaign.endsAt <= new Date())) return;
  await prisma.$transaction([
    prisma.campaign.update({ where: { id: campaign.id }, data: { status } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: status === "PAUSED" ? "BRAND_CAMPAIGN_PAUSED" : "BRAND_CAMPAIGN_RESUMED", entityType: "CAMPAIGN", entityId: campaign.id } }),
  ]);
  revalidatePath("/brand");
}

export async function manageBrandMember(formData: FormData) {
  const user = await requireRole("BRAND");
  const parsed = z.object({
    brandId: id,
    email: z.email().max(160),
    role: z.enum(["ADMIN", "MODERATOR"]).default("MODERATOR"),
    action: z.enum(["ADD", "REMOVE"]).default("ADD"),
  }).safeParse({ brandId: formData.get("brandId"), email: formData.get("email"), role: formData.get("role") ?? "MODERATOR", action: formData.get("action") ?? "ADD" });
  if (!parsed.success) return;
  const brand = await prisma.brand.findFirst({ where: { id: parsed.data.brandId, ownerId: user.id }, select: { id: true, ownerId: true } });
  if (!brand) return;
  const invited = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() }, select: { id: true } });
  if (!invited) return;
  if (invited.id === brand.ownerId) return;
  if (parsed.data.action === "REMOVE") {
    await prisma.$transaction([
      prisma.brandMember.deleteMany({ where: { brandId: brand.id, userId: invited.id } }),
      prisma.auditLog.create({ data: { actorId: user.id, action: "BRAND_MEMBER_REMOVED", entityType: "BRAND", entityId: brand.id, details: { userId: invited.id } } }),
    ]);
  } else {
    await prisma.$transaction([
      prisma.brandMember.upsert({ where: { brandId_userId: { brandId: brand.id, userId: invited.id } }, create: { brandId: brand.id, userId: invited.id, role: parsed.data.role }, update: { role: parsed.data.role } }),
      prisma.auditLog.create({ data: { actorId: user.id, action: "BRAND_MEMBER_ADDED", entityType: "BRAND", entityId: brand.id, details: { userId: invited.id, role: parsed.data.role } } }),
    ]);
  }
  revalidatePath("/brand");
}

const briefSchema = z.object({ campaignId: id, title: z.string().trim().min(4).max(100), brief: z.string().trim().min(40).max(5000) });
export async function updateCampaignBrief(formData: FormData): Promise<void> {
  const user = await requireRole("BRAND");
  const parsed = briefSchema.safeParse({ campaignId: formData.get("campaignId"), title: formData.get("title"), brief: formData.get("brief") });
  if (!parsed.success) return;
  const campaign = await prisma.campaign.findFirst({ where: { id: parsed.data.campaignId, brand: { ownerId: user.id }, status: { in: ["DRAFT", "PENDING_REVIEW"] } }, select: { id: true } });
  if (!campaign) return;
  await prisma.$transaction([
    prisma.campaign.update({ where: { id: campaign.id }, data: { title: parsed.data.title, brief: parsed.data.brief } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "BRAND_CAMPAIGN_BRIEF_UPDATED", entityType: "CAMPAIGN", entityId: campaign.id } }),
  ]);
  revalidatePath("/brand");
}
