"use server";

import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { sendMail } from "@/server/leads/mailer";

const idSchema = z.string().trim().min(1).max(40);
const otpSchema = z.string().trim().regex(/^\d{6}$/);
const maxAttempts = 5;

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

function matchesCode(code: string, hash: string) {
  const candidate = Buffer.from(hashCode(code));
  const stored = Buffer.from(hash);
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
}

function finish(message: string): never {
  revalidatePath("/dashboard");
  redirect(`/dashboard?otp=${encodeURIComponent(message)}`);
}

async function requireOtpCampaign(campaignId: string) {
  const user = await requireRole("CREATOR");
  const member = await prisma.campaignMember.findUnique({ where: { campaignId_userId: { campaignId, userId: user.id } }, select: { status: true, campaign: { select: { title: true, requirePostingOtp: true } } } });
  if (!member || !["JOINED", "ACTIVE"].includes(member.status) || !member.campaign.requirePostingOtp) return null;
  return { user, campaign: member.campaign };
}

export async function requestPostingOtp(formData: FormData) {
  const parsed = idSchema.safeParse(formData.get("campaignId"));
  if (!parsed.success) finish("This posting OTP request is invalid.");
  const context = await requireOtpCampaign(parsed.data);
  if (!context) finish("Join this campaign first to request a posting OTP.");
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + 10 * 60 * 1000);
  const codePreview = process.env.DB_ENVIRONMENT === "qa" ? code : null;
  await prisma.postingInstructionOtp.upsert({
    where: { campaignId_userId: { campaignId: parsed.data, userId: context.user.id } },
    create: { campaignId: parsed.data, userId: context.user.id, codeHash: hashCode(code), codePreview, attempts: 0, issuedAt, expiresAt },
    update: { codeHash: hashCode(code), codePreview, attempts: 0, issuedAt, expiresAt, verifiedAt: null },
  });
  await prisma.notification.create({ data: { userId: context.user.id, type: "CAMPAIGN", title: "Posting OTP issued", body: `A posting OTP for ${context.campaign.title} is ready. Check your email for the code; it expires in 10 minutes.` } }).catch(() => null);
  const owner = await prisma.user.findUnique({ where: { id: context.user.id }, select: { email: true } });
  if (owner?.email) await sendMail({ to: owner.email, subject: `PACLIPS posting OTP: ${context.campaign.title}`, text: `Your posting OTP is ${code}. It expires in 10 minutes.` }).catch(() => ({ status: "failed" as const }));
  finish("A new posting OTP was issued. Check your email; it expires in 10 minutes.");
}

export async function verifyPostingOtp(formData: FormData) {
  const parsed = z.object({ campaignId: idSchema, otp: otpSchema }).safeParse({ campaignId: formData.get("campaignId"), otp: formData.get("otp") });
  if (!parsed.success) finish("Enter the 6-digit posting OTP.");
  const context = await requireOtpCampaign(parsed.data.campaignId);
  if (!context) finish("Join this campaign first to verify a posting OTP.");
  const row = await prisma.postingInstructionOtp.findUnique({ where: { campaignId_userId: { campaignId: parsed.data.campaignId, userId: context.user.id } }, select: { id: true, codeHash: true, attempts: true, expiresAt: true, verifiedAt: true } });
  if (!row) finish("Request a posting OTP before verifying.");
  if (row.verifiedAt) finish("Your posting OTP is already verified.");
  if (row.expiresAt <= new Date() || row.attempts >= maxAttempts) finish("This posting OTP has expired or has too many attempts. Request a new one.");
  if (!matchesCode(parsed.data.otp, row.codeHash)) {
    await prisma.postingInstructionOtp.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    finish("That posting OTP is incorrect. Check it and try again.");
  }
  await prisma.postingInstructionOtp.update({ where: { id: row.id }, data: { verifiedAt: new Date() } });
  await prisma.auditLog.create({ data: { actorId: context.user.id, action: "CREATOR_POSTING_OTP_VERIFIED", entityType: "CAMPAIGN", entityId: parsed.data.campaignId } });
  finish("Posting OTP verified. Posting instructions are now visible.");
}
