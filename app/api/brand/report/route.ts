import { requireApiRole } from "@/lib/authz";
import { campaignPoolCents } from "@/lib/campaign-economics";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function csvCell(value: string | number) {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET() {
  const authResult = await requireApiRole("BRAND", "ADMIN");
  if ("error" in authResult) return authResult.error;
  const user = authResult.user;

  const campaigns = await prisma.campaign.findMany({
    where: {
      brand: {
        OR: [
          { ownerId: user.id },
          { members: { some: { userId: user.id, role: { in: ["ADMIN", "MODERATOR"] } } } },
        ],
      },
    },
    orderBy: [{ createdAt: "desc" }, { title: "asc" }],
    include: {
      brand: { select: { name: true } },
      _count: { select: { members: true, submissions: true } },
      submissions: {
        where: { status: "APPROVED" },
        select: { snapshots: { orderBy: { capturedAt: "desc" }, take: 1, select: { views: true } } },
      },
    },
  });

  const header = ["Brand", "Campaign", "Status", "Type", "Prize pool PKR", "Spend PKR", "Creators", "Submissions", "Approved views", "Cost per 1K views PKR", "Created at"];
  const rows = campaigns.map((campaign) => {
    const views = campaign.submissions.reduce((sum, submission) => sum + (submission.snapshots[0]?.views ?? 0), 0);
    const costPer1k = views ? (((campaign.spentCents * 1000) / views) / 100).toFixed(2) : "";
    return [
      campaign.brand.name,
      campaign.title,
      campaign.status,
      campaign.type,
      (campaignPoolCents(campaign) / 100).toFixed(2),
      (campaign.spentCents / 100).toFixed(2),
      campaign._count.members,
      campaign._count.submissions,
      views,
      costPer1k,
      campaign.createdAt.toISOString(),
    ];
  });
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  return new Response(`﻿${csv}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="paclips-brand-campaigns.csv"',
      "x-content-type-options": "nosniff",
      "cache-control": "private, no-store",
    },
  });
}
