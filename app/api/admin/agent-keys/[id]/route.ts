import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { hashAgentKey } from "@/server/agent/auth";

export const runtime = "nodejs";
function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin"); const host = request.headers.get("host");
  try { return Boolean(origin && host && new URL(origin).host === host); } catch { return false; }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireApiRole("ADMIN");
  if ("error" in authResult) return authResult.error;
  const admin = authResult.user;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origin check failed." }, { status: 403 });
  const { id } = await context.params;
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const parsed = z.object({ action: z.enum(["revoke", "rotate"]) }).safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  const current = await prisma.agentApiKey.findUnique({ where: { id }, select: { id: true, name: true, scopes: true, allowedIps: true, sandboxOnly: true, expiresAt: true, revokedAt: true } });
  if (!current || current.revokedAt) return NextResponse.json({ error: "Key not found or already revoked." }, { status: 404 });
  const now = new Date();
  let newToken: string | undefined;
  let rotatedId: string | undefined;
  if (parsed.data.action === "rotate") {
    newToken = `paclips_agent_${randomBytes(32).toString("base64url")}`;
    const replacement = await prisma.$transaction(async (tx) => {
      const row = await tx.agentApiKey.create({ data: { name: current.name, keyPrefix: newToken!.slice(0, 24), keyHash: hashAgentKey(newToken!), scopes: current.scopes, allowedIps: current.allowedIps, sandboxOnly: current.sandboxOnly, expiresAt: current.expiresAt, createdById: admin.id } });
      const changed = await tx.agentApiKey.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: now, rotatedToId: row.id } });
      if (changed.count !== 1) throw new Error("Key was concurrently revoked.");
      return row;
    });
    rotatedId = replacement.id;
  } else {
    await prisma.agentApiKey.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: now } });
  }
  await prisma.auditLog.create({ data: { actorId: admin.id, action: parsed.data.action === "rotate" ? "ADMIN_AGENT_KEY_ROTATED" : "ADMIN_AGENT_KEY_REVOKED", entityType: "AGENT_API_KEY", entityId: id, details: { replacementKeyId: rotatedId ?? null } } });
  return NextResponse.json({ data: { id, revoked: true, rotatedToId: rotatedId ?? null, ...(newToken ? { token: newToken, shownOnce: true } : {}) } }, { headers: { "cache-control": "no-store" } });
}
