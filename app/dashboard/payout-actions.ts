"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authz";
import { encryptPayoutDetails, payoutProviders } from "@/server/payments/payout-methods";
import { enqueueAgentEvent } from "@/server/agent/webhooks";
import { siteConfig } from "@/content/site.config";
import { formatPkr } from "@/lib/money";
import { reservePayoutWallet, syncCreatorWallet } from "@/server/wallet/wallet";

export type PayoutActionState = { ok: boolean; message: string };
const id = z.string().trim().min(1).max(40);
const cleanField = z.string().trim().max(160).optional().default("");

export async function savePayoutMethod(_previous: PayoutActionState, formData: FormData): Promise<PayoutActionState> {
  const user = await requireRole("CREATOR");
  const parsed = z.object({
    provider: z.enum(payoutProviders), label: z.string().trim().min(2).max(40),
    accountName: z.string().trim().min(2).max(100), bankName: cleanField,
    accountNumber: cleanField, routingNumber: cleanField, phone: cleanField,
    email: z.preprocess((v) => typeof v === "string" && !v.trim() ? "" : v, z.union([z.literal(""), z.email().max(160)])),
    instructions: cleanField,
  }).safeParse(Object.fromEntries(["provider", "label", "accountName", "bankName", "accountNumber", "routingNumber", "phone", "email", "instructions"].map((key) => [key, formData.get(key) ?? ""])));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the payout method details." };
  const d = parsed.data;
  if (d.provider === "BANK" && (!d.bankName || d.accountNumber.length < 4)) return { ok: false, message: "Bank name and account number are required." };
  if (["JAZZCASH", "EASYPAISA"].includes(d.provider) && !/^\+?[0-9 -]{8,24}$/.test(d.phone)) return { ok: false, message: "Enter a valid mobile wallet number." };
  if (d.provider === "PAYONEER" && !d.email) return { ok: false, message: "Enter the email linked to your Payoneer account." };
  if (d.provider === "OTHER" && !d.accountNumber && !d.email && !d.phone && !d.instructions) return { ok: false, message: "Add the account destination or transfer instructions." };
  let encryptedDetails: string;
  const maskedDetails = [d.bankName, d.accountNumber ? `••••${d.accountNumber.slice(-4)}` : "", d.phone ? `••••${d.phone.replace(/\D/g, "").slice(-4)}` : "", d.email ? `${d.email[0]}•••@${d.email.split("@")[1]}` : ""].filter(Boolean).join(" · ").slice(0, 200);
  try {
    encryptedDetails = encryptPayoutDetails({ accountName: d.accountName, bankName: d.bankName, accountNumber: d.accountNumber, routingNumber: d.routingNumber, phone: d.phone, email: d.email, instructions: d.instructions });
  } catch {
    return { ok: false, message: "Payout details are not available until secure storage is configured. Contact PACLIPS." };
  }
  try {
    await prisma.$transaction(async (tx) => {
      const activeCount = await tx.payoutMethod.count({ where: { userId: user.id, isActive: true } });
      if (activeCount >= 5) throw new Error("METHOD_LIMIT");
      const method = await tx.payoutMethod.create({ data: { userId: user.id, label: d.label, provider: d.provider, encryptedDetails, maskedDetails, isDefault: activeCount === 0 } });
      await tx.auditLog.create({ data: { actorId: user.id, action: "CREATOR_PAYOUT_METHOD_ADDED", entityType: "PAYOUT_METHOD", entityId: method.id, details: { provider: method.provider } } });
    });
  } catch (error) {
    return { ok: false, message: error instanceof Error && error.message === "METHOD_LIMIT" ? "You can save up to five active payout methods." : "The payout method could not be saved." };
  }
  revalidatePath("/dashboard");
  return { ok: true, message: "Payout method saved securely." };
}

export async function setDefaultPayoutMethod(formData: FormData) {
  const user = await requireRole("CREATOR");
  const parsed = id.safeParse(formData.get("methodId"));
  if (!parsed.success) return;
  await prisma.$transaction(async (tx) => {
    const method = await tx.payoutMethod.findFirst({ where: { id: parsed.data, userId: user.id, isActive: true }, select: { id: true } });
    if (!method) return;
    await tx.payoutMethod.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    await tx.payoutMethod.update({ where: { id: method.id }, data: { isDefault: true } });
    await tx.auditLog.create({ data: { actorId: user.id, action: "CREATOR_PAYOUT_METHOD_DEFAULT_CHANGED", entityType: "PAYOUT_METHOD", entityId: method.id } });
  });
  revalidatePath("/dashboard");
}

export async function archivePayoutMethod(formData: FormData) {
  const user = await requireRole("CREATOR");
  const parsed = id.safeParse(formData.get("methodId"));
  if (!parsed.success) return;
  const method = await prisma.payoutMethod.findFirst({ where: { id: parsed.data, userId: user.id, isActive: true }, select: { id: true, isDefault: true } });
  if (!method) return;
  const hasOpenPayout = await prisma.payout.count({ where: { payoutMethodId: method.id, status: { in: ["REQUESTED", "APPROVED"] } } });
  if (hasOpenPayout) return;
  await prisma.$transaction(async (tx) => {
    await tx.payoutMethod.update({ where: { id: method.id }, data: { isActive: false, isDefault: false } });
    if (method.isDefault) {
      const next = await tx.payoutMethod.findFirst({ where: { userId: user.id, isActive: true }, orderBy: { createdAt: "asc" }, select: { id: true } });
      if (next) await tx.payoutMethod.update({ where: { id: next.id }, data: { isDefault: true } });
    }
    await tx.auditLog.create({ data: { actorId: user.id, action: "CREATOR_PAYOUT_METHOD_ARCHIVED", entityType: "PAYOUT_METHOD", entityId: method.id } });
  });
  revalidatePath("/dashboard");
}

