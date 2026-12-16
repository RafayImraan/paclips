import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { runViewSyncBatch } from "@/server/views/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validAuthorization(value: string | null, secret: string) {
  if (!value?.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(value.slice(7));
  const expected = Buffer.from(secret);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export async function POST(request: Request) {
  if (!env.VIEW_SYNC_SECRET) return NextResponse.json({ error: "View sync job is not configured." }, { status: 503 });
  if (!validAuthorization(request.headers.get("authorization"), env.VIEW_SYNC_SECRET)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const result = await runViewSyncBatch();
  return NextResponse.json(result, { status: 200 });
}
