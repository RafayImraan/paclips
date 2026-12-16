import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireApiRole("ADMIN");
  if ("error" in authResult) return authResult.error;
  const admin = authResult.user;
  const origin = request.headers.get("origin"); const host = request.headers.get("host");
  try { if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: "Origin check failed." }, { status: 403 }); } catch { return NextResponse.json({ error: "Origin check failed." }, { status: 403 }); }
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const parsed = z.object({ active: z.boolean() }).safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "An active boolean is required." }, { status: 400 });
  const { id } = await context.params;
  const changed = await prisma.agentWebhookEndpoint.updateMany({ where: { id }, data: { active: parsed.data.active } });
  if (!changed.count) return NextResponse.json({ error: "Webhook endpoint not found." }, { status: 404 });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: parsed.data.active ? "ADMIN_AGENT_WEBHOOK_ENABLED" : "ADMIN_AGENT_WEBHOOK_DISABLED", entityType: "AGENT_WEBHOOK", entityId: id } });
  return NextResponse.json({ data: { id, active: parsed.data.active } }, { headers: { "cache-control": "no-store" } });
}
