"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authz";

const userIdSchema = z.string().trim().min(1).max(40);
const roleSchema = z.enum(["CREATOR", "BRAND"]);
const websiteSchema = z.string().trim().url().max(300).refine((value) => {
  try { const u = new URL(value); return u.protocol === "https:" && !u.username && !u.password; } catch { return false; }
}, "Use a valid HTTPS website.");

function refresh() { revalidatePath("/admin/users"); revalidatePath("/admin/approvals"); revalidatePath("/brand"); revalidatePath("/admin"); }

export async function changeUserRole(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ userId: userIdSchema, role: roleSchema }).safeParse({ userId: formData.get("userId"), role: formData.get("role") });
  if (!parsed.success || parsed.data.userId === admin.id) return;
  const target = await prisma.user.findUnique({ where: { id: parsed.data.userId }, select: { id: true, role: true, ownedBrands: { select: { id: true } } } });
  if (!target || target.role === "ADMIN" || target.role === parsed.data.role) return;
  if (parsed.data.role === "CREATOR" && target.ownedBrands.length) return;
  await prisma.$transaction([
    prisma.user.update({ where: { id: target.id }, data: { role: parsed.data.role } }),
    prisma.session.deleteMany({ where: { userId: target.id } }),
    prisma.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_USER_ROLE_CHANGED", entityType: "USER", entityId: target.id, details: { from: target.role, to: parsed.data.role } } }),
  ]);
  refresh();
}

export async function linkBrandToUser(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ userId: userIdSchema, brandId: userIdSchema }).safeParse({ userId: formData.get("userId"), brandId: formData.get("brandId") });
  if (!parsed.success || parsed.data.userId === admin.id) return;
  const [user, brand] = await Promise.all([
    prisma.user.findUnique({ where: { id: parsed.data.userId }, select: { id: true, role: true } }),
    prisma.brand.findUnique({ where: { id: parsed.data.brandId }, select: { id: true, ownerId: true } }),
  ]);
  if (!user || user.role === "ADMIN" || !brand || brand.ownerId && brand.ownerId !== user.id) return;
  await prisma.$transaction([
    prisma.brand.update({ where: { id: brand.id }, data: { ownerId: user.id } }),
    prisma.user.update({ where: { id: user.id }, data: { role: "BRAND" } }),
    prisma.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_BRAND_LINKED_TO_USER", entityType: "BRAND", entityId: brand.id, details: { userId: user.id } } }),
  ]);
  refresh();
}

export async function unlinkBrandFromUser(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ userId: userIdSchema, brandId: userIdSchema }).safeParse({ userId: formData.get("userId"), brandId: formData.get("brandId") });
  if (!parsed.success || parsed.data.userId === admin.id) return;
  const owner = await prisma.user.findUnique({ where: { id: parsed.data.userId }, select: { role: true } });
  if (!owner || owner.role === "ADMIN") return;
  const changed = await prisma.brand.updateMany({ where: { id: parsed.data.brandId, ownerId: parsed.data.userId }, data: { ownerId: null } });
  if (!changed.count) return;
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_BRAND_UNLINKED_FROM_USER", entityType: "BRAND", entityId: parsed.data.brandId, details: { userId: parsed.data.userId } } });
  refresh();
}

export async function createBrandAndLink(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ userId: userIdSchema, name: z.string().trim().min(2).max(100), website: z.preprocess((v) => typeof v === "string" && !v.trim() ? undefined : v, websiteSchema.optional()) }).safeParse({ userId: formData.get("userId"), name: formData.get("name"), website: formData.get("website") });
  if (!parsed.success || parsed.data.userId === admin.id) return;
  const user = await prisma.user.findUnique({ where: { id: parsed.data.userId }, select: { id: true, role: true } });
  if (!user || user.role === "ADMIN") return;
  const slug = `${parsed.data.name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "brand"}-${randomUUID().slice(0, 8)}`;
  await prisma.$transaction(async (tx) => {
    const brand = await tx.brand.create({ data: { name: parsed.data.name, slug, websites: parsed.data.website ? [parsed.data.website] : [], ownerId: user.id } });
    await tx.user.update({ where: { id: user.id }, data: { role: "BRAND" } });
    await tx.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_BRAND_CREATED_AND_LINKED", entityType: "BRAND", entityId: brand.id, details: { userId: user.id } } });
  });
  refresh();
}

export async function setUserSuspension(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ userId: userIdSchema, action: z.enum(["SUSPEND", "UNSUSPEND"]) }).safeParse({ userId: formData.get("userId"), action: formData.get("action") });
  if (!parsed.success || parsed.data.userId === admin.id) return;
  const target = await prisma.user.findUnique({ where: { id: parsed.data.userId }, select: { id: true, role: true, suspendedAt: true } });
  if (!target || Boolean(target.suspendedAt) === (parsed.data.action === "SUSPEND")) return;
  if (parsed.data.action === "SUSPEND" && target.role === "ADMIN") {
    const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", suspendedAt: null } });
    if (activeAdmins <= 1) return;
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: target.id }, data: { suspendedAt: parsed.data.action === "SUSPEND" ? new Date() : null } }),
    ...(parsed.data.action === "SUSPEND" ? [prisma.session.deleteMany({ where: { userId: target.id } })] : []),
    prisma.auditLog.create({ data: { actorId: admin.id, action: parsed.data.action === "SUSPEND" ? "ADMIN_USER_SUSPENDED" : "ADMIN_USER_UNSUSPENDED", entityType: "USER", entityId: target.id } }),
  ]);
  refresh();
}

export async function anonymizeUserAccount(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const parsed = z.object({ userId: userIdSchema, confirmation: z.string().trim().min(3).max(320) }).safeParse({ userId: formData.get("userId"), confirmation: formData.get("confirmation") });
  if (!parsed.success || parsed.data.userId === admin.id) return;
  const outcome = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: parsed.data.userId }, select: { id: true, email: true, role: true } });
    if (!user || user.role === "ADMIN" || (user.email ?? "DELETE") !== parsed.data.confirmation) return false;
    await tx.user.update({ where: { id: user.id }, data: { email: `deleted+${user.id}@deleted.invalid`, name: "Deleted account", image: null, country: null, suspendedAt: new Date() } });
    await tx.account.deleteMany({ where: { userId: user.id } });
    await tx.session.deleteMany({ where: { userId: user.id } });
    if (user.email) await tx.verificationToken.deleteMany({ where: { identifier: user.email } });
    await tx.notification.deleteMany({ where: { userId: user.id } });
    await tx.socialVerificationRequest.deleteMany({ where: { userId: user.id } });
    await tx.socialAccount.deleteMany({ where: { creatorProfile: { userId: user.id } } });
    await tx.payoutMethod.deleteMany({ where: { userId: user.id } });
    await tx.creatorProfile.updateMany({ where: { userId: user.id }, data: { bio: null, payoutMethod: null } });
    await tx.brand.updateMany({ where: { ownerId: user.id }, data: { ownerId: null } });
    await tx.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_USER_ANONYMIZED", entityType: "USER", entityId: user.id, details: { financialRecordsRetained: true, authenticationDataRemoved: true } } });
    return true;
  });
  if (outcome) refresh();
}
