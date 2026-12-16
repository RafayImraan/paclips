import { NextRequest, NextResponse } from "next/server";
import { dispatchAgentWebhooks } from "@/server/agent/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const secret = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  try {
    const result = await dispatchAgentWebhooks(secret);
    return NextResponse.json({ data: result }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unauthorized or dispatch unavailable." }, { status: 401, headers: { "cache-control": "no-store" } });
  }
}
