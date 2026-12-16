"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export type SocialActionState = { ok: boolean; message: string };
const platforms = z.enum(["TIKTOK", "INSTAGRAM", "YOUTUBE"]);

export async function requestSocialVerification(_previous: SocialActionState, formData: FormData): Promise<SocialActionState> {
  const user = await requireRole("CREATOR");
  const parsed = z.object({ platform: platforms, handle: z.string().trim().regex(/^@?[A-Za-z0-9._-]{2,50}$/) }).safeParse({ platform: formData.get("platform"), handle: formData.get("handle") });
  if (!parsed.success) return { ok: false, message: "Enter a valid platform username." };
  const handle = parsed.data.handle.replace(/^@/, "");
  const code = `PACLIPS-${randomBytes(4).toString("hex").toUpperCase()}`;
  const conflict = await prisma.socialAccount.findUnique({ where: { platform_handle: { platform: parsed.data.platform, handle } }, select: { creatorProfile: { select: { userId: true } } } });
  if (conflict && conflict.creatorProfile.userId !== user.id) return { ok: false, message: "That public handle is already linked to another creator." };
  try {
    await prisma.socialVerificationRequest.create({ data: { userId: user.id, platform: parsed.data.platform, handle, verificationCode: code } });
  } catch {
    return { ok: false, message: "We could not create that verification request. Try another handle." };
  }
  await prisma.auditLog.create({ data: { actorId: user.id, action: "CREATOR_SOCIAL_VERIFICATION_REQUESTED", entityType: "SOCIAL_ACCOUNT", details: { platform: parsed.data.platform, handle } } });
  revalidatePath("/dashboard");
  return { ok: true, message: `Add ${code} to your public profile bio, then ask PACLIPS to verify it.` };
}
