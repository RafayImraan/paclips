import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";

export const AGENT_SCOPES = [
  "leads:read", "leads:write", "brands:read", "campaigns:read", "submissions:read", "submissions:write",
  "payouts:read", "stats:read", "views:read", "fraud:read", "approvals:read", "approvals:write", "reports:read", "reports:write", "webhooks:manage",
] as const;
export type AgentScope = (typeof AGENT_SCOPES)[number];
export type AgentKeyContext = { id: string; name: string; scopes: string[] };

export function hashAgentKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function agentJsonError(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "cache-control": "no-store" } });
}

function requestIp(request: NextRequest): string | null {
  if (env.AGENT_TRUST_PROXY_HEADERS !== "true") return null;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return request.headers.get("x-real-ip")?.trim() || forwarded || null;
}

export async function authenticateAgent(request: NextRequest, required: AgentScope) {
  const raw = request.headers.get("x-agent-key") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!raw || raw.length > 200) return { error: agentJsonError(401, "UNAUTHORIZED", "A valid agent API key is required.") } as const;

  let control;
  try {
    control = await prisma.agentControl.upsert({ where: { id: "global" }, update: {}, create: { id: "global" } });
  } catch {
    return { error: agentJsonError(503, "CONTROL_UNAVAILABLE", "Agent controls are unavailable; requests are blocked.") } as const;
  }
  if (control.killSwitch) return { error: agentJsonError(503, "AGENT_PAUSED", "Agent activity is paused by an administrator.") } as const;

  const key = await prisma.agentApiKey.findUnique({ where: { keyHash: hashAgentKey(raw) }, select: { id: true, name: true, scopes: true, allowedIps: true, sandboxOnly: true, revokedAt: true, expiresAt: true } });
  if (!key || key.revokedAt || (key.expiresAt && key.expiresAt <= new Date())) return { error: agentJsonError(401, "UNAUTHORIZED", "The agent API key is invalid or inactive.") } as const;
  if (key.sandboxOnly && env.AGENT_SANDBOX_MODE !== "true") return { error: agentJsonError(403, "SANDBOX_KEY", "This key is restricted to an explicitly enabled sandbox environment.") } as const;
  const now = new Date();
  const windowStart = new Date(now.getTime() - 60_000);
  const [rate] = await prisma.$queryRaw<{ requestsInWindow: number }[]>`
    UPDATE "AgentApiKey"
    SET "requestsInWindow" = CASE WHEN "rateWindowStartedAt" < ${windowStart} THEN 1 ELSE "requestsInWindow" + 1 END,
        "rateWindowStartedAt" = CASE WHEN "rateWindowStartedAt" < ${windowStart} THEN ${now} ELSE "rateWindowStartedAt" END,
        "lastUsedAt" = ${now}
    WHERE "id" = ${key.id}
    RETURNING "requestsInWindow"
  `;
  if (!rate || rate.requestsInWindow > env.AGENT_REQUESTS_PER_MINUTE) return { error: agentJsonError(429, "RATE_LIMITED", "This key exceeded its per-minute request limit.") } as const;
  if (!key.scopes.includes(required)) return { error: agentJsonError(403, "INSUFFICIENT_SCOPE", `This key does not have the ${required} scope.`) } as const;
  if (key.allowedIps.length) {
    const ip = requestIp(request);
    if (!ip || !key.allowedIps.includes(ip)) return { error: agentJsonError(403, "IP_NOT_ALLOWED", "The request IP is not on this key's allowlist.") } as const;
  }
  return { key: { id: key.id, name: key.name, scopes: key.scopes } satisfies AgentKeyContext } as const;
}

export async function auditAgent(key: AgentKeyContext, action: string, entityType: string, entityId: string | null, details: { input?: unknown; outcome: "SUCCESS" | "REJECTED" | "ERROR"; reasoning: string }) {
  let safeInput: unknown;
  if (details.input !== undefined) {
    const serialized = JSON.stringify(details.input, (_key, value) => typeof value === "string" ? value.slice(0, 1000) : value) ?? "null";
    safeInput = serialized.length > 6000 ? { truncated: true, preview: serialized.slice(0, 5800) } : JSON.parse(serialized);
  }
  const auditDetails = JSON.parse(JSON.stringify({ apiKeyId: key.id, keyName: key.name, outcome: details.outcome, reasoning: details.reasoning.slice(0, 500), ...(safeInput === undefined ? {} : { input: safeInput }) }));
  await prisma.auditLog.create({ data: {
    action: `AGENT_${action}`,
    entityType,
    entityId,
    details: auditDetails,
  } });
}
