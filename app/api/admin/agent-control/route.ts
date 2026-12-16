import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: NextRequest) {
  const authResult = await requireApiRole("ADMIN");
  if ("error" in authResult) return authResult.error;
  const admin = authResult.user;
  const origin = request.headers.get("origin"); const host = request.headers.get("host");
  try { if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: "Origin check failed." }, { status: 403 }); } catch { return NextResponse.json({ error: "Origin check failed." }, { status: 403 }); }
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const parsed = z.object({ killSwitch: z.boolean() }).safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "A boolean killSwitch value is required." }, { status: 400 });
  const updated = await prisma.agentControl.upsert({ where: { id: "global" }, update: { killSwitch: parsed.data.killSwitch, updatedById: admin.id }, create: { id: "global", killSwitch: parsed.data.killSwitch, updatedById: admin.id } });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: updated.killSwitch ? "ADMIN_AGENT_KILL_SWITCH_ENABLED" : "ADMIN_AGENT_KILL_SWITCH_DISABLED", entityType: "AGENT_CONTROL", entityId: updated.id } });
  return NextResponse.json({ data: { killSwitch: updated.killSwitch, updatedAt: updated.updatedAt } }, { headers: { "cache-control": "no-store" } });
}
