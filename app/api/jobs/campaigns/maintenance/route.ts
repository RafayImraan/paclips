import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { completeDueCampaigns } from "@/server/campaigns/maintenance";
import { applyReviewSla } from "@/server/submissions/review-sla";
import { expireDueContentReviewWindows } from "@/server/submissions/content-review-workflow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validSecret(value: string | null) {
  const configured = [env.CAMPAIGN_MAINTENANCE_SECRET, env.CRON_SECRET].filter((secret): secret is string => Boolean(secret));
  if (!value || !configured.length) return false;
  const actual = Buffer.from(value);
  return configured.some((secret) => {
    const expected = Buffer.from(secret);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  });
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  if (!validSecret(token)) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: { "cache-control": "no-store" } });
  const maintenance = await completeDueCampaigns();
  const reviewSla = await applyReviewSla();
  const contentReviewAccess = await expireDueContentReviewWindows();
  return NextResponse.json({ data: { ...maintenance, reviewSla, contentReviewAccess } }, { headers: { "cache-control": "no-store" } });
}
