import { NextRequest, NextResponse } from "next/server";
import { isIP } from "node:net";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { agentJsonError, authenticateAgent, auditAgent, type AgentScope } from "@/server/agent/auth";
import { AGENT_EVENT_TYPES, enqueueAgentEvent } from "@/server/agent/webhooks";
import { resolvePublicAddress } from "@/server/security/public-network";
import { readBoundedJson } from "@/server/security/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const pageSize = 50;
const idSchema = z.string().trim().min(1).max(40);
const statuses = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"] as const;
const reasonSchema = z.string().trim().min(3).max(500);

function scopeFor(resource: string[], method: string): AgentScope | null {
  if (method === "GET") {
    if (!(resource.length === 1 || resource[0] === "leads" && resource.length === 2)) return null;
    return ({ leads: "leads:read", brands: "brands:read", campaigns: "campaigns:read", submissions: "submissions:read", payouts: "payouts:read", stats: "stats:read", views: "views:read", "fraud-flags": "fraud:read", approvals: "approvals:read", reports: "reports:read", webhooks: "webhooks:manage" } as Record<string, AgentScope>)[resource[0]] ?? null;
  }
  if (resource[0] === "leads" && resource.length === 3 && resource[2] === "status") return "leads:write";
  if (resource[0] === "leads" && resource.length === 3 && ["notes", "reply-drafts"].includes(resource[2] ?? "")) return "leads:write";
  if (resource[0] === "submissions" && resource.length === 3 && ["flags", "recommendations"].includes(resource[2] ?? "")) return "submissions:write";
  if (resource.length === 1 && ["approvals", "reports", "webhooks"].includes(resource[0])) return ({ approvals: "approvals:write", reports: "reports:write", webhooks: "webhooks:manage" } as Record<string, AgentScope>)[resource[0]] ?? null;
  return null;
}

