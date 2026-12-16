import { requireApiRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { decryptPayoutDetails, payoutMethodLabel } from "@/server/payments/payout-methods";

function csv(value: string | number | null | undefined) {
  const raw = String(value ?? "");
  const text = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET() {
  const authResult = await requireApiRole("ADMIN");
  if ("error" in authResult) return authResult.error;
  const session = authResult.user;

  const payouts = await prisma.payout.findMany({
    where: { status: { in: ["REQUESTED", "APPROVED"] } },
    orderBy: { requestedAt: "asc" },
    include: {
      user: { select: { name: true, email: true, country: true } },
      payoutMethod: { select: { provider: true, label: true, encryptedDetails: true } },
    },
  });
  const header = ["payout_id", "creator_name", "creator_email", "country", "payout_method", "payout_destination", "amount_pkr", "status", "requested_at"];
  const rows = payouts.map((p) => {
    let destination = "";
    if (p.payoutMethod) {
      try {
        destination = Object.entries(decryptPayoutDetails(p.payoutMethod.encryptedDetails))
          .filter(([, value]) => value)
          .map(([key, value]) => `${key}: ${value}`)
          .join("; ");
      } catch {
        destination = "ENCRYPTION_KEY_UNAVAILABLE";
      }
    }
    return [
      p.id,
      p.user.name,
      p.user.email,
      p.user.country,
      p.payoutMethod ? `${p.payoutMethod.label} (${payoutMethodLabel(p.payoutMethod.provider)})` : p.method,
      destination,
      (p.amountCents / 100).toFixed(2),
      p.status,
      p.requestedAt.toISOString(),
    ];
  });
  const body = [header, ...rows].map((row) => row.map(csv).join(",")).join("\r\n");
  await prisma.auditLog
    .create({ data: { actorId: session.id, action: "PAYOUT_EXPORT_CSV", entityType: "PAYOUTS", entityId: "queue", details: { count: payouts.length, status: ["REQUESTED", "APPROVED"] } } })
    .catch(() => undefined);
  return new Response(`﻿${body}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="paclips-payout-queue.csv"',
      "x-content-type-options": "nosniff",
      "cache-control": "private, no-store",
    },
  });
}
