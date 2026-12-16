import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { completeDueCampaigns } from "@/server/campaigns/maintenance";
import { applyReviewSla } from "@/server/submissions/review-sla";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validSecret(value: string | null) {
  if (!env.CAMPAIGN_MAINTENANCE_SECRET || !value) return false;
  const expected = Buffer.from(env.CAMPAIGN_MAINTENANCE_SECRET);
  const actual = Buffer.from(value);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  if (!validSecret(token)) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: { "cache-control": "no-store" } });
  const maintenance = await completeDueCampaigns();
  const reviewSla = await applyReviewSla();
  return NextResponse.json({ data: { ...maintenance, reviewSla } }, { headers: { "cache-control": "no-store" } });
}