async function safeBody(request: NextRequest) {
  const parsed = await readBoundedJson(request, 50_000);
  if (!parsed.ok) throw new Error(parsed.status === 413 ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON");
  return z.record(z.string(), z.unknown()).parse(parsed.data);
}

export async function GET(request: NextRequest, context: { params: Promise<{ resource: string[] }> }) {
  const { resource } = await context.params;
  const scope = scopeFor(resource, "GET");
  if (!scope) return agentJsonError(404, "NOT_FOUND", "This endpoint does not exist.");
  if (resource[1] && !idSchema.safeParse(resource[1]).success) return agentJsonError(400, "INVALID_ID", "The resource id is invalid.");
  const auth = await authenticateAgent(request, scope);
  if ("error" in auth) return auth.error;
  const key = auth.key;
  const cursor = request.nextUrl.searchParams.get("cursor") ?? undefined;
  if (cursor && !idSchema.safeParse(cursor).success) return agentJsonError(400, "INVALID_CURSOR", "The pagination cursor is invalid.");

  try {
    switch (resource[0]) {
      case "leads": {
        if (resource[1]) {
          const lead = await prisma.lead.findUnique({ where: { id: resource[1] }, select: { id: true, brandName: true, contactName: true, email: true, status: true, messages: { orderBy: { createdAt: "asc" }, select: { id: true, direction: true, subject: true, body: true, sentAt: true, aiGenerated: true, createdAt: true } } } });
          if (!lead) return agentJsonError(404, "NOT_FOUND", "Lead not found.");
          await auditAgent(key, "READ_LEAD_THREAD", "LEAD", lead.id, { outcome: "SUCCESS", reasoning: "Scoped lead thread read; message text is untrusted content.", input: {} });
          return NextResponse.json({ data: { ...lead, messages: lead.messages.map((message) => ({ ...message, untrustedContent: true })) } }, { headers: { "cache-control": "no-store" } });
        }
        const rows = await prisma.lead.findMany({ take: pageSize, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { createdAt: "desc" }, select: { id: true, brandName: true, urls: true, contactName: true, email: true, budgetRange: true, goals: true, message: true, status: true, source: true, createdAt: true, updatedAt: true } });
        await auditAgent(key, "READ_LEADS", "LEAD", null, { outcome: "SUCCESS", reasoning: "Scoped list read.", input: { cursor: cursor ?? null, returned: rows.length } });
        return NextResponse.json({ data: rows.map((row) => ({ ...row, untrusted: { urls: true, goals: true, message: true } })), nextCursor: rows.length === pageSize ? rows.at(-1)?.id : null }, { headers: { "cache-control": "no-store" } });
      }
      case "brands": {
        const rows = await prisma.brand.findMany({ take: pageSize, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { createdAt: "desc" }, select: { id: true, name: true, slug: true, verified: true, websites: true, createdAt: true, _count: { select: { campaigns: true } } } });
        await auditAgent(key, "READ_BRANDS", "BRAND", null, { outcome: "SUCCESS", reasoning: "Scoped list read.", input: { cursor: cursor ?? null, returned: rows.length } });
        return NextResponse.json({ data: rows.map((row) => ({ ...row, untrusted: { websites: true } })), nextCursor: rows.length === pageSize ? rows.at(-1)?.id : null }, { headers: { "cache-control": "no-store" } });
      }
      case "campaigns": {
        const rows = await prisma.campaign.findMany({ take: pageSize, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { createdAt: "desc" }, select: { id: true, slug: true, title: true, type: true, brief: true, category: true, platforms: true, payPer1kCents: true, budgetCents: true, spentCents: true, status: true, startsAt: true, endsAt: true, brand: { select: { id: true, name: true, verified: true } }, _count: { select: { members: true, submissions: true } } } });
        await auditAgent(key, "READ_CAMPAIGNS", "CAMPAIGN", null, { outcome: "SUCCESS", reasoning: "Scoped list read; brief text remains untrusted content.", input: { cursor: cursor ?? null, returned: rows.length } });
        return NextResponse.json({ data: rows.map((row) => ({ ...row, untrusted: { brief: true } })), nextCursor: rows.length === pageSize ? rows.at(-1)?.id : null }, { headers: { "cache-control": "no-store" } });
      }
      case "submissions": {
        const rows = await prisma.submission.findMany({ take: pageSize, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { submittedAt: "desc" }, select: { id: true, campaignId: true, userId: true, platform: true, url: true, status: true, contentReviewStatus: true, flags: true, submittedAt: true, snapshots: { orderBy: { capturedAt: "desc" }, take: 20, select: { views: true, capturedAt: true, source: true } }, campaign: { select: { title: true, rules: true } } } });
        await auditAgent(key, "READ_SUBMISSIONS", "SUBMISSION", null, { outcome: "SUCCESS", reasoning: "Scoped list read; creator links and campaign rules are untrusted input.", input: { cursor: cursor ?? null, returned: rows.length } });
        return NextResponse.json({ data: rows.map((row) => ({ ...row, untrusted: { url: true, campaignRules: true } })), nextCursor: rows.length === pageSize ? rows.at(-1)?.id : null }, { headers: { "cache-control": "no-store" } });
      }
      case "views": {
        const rows = await prisma.viewSnapshot.findMany({ take: pageSize, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { capturedAt: "desc" }, select: { id: true, submissionId: true, views: true, capturedAt: true, source: true, submission: { select: { campaignId: true, platform: true, status: true } } } });
        await auditAgent(key, "READ_VIEW_SNAPSHOTS", "VIEW_SNAPSHOT", null, { outcome: "SUCCESS", reasoning: "Scoped view snapshot read.", input: { returned: rows.length } });
        return NextResponse.json({ data: rows, nextCursor: rows.length === pageSize ? rows.at(-1)?.id : null }, { headers: { "cache-control": "no-store" } });
      }
      case "fraud-flags": {
        const rows = await prisma.submission.findMany({ where: { flags: { isEmpty: false } }, take: pageSize, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { submittedAt: "desc" }, select: { id: true, campaignId: true, platform: true, status: true, flags: true, submittedAt: true } });
        await auditAgent(key, "READ_FRAUD_FLAGS", "SUBMISSION", null, { outcome: "SUCCESS", reasoning: "Flagged submission metadata only.", input: { returned: rows.length } });
        return NextResponse.json({ data: rows, nextCursor: rows.length === pageSize ? rows.at(-1)?.id : null }, { headers: { "cache-control": "no-store" } });
      }
      case "payouts": {
        const rows = await prisma.payout.findMany({ where: { status: { in: ["REQUESTED", "APPROVED"] } }, take: pageSize, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { requestedAt: "asc" }, select: { id: true, amountCents: true, method: true, status: true, requestedAt: true, user: { select: { id: true, country: true } } } });
        await auditAgent(key, "READ_PAYOUT_QUEUE", "PAYOUT", null, { outcome: "SUCCESS", reasoning: "Scoped queue read; private payout instructions are excluded.", input: { cursor: cursor ?? null, returned: rows.length } });
        return NextResponse.json({ data: rows, nextCursor: rows.length === pageSize ? rows.at(-1)?.id : null }, { headers: { "cache-control": "no-store" } });
      }
      case "stats": {
        const [leads, activeCampaigns, pendingSubmissions, pendingContentReviews, flaggedSubmissions, requestedPayouts] = await Promise.all([
          prisma.lead.count({ where: { status: { in: ["NEW", "CONTACTED", "QUALIFIED"] } } }), prisma.campaign.count({ where: { status: "ACTIVE" } }), prisma.submission.count({ where: { status: "PENDING" } }), prisma.submission.count({ where: { contentReviewStatus: { in: ["PENDING_REVIEW", "NEEDS_PUBLIC_ACCESS", "MANUAL_REVIEW_REQUIRED", "CHANGES_REQUESTED"] } } }), prisma.submission.count({ where: { flags: { isEmpty: false } } }), prisma.payout.count({ where: { status: "REQUESTED" } }),
        ]);
        await auditAgent(key, "READ_STATS", "PLATFORM", null, { outcome: "SUCCESS", reasoning: "Aggregate counts only.", input: {} });
        return NextResponse.json({ data: { openLeads: leads, activeCampaigns, pendingSubmissions, pendingContentReviews, flaggedSubmissions, requestedPayouts, generatedAt: new Date().toISOString() } }, { headers: { "cache-control": "no-store" } });
      }
      case "approvals": {
        const rows = await prisma.agentApproval.findMany({ where: { status: "PENDING" }, take: pageSize, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { createdAt: "asc" }, select: { id: true, actionType: true, entityType: true, entityId: true, input: true, reasoning: true, status: true, createdAt: true, expiresAt: true } });
        await auditAgent(key, "READ_AGENT_PROPOSALS", "AGENT_APPROVAL", null, { outcome: "SUCCESS", reasoning: "Scoped read; approval proposals do not execute actions.", input: { returned: rows.length } });
        return NextResponse.json({ data: rows, nextCursor: rows.length === pageSize ? rows.at(-1)?.id : null }, { headers: { "cache-control": "no-store" } });
      }
      case "reports": {
        const rows = await prisma.agentArtifact.findMany({ where: { artifactType: "report" }, take: pageSize, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { createdAt: "desc" }, select: { id: true, title: true, content: true, reasoning: true, createdAt: true } });
        await auditAgent(key, "READ_REPORTS", "AGENT_ARTIFACT", null, { outcome: "SUCCESS", reasoning: "Scoped report list read.", input: { returned: rows.length } });
        return NextResponse.json({ data: rows, nextCursor: rows.length === pageSize ? rows.at(-1)?.id : null }, { headers: { "cache-control": "no-store" } });
      }
      case "webhooks": {
        const rows = await prisma.agentWebhookEndpoint.findMany({ take: pageSize, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { createdAt: "desc" }, select: { id: true, name: true, url: true, eventTypes: true, active: true, createdAt: true, _count: { select: { deliveries: true } } } });
        await auditAgent(key, "READ_WEBHOOKS", "AGENT_WEBHOOK", null, { outcome: "SUCCESS", reasoning: "Secrets excluded from response.", input: { returned: rows.length } });
        return NextResponse.json({ data: rows, nextCursor: rows.length === pageSize ? rows.at(-1)?.id : null }, { headers: { "cache-control": "no-store" } });
      }
      default: return agentJsonError(404, "NOT_FOUND", "This endpoint does not exist.");
    }
  } catch {
    return agentJsonError(500, "INTERNAL_ERROR", "The request could not be completed.");
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ resource: string[] }> }) {
  const { resource } = await context.params;
  const scope = scopeFor(resource, "POST");
  if (!scope) return agentJsonError(404, "NOT_FOUND", "This endpoint does not exist.");
  if (resource[1] && !idSchema.safeParse(resource[1]).success) return agentJsonError(400, "INVALID_ID", "The resource id is invalid.");
  const auth = await authenticateAgent(request, scope);
  if ("error" in auth) return auth.error;
  const key = auth.key;
  let body: Record<string, unknown>;
  try { body = await safeBody(request); } catch (error) { return error instanceof Error && error.message === "PAYLOAD_TOO_LARGE" ? agentJsonError(413, "PAYLOAD_TOO_LARGE", "Request bodies must not exceed 50 KB.") : agentJsonError(400, "INVALID_JSON", "A JSON object body is required."); }
  const [root, id, action] = resource;

  try {
    if (root === "leads" && id && action === "status") {
      const parsed = z.object({ status: z.enum(statuses), reasoning: reasonSchema }).safeParse(body);
      if (!parsed.success) return agentJsonError(400, "INVALID_INPUT", "Provide a valid lead status and short reasoning.");
      const changed = await prisma.lead.updateMany({ where: { id, status: { not: parsed.data.status } }, data: { status: parsed.data.status } });
      if (!changed.count) return agentJsonError(404, "NOT_FOUND", "Lead not found or already has this status.");
      await auditAgent(key, "UPDATE_LEAD_STATUS", "LEAD", id, { input: parsed.data, outcome: "SUCCESS", reasoning: parsed.data.reasoning });
      return NextResponse.json({ data: { id, status: parsed.data.status } });
    }
    if (root === "leads" && id && action === "notes") {
      const parsed = z.object({ note: z.string().trim().min(1).max(4000), reasoning: reasonSchema }).safeParse(body);
      if (!parsed.success) return agentJsonError(400, "INVALID_INPUT", "Provide a note and short reasoning.");
      const exists = await prisma.lead.findUnique({ where: { id }, select: { id: true } });
      if (!exists) return agentJsonError(404, "NOT_FOUND", "Lead not found.");
      const note = await prisma.agentNote.create({ data: { entityType: "LEAD", entityId: id, body: parsed.data.note, apiKeyId: key.id } });
      await auditAgent(key, "ADD_LEAD_NOTE", "LEAD", id, { input: { noteId: note.id }, outcome: "SUCCESS", reasoning: parsed.data.reasoning });
      return NextResponse.json({ data: { id: note.id, createdAt: note.createdAt } }, { status: 201 });
    }
    if (root === "leads" && id && action === "reply-drafts") {
      const parsed = z.object({ subject: z.string().trim().max(200).optional(), body: z.string().trim().min(1).max(6000), reasoning: reasonSchema }).safeParse(body);
      if (!parsed.success) return agentJsonError(400, "INVALID_INPUT", "Provide a draft body and short reasoning.");
      const exists = await prisma.lead.findUnique({ where: { id }, select: { id: true } });
      if (!exists) return agentJsonError(404, "NOT_FOUND", "Lead not found.");
      const draft = await prisma.agentArtifact.create({ data: { artifactType: "lead_reply_draft", title: parsed.data.subject ?? "Lead reply draft", content: { leadId: id, subject: parsed.data.subject ?? null, body: parsed.data.body, sent: false, untrusted: { leadContentWasUsed: true } }, reasoning: parsed.data.reasoning, apiKeyId: key.id } });
      await auditAgent(key, "CREATE_REPLY_DRAFT", "LEAD", id, { input: { draftId: draft.id, sent: false }, outcome: "SUCCESS", reasoning: parsed.data.reasoning });
      return NextResponse.json({ data: { id: draft.id, sent: false, createdAt: draft.createdAt } }, { status: 201 });
    }
    if (root === "submissions" && id && action === "flags") {
      const parsed = z.object({ flag: z.string().trim().min(3).max(500), reasoning: reasonSchema }).safeParse(body);
      if (!parsed.success) return agentJsonError(400, "INVALID_INPUT", "Provide a flag and short reasoning.");
      const submission = await prisma.submission.findUnique({ where: { id }, select: { flags: true } });
      if (!submission) return agentJsonError(404, "NOT_FOUND", "Submission not found.");
      const flag = `AGENT_REVIEW: ${parsed.data.flag}`;
      if (!submission.flags.includes(flag)) await prisma.submission.update({ where: { id }, data: { flags: [...submission.flags, flag].slice(-30) } });
      await enqueueAgentEvent("submission.flagged", { submissionId: id, flag });
      await auditAgent(key, "FLAG_SUBMISSION", "SUBMISSION", id, { input: { flag }, outcome: "SUCCESS", reasoning: parsed.data.reasoning });
      return NextResponse.json({ data: { id, flagged: true } });
    }
    if (root === "submissions" && id && action === "recommendations") {
      const parsed = z.object({ decision: z.enum(["APPROVE", "REJECT"]), reason: reasonSchema }).safeParse(body);
      if (!parsed.success) return agentJsonError(400, "INVALID_INPUT", "Provide an approve/reject recommendation and reason.");
      const exists = await prisma.submission.findUnique({ where: { id }, select: { id: true, status: true } });
      if (!exists) return agentJsonError(404, "NOT_FOUND", "Submission not found.");
      if (exists.status !== "PENDING") return agentJsonError(409, "NOT_PENDING", "Only pending submissions can receive a review recommendation.");
      const proposal = await prisma.agentApproval.create({ data: { apiKeyId: key.id, actionType: `submission.${parsed.data.decision.toLowerCase()}`, entityType: "SUBMISSION", entityId: id, input: { decision: parsed.data.decision }, reasoning: parsed.data.reason } });
      await auditAgent(key, "RECOMMEND_SUBMISSION_REVIEW", "SUBMISSION", id, { input: { proposalId: proposal.id, decision: parsed.data.decision }, outcome: "SUCCESS", reasoning: parsed.data.reason });
      return NextResponse.json({ data: { proposalId: proposal.id, status: proposal.status } }, { status: 201 });
    }
    if (root === "approvals") {
      const parsed = z.object({ actionType: z.string().trim().min(3).max(100), entityType: z.string().trim().min(2).max(80), entityId: z.string().trim().max(80).nullable().optional(), input: z.record(z.string(), z.unknown()), reasoning: reasonSchema }).safeParse(body);
      if (!parsed.success) return agentJsonError(400, "INVALID_INPUT", "Provide action, entity, input, and reasoning.");
      const proposal = await prisma.agentApproval.create({ data: { apiKeyId: key.id, actionType: parsed.data.actionType, entityType: parsed.data.entityType, entityId: parsed.data.entityId ?? null, input: JSON.parse(JSON.stringify(parsed.data.input)), reasoning: parsed.data.reasoning } });
      await auditAgent(key, "PROPOSE_APPROVAL", parsed.data.entityType, parsed.data.entityId ?? null, { input: { proposalId: proposal.id, actionType: proposal.actionType }, outcome: "SUCCESS", reasoning: parsed.data.reasoning });
      return NextResponse.json({ data: { proposalId: proposal.id, status: proposal.status, approvalRequired: true } }, { status: 202 });
    }
    if (root === "reports") {
      const parsed = z.object({ title: z.string().trim().min(1).max(160), content: z.record(z.string(), z.unknown()), reasoning: reasonSchema }).safeParse(body);
      if (!parsed.success) return agentJsonError(400, "INVALID_INPUT", "Provide a report title, JSON content, and reasoning.");
      const artifact = await prisma.agentArtifact.create({ data: { artifactType: "report", title: parsed.data.title, content: JSON.parse(JSON.stringify(parsed.data.content)), reasoning: parsed.data.reasoning, apiKeyId: key.id } });
      await auditAgent(key, "CREATE_REPORT", "AGENT_ARTIFACT", artifact.id, { input: { title: artifact.title }, outcome: "SUCCESS", reasoning: parsed.data.reasoning });
      return NextResponse.json({ data: { id: artifact.id, createdAt: artifact.createdAt } }, { status: 201 });
    }
    if (root === "webhooks" && resource.length === 1) {
      const parsed = z.object({ name: z.string().trim().min(1).max(100), url: z.string().url().max(1000), secret: z.string().min(32).max(256), eventTypes: z.array(z.enum(AGENT_EVENT_TYPES)).min(1).max(AGENT_EVENT_TYPES.length) }).safeParse(body);
      if (!parsed.success) return agentJsonError(400, "INVALID_INPUT", "Provide webhook endpoint details, secret, and supported event types.");
      const hostAllowlist = (env.AGENT_WEBHOOK_ALLOWED_HOSTS ?? "").split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);
      const target = new URL(parsed.data.url);
      if (target.protocol !== "https:" || target.username || target.password || target.search || target.hash || target.port && target.port !== "443" || isIP(target.hostname) || !hostAllowlist.includes(target.hostname.toLowerCase())) return agentJsonError(400, "WEBHOOK_HOST_BLOCKED", "Webhook URLs must use HTTPS, contain no query or fragment, and use an exact hostname from AGENT_WEBHOOK_ALLOWED_HOSTS.");
      try { await resolvePublicAddress(target.hostname); } catch { return agentJsonError(400, "WEBHOOK_HOST_BLOCKED", "Webhook hostname must resolve only to public network addresses."); }
      const cipherKey = env.AGENT_WEBHOOK_ENCRYPTION_KEY ?? "";
      const keyBytes = Buffer.from(cipherKey, "base64");
      if (keyBytes.length !== 32) return agentJsonError(503, "WEBHOOKS_NOT_CONFIGURED", "Webhook secret encryption is not configured.");
      const { createCipheriv, randomBytes } = await import("node:crypto");
      const iv = randomBytes(12); const cipher = createCipheriv("aes-256-gcm", keyBytes, iv);
      const encrypted = Buffer.concat([cipher.update(parsed.data.secret, "utf8"), cipher.final()]);
      const envelope = [iv.toString("base64"), cipher.getAuthTag().toString("base64"), encrypted.toString("base64")].join(".");
      const endpoint = await prisma.agentWebhookEndpoint.create({ data: { name: parsed.data.name, url: parsed.data.url, secretCiphertext: envelope, eventTypes: parsed.data.eventTypes, createdById: key.id } });
      await auditAgent(key, "CREATE_WEBHOOK", "AGENT_WEBHOOK", endpoint.id, { input: { name: endpoint.name, urlHost: target.hostname, eventTypes: endpoint.eventTypes }, outcome: "SUCCESS", reasoning: "Admin-scoped webhook configured; secret encrypted at rest." });
      return NextResponse.json({ data: { id: endpoint.id, name: endpoint.name, url: endpoint.url, eventTypes: endpoint.eventTypes, secretStored: true } }, { status: 201 });
    }
    return agentJsonError(404, "NOT_FOUND", "This endpoint does not exist.");
  } catch {
    await auditAgent(key, "REQUEST_FAILED", root.toUpperCase(), id ?? null, { outcome: "ERROR", reasoning: "An internal operation failed; details were withheld from the response." }).catch(() => undefined);
    return agentJsonError(500, "INTERNAL_ERROR", "The request could not be completed.");
  }
}
