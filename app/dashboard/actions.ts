"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { requireRole } from "@/lib/authz";
import { campaignPoolCents, isCampaignReadyForCreators } from "@/lib/campaign-economics";
import { botRiskScore, postHandleFromUrl, submissionPrecheck } from "@/lib/submission-review";
import { prisma } from "@/lib/prisma";
import { enqueueAgentEvent } from "@/server/agent/webhooks";
import { applySubmissionDecision } from "@/server/submissions/decision";
import { env } from "@/lib/env";
import { viewProvider } from "@/server/views/provider";
import { applyReviewSla } from "@/server/submissions/review-sla";
import { constantTimeEqual } from "@/server/security/guards";

const idSchema = z.string().trim().min(1).max(40);
const urlSchema = z.string().trim().url().max(500).refine((value) => {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password && !url.port; } catch { return false; }
}, "Use a valid secure post URL.");

function parsePostUrls(formData: FormData) {
  const raw = [String(formData.get("urls") ?? ""), String(formData.get("url") ?? "")].join("\n");
  return [...new Set(raw.split(/[\r\n,\s]+/).map((value) => value.trim()).filter(Boolean))].slice(0, 5);
}

export type CreatorActionState = { ok: boolean; message: string };

type CampaignReviewContext = { brandId: string; title: string; reviewMode: "ADMIN" | "BRAND" };

async function notifyCampaignReviewers(
  tx: Prisma.TransactionClient,
  campaign: CampaignReviewContext,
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
    await tx.notification.createMany({
      data: reviewers.map((reviewer) => ({ userId: reviewer.id, type: "SUBMISSION" as const, title, body })),
    });
  }
}

export async function joinCampaign(_previous: CreatorActionState, formData: FormData): Promise<CreatorActionState> {
  const user = await requireRole("CREATOR");
  const parsed = z.object({ campaignId: idSchema, inviteToken: z.string().max(100).optional().default("") }).safeParse({ campaignId: formData.get("campaignId"), inviteToken: formData.get("inviteToken") ?? "" });
  if (!parsed.success) return { ok: false, message: "This campaign link is invalid." };
  await applyReviewSla(parsed.data.campaignId);
  const now = new Date();
  const campaign = await prisma.campaign.findFirst({ where: { id: parsed.data.campaignId, status: "ACTIVE", brand: { slug: { not: "paclips-house" } }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }, { OR: [{ startsAt: null }, { startsAt: { lte: now } }] }] }, select: { id: true, title: true, accessType: true, inviteToken: true, budgetPausedByOverdue: true, targetPrizePoolCents: true, budgetCents: true, fundedCents: true, fundingConfirmedAt: true, termsReviewedAt: true } });
  if (!campaign) return { ok: false, message: "This campaign is no longer open to join." };
  if (!isCampaignReadyForCreators(campaign)) return { ok: false, message: "This campaign is waiting for final PACLIPS review and confirmed full funding." };
  if (campaign.budgetPausedByOverdue) return { ok: false, message: "This campaign is paused until its submission review queue catches up." };
  if (campaign.accessType === "PRIVATE" && !constantTimeEqual(parsed.data.inviteToken, campaign.inviteToken)) return { ok: false, message: "This private campaign requires a valid invite link." };
  if (campaign.accessType === "APPLICATION") return { ok: false, message: "This campaign requires an application. Use the application form on its campaign page." };
  await prisma.$transaction(async (tx) => {
    await tx.campaignMember.upsert({ where: { campaignId_userId: { campaignId: campaign.id, userId: user.id } }, create: { campaignId: campaign.id, userId: user.id, status: "JOINED" }, update: { status: "JOINED", joinedAt: new Date() } });
    await tx.auditLog.create({ data: { actorId: user.id, action: "CAMPAIGN_JOINED", entityType: "CAMPAIGN", entityId: campaign.id } });
    const admins = await tx.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
    if (admins.length) {
      await tx.notification.createMany({ data: admins.map((admin) => ({ userId: admin.id, type: "SUBMISSION" as const, title: "Creator joined a campaign", body: `A creator joined “${campaign.title}” and can now submit clips.` })) });
    }
  });
  revalidatePath("/dashboard");
  return { ok: true, message: "You joined this campaign. The brief and submission form are ready in your workspace." };
}

