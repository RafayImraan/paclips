import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type WalletDb = Pick<Prisma.TransactionClient, "creatorWallet" | "earning" | "walletEntry">;

export async function getCreatorWallet(userId: string) {
  return prisma.creatorWallet.upsert({ where: { userId }, create: { userId }, update: {} });
}

export async function syncCreatorWallet(userId: string, tx: WalletDb = prisma) {
  const earnings = await tx.earning.findMany({
    where: { walletCreditedAt: null, lockedAt: { not: null }, reversedAt: null, status: { not: "PAID" }, submission: { userId } },
    select: { id: true, amountCents: true, feeAmountCents: true },
  });
  if (!earnings.length) return tx.creatorWallet.upsert({ where: { userId }, create: { userId }, update: {} });
  const now = new Date();
  let credited = 0;
  for (const earning of earnings) {
    const net = Math.max(0, earning.amountCents - earning.feeAmountCents);
    credited += net;
    await tx.earning.update({ where: { id: earning.id }, data: { walletCreditedAt: now } });
    await tx.walletEntry.create({ data: { walletId: (await tx.creatorWallet.upsert({ where: { userId }, create: { userId }, update: {} })).id, userId, type: "CREDIT", amountCents: net, reference: earning.id, earningId: earning.id } });
  }
  return tx.creatorWallet.upsert({
    where: { userId },
    create: { userId, availableCents: credited },
    update: { availableCents: { increment: credited } },
  });
}

export async function reservePayoutWallet(userId: string, amountCents: number, payoutId: string, tx: WalletDb) {
  await syncCreatorWallet(userId, tx);
  const wallet = await tx.creatorWallet.findUnique({ where: { userId }, select: { id: true, availableCents: true } });
  if (!wallet || wallet.availableCents < amountCents) return false;
  await tx.creatorWallet.update({ where: { userId }, data: { availableCents: { decrement: amountCents }, reservedCents: { increment: amountCents } } });
  await tx.walletEntry.create({ data: { walletId: wallet.id, userId, type: "RESERVE", amountCents, reference: payoutId, payoutId } });
  return true;
}

export async function releasePayoutWallet(userId: string, amountCents: number, payoutId: string, tx: WalletDb) {
  const wallet = await tx.creatorWallet.findUnique({ where: { userId }, select: { id: true, reservedCents: true } });
  if (!wallet || wallet.reservedCents < amountCents) return false;
  await tx.creatorWallet.update({ where: { userId }, data: { reservedCents: { decrement: amountCents }, availableCents: { increment: amountCents } } });
  await tx.walletEntry.create({ data: { walletId: wallet.id, userId, type: "RELEASE", amountCents, reference: payoutId, payoutId } });
  return true;
}

export async function debitPayoutWallet(userId: string, amountCents: number, payoutId: string, tx: WalletDb) {
  const wallet = await tx.creatorWallet.findUnique({ where: { userId }, select: { id: true, reservedCents: true } });
  if (!wallet || wallet.reservedCents < amountCents) return false;
  await tx.creatorWallet.update({ where: { userId }, data: { reservedCents: { decrement: amountCents }, paidCents: { increment: amountCents } } });
  await tx.walletEntry.create({ data: { walletId: wallet.id, userId, type: "DEBIT", amountCents, reference: payoutId, payoutId } });
  return true;
}
