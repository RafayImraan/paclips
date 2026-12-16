import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "cache-control": "no-store" };
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", database: "ok", checkedAt: new Date().toISOString() }, { headers });
  } catch {
    return NextResponse.json({ status: "degraded", database: "error", checkedAt: new Date().toISOString() }, { status: 503, headers });
  }
}