export async function applyToCampaign(_previous: CreatorActionState, formData: FormData): Promise<CreatorActionState> {
  const user = await requireRole("CREATOR");
  const parsed = z.object({ campaignId: idSchema, socialAccountId: idSchema, inviteToken: z.string().max(100).optional().default(""), answers: z.string().max(8000) }).safeParse({ campaignId: formData.get("campaignId"), socialAccountId: formData.get("socialAccountId"), inviteToken: formData.get("inviteToken") ?? "", answers: formData.get("answers") });
  if (!parsed.success) return { ok: false, message: "Choose a connected account and answer the campaign questions." };
  let answers: unknown;
  try { answers = JSON.parse(parsed.data.answers); } catch { return { ok: false, message: "The application answers are invalid." }; }
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) return { ok: false, message: "The application answers are invalid." };
  const account = await prisma.socialAccount.findFirst({ where: { id: parsed.data.socialAccountId, verified: true, creatorProfile: { userId: user.id } }, select: { id: true, platform: true } });
  if (!account) return { ok: false, message: "Applications require one of your connected, verified accounts." };
  await applyReviewSla(parsed.data.campaignId);
  const campaign = await prisma.campaign.findFirst({ where: { id: parsed.data.campaignId, status: "ACTIVE", accessType: "APPLICATION", platforms: { has: account.platform }, brand: { slug: { not: "paclips-house" } }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] }, { OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }] }] }, select: { id: true, title: true, brandId: true, reviewMode: true, applicationQuestions: true, budgetPausedByOverdue: true, targetPrizePoolCents: true, budgetCents: true, fundedCents: true, fundingConfirmedAt: true, termsReviewedAt: true } });
  if (!campaign) return { ok: false, message: "This application is unavailable or the account platform is not eligible." };
  if (!isCampaignReadyForCreators(campaign)) return { ok: false, message: "This campaign is waiting for final PACLIPS review and confirmed full funding." };
  if (campaign.budgetPausedByOverdue) return { ok: false, message: "This campaign is paused until its submission review queue catches up." };
  const normalizedAnswers: Record<string, string> = {};
  for (const question of campaign.applicationQuestions) {
    const value = (answers as Record<string, unknown>)[question];
    if (typeof value !== "string" || !value.trim() || value.length > 1000) return { ok: false, message: `Please answer: ${question}` };
    normalizedAnswers[question] = value.trim();
  }
  try {
    await prisma.$transaction(async (tx) => {
      const application = await tx.campaignApplication.create({ data: { campaignId: campaign.id, userId: user.id, socialAccountId: account.id, answers: normalizedAnswers } });
      await tx.auditLog.create({ data: { actorId: user.id, action: "CREATOR_CAMPAIGN_APPLIED", entityType: "CAMPAIGN_APPLICATION", entityId: application.id } });
      await notifyCampaignReviewers(
        tx,
        campaign,
        "Campaign application submitted",
        `A creator applied to “${campaign.title}” and is waiting for review.`,
      );
    });
  } catch {
    return { ok: false, message: "You already applied or the application could not be saved." };
  }
  revalidatePath("/dashboard");
  return { ok: true, message: "Your application is waiting for campaign review." };
}