const amountSchema = z.string().trim().regex(/^\d{1,7}(?:\.\d{1,2})?$/);

export async function requestCreatorPayout(_previous: PayoutActionState, formData: FormData): Promise<PayoutActionState> {
  const user = await requireRole("CREATOR");
  const parsed = z.object({ methodId: id, amount: amountSchema }).safeParse({ methodId: formData.get("methodId"), amount: formData.get("amount") });
  if (!parsed.success) return { ok: false, message: "Choose an active payout method and enter a valid amount." };
  const amountCents = Math.round(Number(parsed.data.amount) * 100);
  const minimumCents = siteConfig.minimumPayoutPkr * 100;
  const maximumCents = siteConfig.maximumPayoutPkr * 100;
  if (amountCents < minimumCents) return { ok: false, message: `The minimum payout request is ${formatPkr(minimumCents)}.` };
  if (amountCents > maximumCents) return { ok: false, message: `The maximum payout request is ${formatPkr(maximumCents)}.` };
  let payoutId = "";
  try {
    payoutId = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id} FOR UPDATE`;
      const method = await tx.payoutMethod.findFirst({ where: { id: parsed.data.methodId, userId: user.id, isActive: true }, select: { id: true, provider: true } });
      if (!method) throw new Error("METHOD_INVALID");
      await syncCreatorWallet(user.id, tx);
      const wallet = await tx.creatorWallet.findUnique({ where: { userId: user.id }, select: { availableCents: true } });
      if (!wallet || wallet.availableCents < amountCents) throw new Error("WALLET_INSUFFICIENT");
      const now = new Date();
      const earnings = await tx.earning.findMany({
        where: { finalized: true, status: "APPROVED", phase: "RECEIVED", walletCreditedAt: { not: null }, AND: [{ OR: [{ settlesAt: null }, { settlesAt: { lte: now } }] }], submission: { userId: user.id } },
        orderBy: [{ calculatedAt: "asc" }, { id: "asc" }],
        select: { id: true, amountCents: true, feeAmountCents: true, payoutAllocations: { where: { payout: { status: { in: ["REQUESTED", "APPROVED", "PAID"] } } }, select: { amountCents: true } } },
      });
      const available = earnings.map((earning) => {
        const reserved = earning.payoutAllocations.reduce((sum, allocation) => sum + allocation.amountCents, 0);
        const gross = Math.max(0, earning.amountCents - reserved);
        const fee = earning.amountCents ? Math.min(gross, Math.round(gross * earning.feeAmountCents / earning.amountCents)) : 0;
        return { id: earning.id, grossCents: gross, netCents: gross - fee };
      }).filter((earning) => earning.netCents > 0);
      const totalAvailable = available.reduce((sum, earning) => sum + earning.netCents, 0);
      if (amountCents > totalAvailable) throw new Error("INSUFFICIENT_BALANCE");
      let left = amountCents;
      let grossAmountCents = 0;
      const allocationRows = [] as { earningId: string; amountCents: number }[];
      for (const earning of available) {
        if (!left) break;
        const netAllocated = Math.min(left, earning.netCents);
        const grossAllocated = netAllocated === earning.netCents ? earning.grossCents : Math.min(earning.grossCents, Math.ceil(netAllocated * earning.grossCents / earning.netCents));
        allocationRows.push({ earningId: earning.id, amountCents: grossAllocated });
        grossAmountCents += grossAllocated;
        left -= netAllocated;
      }
      const payout = await tx.payout.create({ data: { userId: user.id, amountCents: grossAmountCents, feeCents: grossAmountCents - amountCents, netAmountCents: amountCents, method: method.provider, payoutMethodId: method.id } });
      await tx.payoutAllocation.createMany({ data: allocationRows.map((row) => ({ payoutId: payout.id, ...row })) });
      if (!await reservePayoutWallet(user.id, amountCents, payout.id, tx)) throw new Error("WALLET_RESERVE_FAILED");
      await tx.auditLog.create({ data: { actorId: user.id, action: "CREATOR_PAYOUT_REQUESTED", entityType: "PAYOUT", entityId: payout.id, details: { grossAmountCents, feeCents: grossAmountCents - amountCents, netAmountCents: amountCents, payoutMethodId: method.id } } });
      const admins = await tx.user.findMany({ where: { role: "ADMIN", suspendedAt: null }, select: { id: true } });
      if (admins.length) await tx.notification.createMany({ data: admins.map((admin) => ({ userId: admin.id, type: "PAYOUT" as const, title: "Creator payout requested", body: `A creator requested a ${formatPkr(amountCents)} net manual payout. Review it in the payout queue.` })) });
      return payout.id;
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof Error && error.message === "INSUFFICIENT_BALANCE") return { ok: false, message: "That amount is greater than your unrequested approved earnings." };
    if (error instanceof Error && error.message === "METHOD_INVALID") return { ok: false, message: "Select one of your active payout methods." };
    if (error instanceof Error && (error.message === "WALLET_INSUFFICIENT" || error.message === "WALLET_RESERVE_FAILED")) return { ok: false, message: "That amount is greater than your available wallet balance." };
    return { ok: false, message: "The payout request could not be saved. Refresh your balance and try again." };
  }
  await enqueueAgentEvent("payout.requested", { payoutId, creatorId: user.id, netAmountCents: amountCents });
  revalidatePath("/dashboard");
  revalidatePath("/admin/payouts");
  revalidatePath("/admin");
  return { ok: true, message: "Payout request submitted for PACLIPS team review." };
}
