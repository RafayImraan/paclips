import { createHmac, createDecipheriv, randomUUID, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { pinnedHttpsRequest, resolvePublicAddress } from "@/server/security/public-network";

export const AGENT_EVENT_TYPES = ["lead.created", "lead.replied", "submission.created", "submission.flagged", "submission.approved", "submission.rejected", "payout.requested", "campaign.submitted"] as const;
export type AgentEventType = (typeof AGENT_EVENT_TYPES)[number];

export async function enqueueAgentEvent(type: AgentEventType, data: Record<string, unknown>) {
  try {
    const endpoints = await prisma.agentWebhookEndpoint.findMany({ where: { active: true, eventTypes: { has: type } }, select: { id: true } });
    if (!endpoints.length) return;
    const eventId = randomUUID();
    const payload = JSON.parse(JSON.stringify({ id: eventId, type, createdAt: new Date().toISOString(), data }));
    await prisma.agentWebhookDelivery.createMany({ data: endpoints.map(({ id }) => ({ endpointId: id, eventId, eventType: type, payload })) });
  } catch {
    // Event enqueueing must not break the user-facing marketplace operation.
  }
}

function decryptSecret(envelope: string): string {
  const bytes = Buffer.from(env.AGENT_WEBHOOK_ENCRYPTION_KEY ?? "", "base64");
  if (bytes.length !== 32) throw new Error("Webhook encryption key is missing or invalid.");
  const [ivText, tagText, ciphertextText] = envelope.split(".");
  if (!ivText || !tagText || !ciphertextText) throw new Error("Webhook secret envelope is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", bytes, Buffer.from(ivText, "base64"));
  decipher.setAuthTag(Buffer.from(tagText, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextText, "base64")), decipher.final()]).toString("utf8");
}

function validSecret(received: string | null) {
  if (!env.AGENT_WEBHOOK_DISPATCH_SECRET || !received) return false;
  const expected = Buffer.from(env.AGENT_WEBHOOK_DISPATCH_SECRET);
  const actual = Buffer.from(received);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function dispatchAgentWebhooks(receivedSecret: string | null) {
  if (!validSecret(receivedSecret)) throw new Error("Unauthorized dispatch.");
  const control = await prisma.agentControl.findUnique({ where: { id: "global" }, select: { killSwitch: true } });
  if (control?.killSwitch) return { examined: 0, delivered: 0, paused: true };
  const now = new Date();
  const batch = await prisma.agentWebhookDelivery.findMany({ where: { deliveredAt: null, nextAttemptAt: { lte: now }, attempts: { lt: 8 }, endpoint: { active: true } }, orderBy: { nextAttemptAt: "asc" }, take: 40, include: { endpoint: { select: { url: true, secretCiphertext: true } } } });
  let delivered = 0;
  let paused = false;
  for (const item of batch) {
    const liveControl = await prisma.agentControl.findUnique({ where: { id: "global" }, select: { killSwitch: true } });
    if (liveControl?.killSwitch) { paused = true; break; }
    const attempt = item.attempts + 1;
    const claimed = await prisma.agentWebhookDelivery.updateMany({ where: { id: item.id, deliveredAt: null, attempts: item.attempts, nextAttemptAt: { lte: now } }, data: { attempts: attempt, nextAttemptAt: new Date(Date.now() + 10_000) } });
    if (claimed.count !== 1) continue;
    const body = JSON.stringify(item.payload);
    const timestamp = Math.floor(Date.now() / 1000).toString();
    let status: number | null = null;
    let error: string | null = null;
    try {
      const secret = decryptSecret(item.endpoint.secretCiphertext);
      const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
      const target = new URL(item.endpoint.url);
      const address = await resolvePublicAddress(target.hostname);
      const response = await pinnedHttpsRequest(target, { address, method: "POST", timeoutMs: 8000, maxResponseBytes: 16_000, headers: { "content-type": "application/json", "content-length": String(Buffer.byteLength(body)), "x-paclips-event": item.eventType, "x-paclips-event-id": item.eventId, "x-paclips-signature": `t=${timestamp},v1=${signature}` }, body });
      status = response.status;
      if (status < 200 || status >= 300) error = `Receiver returned HTTP ${status}.`;
    } catch {
      error = "Network error, timeout, redirect, or webhook secret decryption failure.";
    }
    const backoffMs = Math.min(6 * 60 * 60 * 1000, 30_000 * 2 ** Math.min(attempt - 1, 10));
    const ok = status !== null && status >= 200 && status < 300;
    await prisma.agentWebhookDelivery.updateMany({ where: { id: item.id, deliveredAt: null, attempts: attempt }, data: { deliveredAt: ok ? new Date() : null, lastStatusCode: status, lastError: error, nextAttemptAt: ok || attempt >= 8 ? new Date("9999-12-31T00:00:00.000Z") : new Date(Date.now() + backoffMs) } });
    if (ok) delivered += 1;
  }
  return { examined: batch.length, delivered, paused };
}