function platformForPost(rawUrl: string): { platform: "TIKTOK" | "INSTAGRAM" | "YOUTUBE"; canonicalUrl: string } | null {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let platform: "TIKTOK" | "INSTAGRAM" | "YOUTUBE" | null = null;
    if ((host === "tiktok.com" || host.endsWith(".tiktok.com")) && (/\/.*\/video\/\d+/.test(url.pathname) || /^\/t\//.test(url.pathname))) platform = "TIKTOK";
    if ((host === "instagram.com" || host.endsWith(".instagram.com")) && /^\/(p|reel|reels|tv)\/[^/]+/i.test(url.pathname)) platform = "INSTAGRAM";
    if (host === "youtu.be" && /^\/[^/]+/.test(url.pathname)) platform = "YOUTUBE";
    if ((host === "youtube.com" || host.endsWith(".youtube.com")) && (/^\/(shorts|live|embed)\/[^/]+/.test(url.pathname) || url.pathname === "/watch" && url.searchParams.has("v"))) platform = "YOUTUBE";
    if (platform) {
      url.hash = "";
      const videoId = platform === "YOUTUBE" && url.pathname === "/watch" ? url.searchParams.get("v") : null;
      url.search = videoId ? `?v=${encodeURIComponent(videoId)}` : "";
      return { platform, canonicalUrl: url.toString() };
    }
    return null;
  } catch { return null; }
}

const campaignSelect = { title: true, brandId: true, brand: { select: { slug: true } }, reviewMode: true, requireVerifiedSocial: true, trackFromSubmission: true, submissionWindowMinutes: true, requirePostingOtp: true, allowResubmission: true, platforms: true, spentCents: true, budgetCents: true, targetPrizePoolCents: true, fundedCents: true, fundingConfirmedAt: true, termsReviewedAt: true, draftApprovalRequired: true, autoFlagThreshold: true, reviewDeadlineHours: true, budgetPausedByOverdue: true } as const;

type Baseline = { baselineViews: number; flags: string[]; baselineSnapshot?: { views: number; source: string }; error?: string };

async function captureBaseline(campaign: { trackFromSubmission: boolean; submissionWindowMinutes: number | null }, rawUrl: string, platform: "TIKTOK" | "INSTAGRAM" | "YOUTUBE", now: Date): Promise<Baseline> {
  const baseline: Baseline = { baselineViews: 0, flags: [] };
  if (!campaign.trackFromSubmission && !campaign.submissionWindowMinutes) return baseline;
  const recencyFlag = "PUBLISH_TIME_UNAVAILABLE: reviewer must check the campaign recency requirement";
  try {
    const providerResult = await viewProvider.getViews(rawUrl, platform);
    if (providerResult.supported) {
      if (campaign.trackFromSubmission) {
        baseline.baselineViews = providerResult.views;
        baseline.baselineSnapshot = { views: providerResult.views, source: `BASELINE_${providerResult.source}` };
      }
      if (campaign.submissionWindowMinutes) {
        if (providerResult.publishedAt && Number.isFinite(Date.parse(providerResult.publishedAt))) {
          const age = now.getTime() - Date.parse(providerResult.publishedAt);
          if (age < 0 || age > campaign.submissionWindowMinutes * 60_000) {
            baseline.error = `This campaign accepts posts published within ${campaign.submissionWindowMinutes} minutes.`;
            return baseline;
          }
        } else baseline.flags.push(recencyFlag);
      }
    } else {
      if (campaign.trackFromSubmission) {
        baseline.error = "This campaign requires a supported view provider to capture a baseline before submission.";
        return baseline;
      }
      if (campaign.submissionWindowMinutes) baseline.flags.push(recencyFlag);
    }
  } catch {
    if (campaign.trackFromSubmission) {
      baseline.error = "A view baseline could not be captured. Try again later or contact PACLIPS.";
      return baseline;
    }
    if (campaign.submissionWindowMinutes) baseline.flags.push(recencyFlag);
  }
  return baseline;
}

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

function matchesCode(code: string, hash: string) {
  const candidate = Buffer.from(hashCode(code));
  const stored = Buffer.from(hash);
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
}

type OtpResolution = { ok: true; otpId: string | null; verify: false } | { ok: true; otpId: string; verify: true } | { ok: false; message: string };

async function resolvePostingOtp(userId: string, campaignId: string, required: boolean, providedCode: string): Promise<OtpResolution> {
  if (!required) return { ok: true, otpId: null, verify: false };
  const row = await prisma.postingInstructionOtp.findUnique({ where: { campaignId_userId: { campaignId, userId } }, select: { id: true, codeHash: true, attempts: true, expiresAt: true, verifiedAt: true } });
  if (!row) return { ok: false, message: "Request and verify a posting OTP in your workspace before submitting." };
  if (row.verifiedAt) return { ok: true, otpId: row.id, verify: false };
  if (row.expiresAt <= new Date() || row.attempts >= 5) return { ok: false, message: "Your posting OTP expired or has too many attempts. Request a new one." };
  if (!providedCode) return { ok: false, message: "Enter your posting OTP or verify it in your workspace before submitting." };
  if (!/^\d{6}$/.test(providedCode) || !matchesCode(providedCode, row.codeHash)) {
    await prisma.postingInstructionOtp.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    return { ok: false, message: "That posting OTP is incorrect." };
  }
  return { ok: true, otpId: row.id, verify: true };
}

export async function submitClip(_previous: CreatorActionState, formData: FormData): Promise<CreatorActionState> {
  const user = await requireRole("CREATOR");
  const urls = parsePostUrls(formData);
  const parsed = z.object({
    campaignId: idSchema,
    urls: z.array(urlSchema).min(1).max(5),
    socialAccountId: z.string().trim().max(40).optional().default(""),
    otp: z.string().trim().max(6).optional().default(""),
    requirementsAccepted: z.literal("yes"),
    draftId: z.string().trim().max(40).optional().default(""),
  }).safeParse({ campaignId: formData.get("campaignId"), urls, socialAccountId: formData.get("socialAccountId") ?? "", otp: formData.get("otp") ?? "", requirementsAccepted: formData.get("requirementsAccepted"), draftId: formData.get("draftId") ?? "" });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confirm the brief rules and enter up to five public post URLs." };
  await applyReviewSla(parsed.data.campaignId);
  const posts = parsed.data.urls.map((url) => platformForPost(url));
  if (posts.some((post) => !post)) return { ok: false, message: "Use valid TikTok, Instagram, or YouTube post URLs only." };
  const validPosts = posts.filter((post): post is { platform: "TIKTOK" | "INSTAGRAM" | "YOUTUBE"; canonicalUrl: string } => Boolean(post));
  if (new Set(validPosts.map((post) => post.platform)).size > 1) return { ok: false, message: "Submit links from one platform at a time." };
  const platform = validPosts[0].platform;
  const now = new Date();
  const member = await prisma.campaignMember.findFirst({ where: { campaignId: parsed.data.campaignId, userId: user.id, status: { in: ["JOINED", "ACTIVE"] }, campaign: { status: "ACTIVE", platforms: { has: platform }, brand: { slug: { not: "paclips-house" } }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }, { OR: [{ startsAt: null }, { startsAt: { lte: now } }] }] } }, select: { campaignId: true, campaign: { select: campaignSelect } } });
  if (!member) return { ok: false, message: "Join this campaign first and use one of its supported platforms." };
  if (!isCampaignReadyForCreators(member.campaign)) return { ok: false, message: "This campaign is not accepting clips until PACLIPS review and full funding are confirmed." };
  if (member.campaign.budgetPausedByOverdue) return { ok: false, message: "This campaign is paused until its review queue catches up." };
  if (campaignPoolCents(member.campaign) > 0 && member.campaign.spentCents >= campaignPoolCents(member.campaign)) return { ok: false, message: "This campaign's prize pool has been fully used and is not accepting new clips." };
  let draft: { id: string; socialAccountId: string | null } | null = null;
  if (member.campaign.draftApprovalRequired) {
    if (!parsed.data.draftId) return { ok: false, message: "Upload a draft and wait for pre-approval before submitting the public post." };
    draft = await prisma.draftSubmission.findFirst({ where: { id: parsed.data.draftId, campaignId: member.campaignId, userId: user.id, status: "APPROVED" }, select: { id: true, socialAccountId: true } });
    if (!draft) return { ok: false, message: "Choose an approved draft for this campaign." };
  }
  const verificationRequired = env.REQUIRE_VERIFIED_SOCIAL === "true" || member.campaign.requireVerifiedSocial;
  const selectedAccountId = parsed.data.socialAccountId || draft?.socialAccountId || "";
  let socialAccount: { id: string; handle: string } | null = null;
  if (verificationRequired && !selectedAccountId) return { ok: false, message: "Choose a connected, verified account before submitting." };
  if (selectedAccountId) {
    socialAccount = await prisma.socialAccount.findFirst({ where: { id: selectedAccountId, creatorProfile: { userId: user.id }, platform, verified: true }, select: { id: true, handle: true } });
    if (!socialAccount) return { ok: false, message: `Choose your verified ${platform.toLowerCase()} account.` };
  }
  const duplicates = await prisma.submission.findMany({ where: { url: { in: validPosts.map((post) => post.canonicalUrl) } }, select: { url: true }, take: 1 });
  if (duplicates.length) return { ok: false, message: "One of these post URLs has already been submitted." };
  const otp = await resolvePostingOtp(user.id, member.campaignId, member.campaign.requirePostingOtp, parsed.data.otp);
  if (!otp.ok) return { ok: false, message: otp.message };
  const baselineRequired = member.campaign.trackFromSubmission || Boolean(member.campaign.submissionWindowMinutes);
  const reviewDueAt = new Date(now.getTime() + Math.max(1, member.campaign.reviewDeadlineHours) * 3_600_000);
  const prepared = await Promise.all(validPosts.map(async (post) => {
    const baseline = await captureBaseline(member.campaign, post.canonicalUrl, platform, now);
    if (baseline.error) return { error: baseline.error };
    const linkedHandle = postHandleFromUrl(post.canonicalUrl, platform);
    const flags = [...baseline.flags];
    if (verificationRequired && socialAccount && !linkedHandle) flags.push("ACCOUNT_MATCH_UNAVAILABLE: reviewer must confirm the connected profile");
    if (socialAccount && linkedHandle && socialAccount.handle.toLowerCase().replace(/^@/, "") !== linkedHandle) return { error: "This post profile does not match the connected, verified account." };
    const precheck = submissionPrecheck({
      reviewMode: member.campaign.reviewMode,
      requireVerifiedSocial: verificationRequired,
      requirePostingOtp: member.campaign.requirePostingOtp,
      baselineRequired,
      flags,
      socialAccountId: socialAccount?.id,
      socialHandle: socialAccount?.handle,
      linkedHandle,
      otpVerified: Boolean(otp.otpId),
      baselineCaptured: Boolean(baseline.baselineSnapshot),
      publicUrl: post.canonicalUrl,
    });
    const risk = botRiskScore({
      flags,
      verifiedAccountLinked: Boolean(socialAccount),
      verifiedRequired: verificationRequired,
      handleMatches: precheck.checks.find((check) => check.label === "Profile handle matches")?.ok ?? false,
      otpRequired: member.campaign.requirePostingOtp,
      otpVerified: Boolean(otp.otpId),
      baselineRequired,
      baselineCaptured: Boolean(baseline.baselineSnapshot),
      publicUrl: post.canonicalUrl,
    });
    const risky = risk.score >= member.campaign.autoFlagThreshold;
    const finalFlags = risky ? [...flags, `BOT_RISK_${risk.score}: ${risk.reasons.slice(0, 3).join("; ") || "automated risk signal"}`] : flags;
    return { post, baseline, flags: finalFlags, precheck, risk, risky, autoApprove: env.AUTO_APPROVE_SUBMISSIONS === "true" && precheck.passed && !risky };
  }));
  const failed = prepared.find((row): row is { error: string } => "error" in row && Boolean(row.error));
  if (failed) return { ok: false, message: failed.error };
  const ready = prepared.filter((row) => !("error" in row)) as Exclude<(typeof prepared)[number], { error: string }>[];
  let created: { id: string; campaignId: string; platform: "TIKTOK" | "INSTAGRAM" | "YOUTUBE" }[] = [];
  try {
    created = await prisma.$transaction(async (tx) => {
      if (otp.verify) {
        const verified = await tx.postingInstructionOtp.updateMany({ where: { id: otp.otpId, verifiedAt: null, expiresAt: { gt: now } }, data: { verifiedAt: now } });
        if (!verified.count) throw new Error("OTP_INVALID");
      }
      const rows: { id: string; campaignId: string; platform: "TIKTOK" | "INSTAGRAM" | "YOUTUBE" }[] = [];
      for (const item of ready) {
        const submission = await tx.submission.create({
          data: {
            campaignId: member.campaignId,
            userId: user.id,
            platform: item.post.platform,
            url: item.post.canonicalUrl,
            baselineViews: item.baseline.baselineViews,
            socialAccountId: socialAccount?.id,
            flags: item.flags,
            otpReference: otp.otpId,
            draftId: draft?.id,
            botScore: item.risk.score,
            botScoredAt: now,
            payoutFrozen: item.risky,
            reviewDueAt,
            ...(item.baseline.baselineSnapshot ? { snapshots: { create: item.baseline.baselineSnapshot } } : {}),
          },
          select: { id: true, campaignId: true, platform: true },
        });
        rows.push(submission);
        await tx.auditLog.create({ data: { actorId: user.id, action: "CREATOR_SUBMISSION_CREATED", entityType: "SUBMISSION", entityId: submission.id, details: { autoApprove: item.autoApprove, confidence: item.precheck.confidence, botScore: item.risk.score } } });
      }
      if (draft) await tx.draftSubmission.updateMany({ where: { id: draft.id, status: "APPROVED" }, data: { status: "POSTED" } });
      const manual = rows.filter((_, index) => !ready[index].autoApprove);
      if (manual.length) {
        await notifyCampaignReviewers(
          tx,
          member.campaign,
          "Clips submitted for review",
          `${manual.length} new clip${manual.length > 1 ? "s" : ""} for “${member.campaign.title}” are waiting in the review queue.`,
        );
      }
      return rows;
    });
  } catch (error) {
    if (error instanceof Error && error.message === "OTP_INVALID") return { ok: false, message: "Your posting OTP expired. Request a new one in your workspace." };
    return { ok: false, message: "We couldn’t record these posts. Refresh your workspace to check whether they were already submitted." };
  }
  const approved: string[] = [];
  for (let index = 0; index < created.length; index += 1) {
    const submission = created[index];
    const item = ready[index];
    await enqueueAgentEvent("submission.created", { submissionId: submission.id, campaignId: submission.campaignId, platform: submission.platform, automated: item.autoApprove, botScore: item.risk.score });
    if (item.risky) await enqueueAgentEvent("submission.flagged", { submissionId: submission.id, flag: item.flags.at(-1), automated: true, botScore: item.risk.score });
    if (item.autoApprove) {
      await applySubmissionDecision({
        submissionId: submission.id,
        campaignId: submission.campaignId,
        decision: "APPROVED",
        actorId: null,
        actorKind: "AUTO",
        auditAction: "AUTO_SUBMISSION_APPROVED",
        title: "Clip approved",
        body: `Your post for “${member.campaign.title}” was approved by automated review and is eligible for view tracking and earnings.`,
        details: { confidence: item.precheck.confidence, checks: item.precheck.checks.map((check) => ({ label: check.label, ok: check.ok })), botScore: item.risk.score },
      });
      approved.push(submission.id);
    }
  }
  revalidatePath("/dashboard");
  revalidatePath("/admin");
  revalidatePath("/admin/submissions");
  revalidatePath("/brand");
  revalidatePath("/campaigns");
  const flaggedCount = ready.filter((item) => item.risky).length;
  return { ok: true, message: `${created.length} clip${created.length > 1 ? "s" : ""} submitted. ${approved.length} approved automatically${flaggedCount ? ` · ${flaggedCount} flagged for bot-risk review` : ""}${created.length > approved.length ? " · remaining clips are in review" : ""}.` };
}

