import { randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { AGENT_SCOPES, hashAgentKey } from "@/server/agent/auth";

export const runtime = "nodejs";
function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin"); const host = request.headers.get("host");
  try { return Boolean(origin && host && new URL(origin).host === host); } catch { return false; }
}
function newSecret() { return `paclips_agent_${randomBytes(32).toString("base64url")}`; }

export async function GET() {
  const authResult = await requireApiRole("ADMIN");
  if ("error" in authResult) return authResult.error;
  const [keys, control, endpoints, deliveries] = await Promise.all([
    prisma.agentApiKey.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true, keyPrefix: true, scopes: true, allowedIps: true, sandboxOnly: true, lastUsedAt: true, expiresAt: true, revokedAt: true, createdAt: true } }),
    prisma.agentControl.upsert({ where: { id: "global" }, update: {}, create: { id: "global" } }),
    prisma.agentWebhookEndpoint.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true, url: true, eventTypes: true, active: true, createdAt: true } }),
    prisma.agentWebhookDelivery.findMany({ orderBy: { createdAt: "desc" }, take: 50, select: { id: true, endpointId: true, eventId: true, eventType: true, attempts: true, deliveredAt: true, lastStatusCode: true, lastError: true, createdAt: true } }),
  ]);
  return NextResponse.json({ data: { keys, killSwitch: control.killSwitch, endpoints, deliveries } }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const authResult = await requireApiRole("ADMIN");
  if ("error" in authResult) return authResult.error;
  const admin = authResult.user;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origin check failed." }, { status: 403 });
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const parsed = z.object({ name: z.string().trim().min(2).max(80), scopes: z.array(z.enum(AGENT_SCOPES)).min(1), allowedIps: z.array(z.string().trim()).max(20).default([]), expiresAt: z.string().datetime().nullable().optional(), sandboxOnly: z.boolean().default(true) }).safeParse(input);
  if (!parsed.success || parsed.data.allowedIps.some((ip) => isIP(ip) === 0)) return NextResponse.json({ error: "Check key name, scopes, IP addresses, and expiry." }, { status: 400 });
  const secret = newSecret();
  const key = await prisma.agentApiKey.create({ data: { name: parsed.data.name, keyPrefix: secret.slice(0, 24), keyHash: hashAgentKey(secret), scopes: [...new Set(parsed.data.scopes)], allowedIps: [...new Set(parsed.data.allowedIps)], sandboxOnly: parsed.data.sandboxOnly, expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null, createdById: admin.id } });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "ADMIN_AGENT_KEY_CREATED", entityType: "AGENT_API_KEY", entityId: key.id, details: { scopes: key.scopes, allowlistEnabled: key.allowedIps.length > 0, sandboxOnly: key.sandboxOnly } } });
  return NextResponse.json({ data: { id: key.id, name: key.name, token: secret, shownOnce: true } }, { status: 201, headers: { "cache-control": "no-store" } });
}
