import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { enqueueAgentEvent } from "@/server/agent/webhooks";

const inboundSchema = z.object({
  from: z.email().transform((value) => value.toLowerCase()),
  subject: z.string().trim().max(250).optional().default(""),
  text: z.string().trim().min(1).max(20_000),
});

function authorized(provided: string | null, expected: string | undefined) {
  if (!provided || !expected) return false;
  const providedBytes = Buffer.from(provided);
  const expectedBytes = Buffer.from(expected);
  return providedBytes.length === expectedBytes.length && timingSafeEqual(providedBytes, expectedBytes);
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 64_000) return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  if (!authorized(request.headers.get("x-inbound-email-secret"), env.INBOUND_EMAIL_WEBHOOK_SECRET)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  let payload: unknown;
  try {
    if (!request.body) return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 64_000) { await reader.cancel(); return NextResponse.json({ error: "Payload too large." }, { status: 413 }); }
      chunks.push(value);
    }
    payload = JSON.parse(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8"));
  } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const parsed = inboundSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Invalid inbound message." }, { status: 400 });
  const externalId = request.headers.get("x-inbound-email-id")?.trim();
  if (!externalId || !/^[A-Za-z0-9._:-]{8,160}$/.test(externalId)) return NextResponse.json({ error: "A unique inbound message ID is required." }, { status: 400 });
  const receiptId = createHash("sha256").update(externalId).digest("hex");

  const lead = await prisma.lead.findFirst({ where: { email: parsed.data.from }, orderBy: { createdAt: "desc" }, select: { id: true, brandName: true, status: true } });
  if (!lead) return NextResponse.json({ error: "No matching lead." }, { status: 404 });
  const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  try {
    await prisma.$transaction([
      prisma.inboundEmailReceipt.create({ data: { id: receiptId } }),
      prisma.leadMessage.create({ data: { leadId: lead.id, direction: "INBOUND", subject: parsed.data.subject || null, body: parsed.data.text, sentAt: new Date() } }),
      prisma.lead.update({ where: { id: lead.id }, data: { status: lead.status === "NEW" ? "CONTACTED" : lead.status } }),
      prisma.auditLog.create({ data: { action: "LEAD_REPLY_RECEIVED", entityType: "LEAD", entityId: lead.id, details: { source: "INBOUND_EMAIL_WEBHOOK", receiptId } } }),
      ...(admins.length ? [prisma.notification.createMany({ data: admins.map((admin) => ({ userId: admin.id, type: "LEAD" as const, title: `Reply received: ${lead.brandName}`, body: "A brand replied to the outreach thread. Review it in the admin CRM." })) })] : []),
    ]);
    await prisma.inboundEmailReceipt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) } } });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return NextResponse.json({ ok: true, duplicate: true });
    return NextResponse.json({ error: "Inbound message could not be recorded." }, { status: 500 });
  }
  await enqueueAgentEvent("lead.replied", { leadId: lead.id, brandName: lead.brandName });
  return NextResponse.json({ ok: true });
}