export async function resubmitClip(_previous: CreatorActionState, formData: FormData): Promise<CreatorActionState> {
  const user = await requireRole("CREATOR");
  const parsed = z.object({ submissionId: idSchema, url: urlSchema, note: z.string().trim().min(1).max(1000), socialAccountId: z.string().trim().max(40).optional().default(""), otp: z.string().trim().max(6).optional().default(""), requirementsAccepted: z.literal("yes") }).safeParse({ submissionId: formData.get("submissionId"), url: formData.get("url"), note: formData.get("note"), socialAccountId: formData.get("socialAccountId") ?? "", otp: formData.get("otp") ?? "", requirementsAccepted: formData.get("requirementsAccepted") });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the resubmission details and post URL." };
  const post = platformForPost(parsed.data.url);
  if (!post) return { ok: false, message: "Use a valid TikTok video, Instagram post/reel, or YouTube video/Short URL." };
  const parent = await prisma.submission.findFirst({ where: { id: parsed.data.submissionId, userId: user.id }, select: { id: true, campaignId: true, url: true, version: true, status: true, appealStatus: true, resubmissions: { select: { id: true }, take: 1 }, campaign: { select: campaignSelect } } });
  if (!parent || !(parent.status === "REJECTED" || parent.appealStatus === "UPHELD")) return { ok: false, message: "Only a rejected clip can be resubmitted." };
  await applyReviewSla(parent.campaignId);
  if (parent.campaign.brand.slug === "paclips-house") return { ok: false, message: "PACLIPS House launch briefs are paused while waiting for a client-funded campaign." };
  if (!parent.campaign.allowResubmission) return { ok: false, message: "This campaign does not allow resubmissions." };
  if (!isCampaignReadyForCreators(parent.campaign)) return { ok: false, message: "This campaign is not accepting resubmissions until PACLIPS review and full funding are confirmed." };
  if (parent.campaign.budgetPausedByOverdue) return { ok: false, message: "This campaign is paused until its review queue catches up." };
  if (parent.resubmissions.length) return { ok: false, message: "This clip already has a resubmission." };
  if (post.canonicalUrl === parent.url) return { ok: false, message: "Use a new post URL for the resubmission." };
  const now = new Date();
  const member = await prisma.campaignMember.findFirst({ where: { campaignId: parent.campaignId, userId: user.id, status: { in: ["JOINED", "ACTIVE"] }, campaign: { status: "ACTIVE", platforms: { has: post.platform }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }, { OR: [{ startsAt: null }, { startsAt: { lte: now } }] }] } }, select: { campaignId: true } });
  if (!member) return { ok: false, message: "Join this campaign first and use one of its supported platforms." };
  if (campaignPoolCents(parent.campaign) > 0 && parent.campaign.spentCents >= campaignPoolCents(parent.campaign)) return { ok: false, message: "This campaign's prize pool has been fully used and is not accepting new clips." };
  if (await prisma.submission.findUnique({ where: { url: post.canonicalUrl }, select: { id: true } })) return { ok: false, message: "This post URL has already been submitted." };
  const verificationRequired = env.REQUIRE_VERIFIED_SOCIAL === "true" || parent.campaign.requireVerifiedSocial;
  let socialAccount: { id: string; handle: string } | null = null;
  if (verificationRequired && !parsed.data.socialAccountId) return { ok: false, message: "Choose a connected, verified account before resubmitting." };
  if (parsed.data.socialAccountId) {
    socialAccount = await prisma.socialAccount.findFirst({ where: { id: parsed.data.socialAccountId, creatorProfile: { userId: user.id }, platform: post.platform, verified: true }, select: { id: true, handle: true } });
    if (!socialAccount) return { ok: false, message: `Choose your verified ${post.platform.toLowerCase()} account.` };
    const linkedHandle = postHandleFromUrl(parsed.data.url, post.platform);
    if (linkedHandle && socialAccount.handle.toLowerCase().replace(/^@/, "") !== linkedHandle) return { ok: false, message: "This post profile does not match the connected, verified account." };
  }
  const baseline = await captureBaseline(parent.campaign, post.canonicalUrl, post.platform, now);
  if (baseline.error) return { ok: false, message: baseline.error };
  if (verificationRequired && socialAccount && !postHandleFromUrl(parsed.data.url, post.platform)) baseline.flags.push("ACCOUNT_MATCH_UNAVAILABLE: reviewer must confirm the connected profile");
  const otp = await resolvePostingOtp(user.id, parent.campaignId, parent.campaign.requirePostingOtp, parsed.data.otp);
  if (!otp.ok) return { ok: false, message: otp.message };
  const linkedHandle = postHandleFromUrl(post.canonicalUrl, post.platform);
  const baselineRequired = parent.campaign.trackFromSubmission || Boolean(parent.campaign.submissionWindowMinutes);
  const precheck = submissionPrecheck({
    reviewMode: parent.campaign.reviewMode,
    requireVerifiedSocial: verificationRequired,
    requirePostingOtp: parent.campaign.requirePostingOtp,
    baselineRequired,
    flags: baseline.flags,
    socialAccountId: socialAccount?.id,
    socialHandle: socialAccount?.handle,
    linkedHandle,
    otpVerified: Boolean(otp.otpId),
    baselineCaptured: Boolean(baseline.baselineSnapshot),
    publicUrl: post.canonicalUrl,
  });
  const risk = botRiskScore({
    flags: baseline.flags,
    verifiedAccountLinked: Boolean(socialAccount),
    verifiedRequired: verificationRequired,
    handleMatches: precheck.checks.find((check) => check.label === "Profile handle matches")?.ok ?? false,
    otpRequired: parent.campaign.requirePostingOtp,
    otpVerified: Boolean(otp.otpId),
    baselineRequired,
    baselineCaptured: Boolean(baseline.baselineSnapshot),
    publicUrl: post.canonicalUrl,
  });
  const risky = risk.score >= parent.campaign.autoFlagThreshold;
  const flags = risky ? [...baseline.flags, `BOT_RISK_${risk.score}: ${risk.reasons.slice(0, 3).join("; ") || "automated risk signal"}`] : baseline.flags;
  const autoApprove = env.AUTO_APPROVE_SUBMISSIONS === "true" && precheck.passed && !risky;
  const reviewDueAt = new Date(now.getTime() + Math.max(1, parent.campaign.reviewDeadlineHours) * 3_600_000);
  let submissionId = "";
  try {
    submissionId = await prisma.$transaction(async (tx) => {
      if (otp.verify) {
        const verified = await tx.postingInstructionOtp.updateMany({ where: { id: otp.otpId, verifiedAt: null, expiresAt: { gt: now } }, data: { verifiedAt: now } });
        if (!verified.count) throw new Error("OTP_INVALID");
      }
      const submission = await tx.submission.create({ data: { campaignId: parent.campaignId, userId: user.id, platform: post.platform, url: post.canonicalUrl, parentSubmissionId: parent.id, version: parent.version + 1, baselineViews: baseline.baselineViews, socialAccountId: socialAccount?.id, flags, otpReference: otp.otpId, botScore: risk.score, botScoredAt: now, payoutFrozen: risky, reviewDueAt, ...(baseline.baselineSnapshot ? { snapshots: { create: baseline.baselineSnapshot } } : {}) } });
      await tx.submissionFeedback.create({ data: { submissionId: submission.id, actorId: user.id, kind: "RESUBMISSION_NOTE", note: parsed.data.note } });
      await tx.auditLog.create({ data: { actorId: user.id, action: "CREATOR_SUBMISSION_RESUBMITTED", entityType: "SUBMISSION", entityId: submission.id, details: { parentSubmissionId: parent.id, version: submission.version, autoApprove, confidence: precheck.confidence } } });
      if (!autoApprove) {
        await notifyCampaignReviewers(
          tx,
          parent.campaign,
          "Creator resubmitted a clip",
          `A creator resubmitted a clip for “${parent.campaign.title}” with a note for review.`,
        );
      }
      return submission.id;
    });
    await enqueueAgentEvent("submission.created", { submissionId, campaignId: parent.campaignId, platform: post.platform, parentSubmissionId: parent.id, automated: autoApprove, botScore: risk.score });
    if (risky) await enqueueAgentEvent("submission.flagged", { submissionId, flag: flags.at(-1), automated: true, botScore: risk.score });
    if (autoApprove) {
      await applySubmissionDecision({
        submissionId,
        campaignId: parent.campaignId,
        decision: "APPROVED",
        actorId: null,
        actorKind: "AUTO",
        auditAction: "AUTO_SUBMISSION_APPROVED",
        title: "Clip approved",
        body: `Your resubmitted post for “${parent.campaign.title}” was approved by automated review and is eligible for view tracking and earnings.`,
        details: { confidence: precheck.confidence, checks: precheck.checks.map((check) => ({ label: check.label, ok: check.ok })), parentSubmissionId: parent.id },
      });
    }
  } catch (error) {
    if (error instanceof Error && error.message === "OTP_INVALID") return { ok: false, message: "Your posting OTP expired. Request a new one in your workspace." };
    return { ok: false, message: "We couldn’t record this resubmission. Refresh your workspace and try again." };
  }
  revalidatePath("/dashboard");
  revalidatePath("/admin/submissions");
  redirect(`/dashboard?notice=${encodeURIComponent(autoApprove ? "Resubmission approved automatically. View tracking is now active." : "Resubmission sent for review. Your previous review history is preserved.")}`);
}

export async function appealSubmission(_previous: CreatorActionState, formData: FormData): Promise<CreatorActionState> {
  const user = await requireRole("CREATOR");
  const parsed = z.object({ submissionId: idSchema, reason: z.string().trim().min(10).max(1000) }).safeParse({ submissionId: formData.get("submissionId"), reason: formData.get("reason") });
  if (!parsed.success) return { ok: false, message: "Explain why you believe the review should be reconsidered (10–1,000 characters)." };
  const item = await prisma.submission.findFirst({ where: { id: parsed.data.submissionId, userId: user.id, status: "REJECTED", appealStatus: null }, select: { id: true, campaignId: true } });
  if (!item) return { ok: false, message: "This submission cannot be appealed again." };
  const changed = await prisma.submission.updateMany({ where: { id: item.id, userId: user.id, status: "REJECTED", appealStatus: null }, data: { appealStatus: "PENDING", appealReason: parsed.data.reason, appealedAt: new Date() } });
  if (!changed.count) return { ok: false, message: "This submission cannot be appealed again." };
  const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  await prisma.$transaction([
    prisma.auditLog.create({ data: { actorId: user.id, action: "CREATOR_SUBMISSION_APPEALED", entityType: "SUBMISSION", entityId: item.id, details: { reason: parsed.data.reason } } }),
    ...(admins.length ? [prisma.notification.createMany({ data: admins.map((admin) => ({ userId: admin.id, type: "SUBMISSION" as const, title: "Submission appeal", body: "A creator requested a second review of a rejected post." })) })] : []),
  ]);
  revalidatePath("/dashboard"); revalidatePath("/admin/submissions");
  return { ok: true, message: "Your appeal was sent for review." };
}
