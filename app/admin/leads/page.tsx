import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { sendMail } from "@/server/leads/mailer";
import { draftLeadReply } from "@/server/leads/outreach";
import { z } from "zod";

const leadStatusSchema = z.object({ leadId: z.string().min(1).max(40), status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"]) });
const replySchema = z.object({ leadId: z.string().min(1).max(40), subject: z.string().trim().min(3).max(140), body: z.string().trim().min(5).max(5000) });
const messageIdSchema = z.object({ leadId: z.string().min(1).max(40), messageId: z.string().min(1).max(40) });

function safeHost(rawUrl: string) {
  try { const url = new URL(rawUrl); return url.protocol === "https:" ? url.hostname : "Invalid link"; } catch { return "Invalid link"; }
}

async function updateLeadStatus(formData: FormData) {
  "use server";
  const admin = await requireRole("ADMIN");
  const input = leadStatusSchema.safeParse({ leadId: formData.get("leadId"), status: formData.get("status") });
  if (!input.success) return;
  const changed = await prisma.lead.updateMany({
    where: {
      id: input.data.leadId,
      ...(input.data.status === "CONVERTED" ? { convertedBrandId: { not: null } } : {}),
    },
    data: { status: input.data.status },
  });
  if (!changed.count) return;
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "LEAD_STATUS_CHANGED", entityType: "LEAD", entityId: input.data.leadId, details: { status: input.data.status } } });
  revalidatePath("/admin/leads");
}

async function convertLeadToBrand(formData: FormData) {
  "use server";
  const admin = await requireRole("ADMIN");
  const input = z.object({ leadId: z.string().min(1).max(40) }).safeParse({ leadId: formData.get("leadId") });
  if (!input.success) return;
  let result: { email: string; brandName: string } | null = null;
  try {
    result = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.findUnique({ where: { id: input.data.leadId }, select: { id: true, brandName: true, contactName: true, email: true, urls: true, source: true, convertedBrandId: true, status: true } });
      if (!lead || lead.source === "GENERAL_CONTACT" || lead.convertedBrandId || lead.status === "CONVERTED") return null;
      const existingUser = await tx.user.findUnique({ where: { email: lead.email }, select: { id: true, role: true } });
      if (existingUser?.role === "ADMIN") throw new Error("ADMIN_EMAIL");
      const now = new Date();
      const claimed = await tx.lead.updateMany({ where: { id: lead.id, convertedBrandId: null, status: { not: "CONVERTED" } }, data: { status: "CONVERTED", convertedAt: now, convertedById: admin.id } });
      if (!claimed.count) return null;
      const user = existingUser ?? await tx.user.create({ data: { email: lead.email, name: lead.contactName, role: "BRAND" } });
      if (existingUser) await tx.user.update({ where: { id: user.id }, data: { role: "BRAND" } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      const websites = lead.urls.filter((url) => safeHost(url) !== "Invalid link").slice(0, 5);
      const slug = `${lead.brandName.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "brand"}-${randomUUID().slice(0, 8)}`;
      const brand = await tx.brand.create({ data: { name: lead.brandName, slug, websites, verified: false, ownerId: user.id } });
      await tx.lead.update({ where: { id: lead.id }, data: { convertedBrandId: brand.id, convertedUserId: user.id } });
      await tx.auditLog.create({ data: { actorId: admin.id, action: "LEAD_CONVERTED_TO_BRAND", entityType: "LEAD", entityId: lead.id, details: { brandId: brand.id, userId: user.id } } });
      await tx.notification.create({ data: { userId: user.id, type: "GENERAL", title: "Brand workspace ready", body: `The ${lead.brandName} inquiry was converted to a PACLIPS brand workspace. Sign in again to continue.` } });
      return { email: lead.email, brandName: lead.brandName };
    });
  } catch {
    return;
  }
  if (!result) return;
  await sendMail({ to: result.email, subject: "Your PACLIPS brand workspace is ready", text: `Hello ${result.brandName}, your inquiry was converted to a PACLIPS brand workspace. Sign in again to continue.` }).catch(() => ({ status: "failed" as const }));
  revalidatePath("/admin/leads"); revalidatePath("/admin"); revalidatePath("/admin/users"); revalidatePath("/brand");
}

async function sendLeadReply(formData: FormData) {
  "use server";
  const admin = await requireRole("ADMIN");
  const input = replySchema.safeParse({ leadId: formData.get("leadId"), subject: formData.get("subject"), body: formData.get("body") });
  if (!input.success) return;
  const lead = await prisma.lead.findUnique({ where: { id: input.data.leadId }, select: { id: true, email: true } });
  if (!lead) return;
  const result = await sendMail({ to: lead.email, subject: input.data.subject, text: input.data.body });
  await prisma.$transaction([
    prisma.leadMessage.create({ data: { leadId: lead.id, direction: "OUTBOUND", subject: input.data.subject, body: input.data.body, sentAt: result.status === "sent" ? new Date() : null } }),
    prisma.auditLog.create({ data: { actorId: admin.id, action: result.status === "sent" ? "LEAD_REPLY_SENT" : "LEAD_REPLY_SAVED", entityType: "LEAD", entityId: lead.id, details: { delivery: result.status } } }),
  ]);
  revalidatePath("/admin/leads");
}

async function createAiReplyDraft(formData: FormData) {
  "use server";
  const admin = await requireRole("ADMIN");
  const input = z.object({ leadId: z.string().min(1).max(40) }).safeParse({ leadId: formData.get("leadId") });
  if (!input.success) return;
  const lead = await prisma.lead.findUnique({ where: { id: input.data.leadId }, include: { messages: { where: { direction: "INBOUND" }, orderBy: { createdAt: "desc" }, take: 1 } } });
  const inbound = lead?.messages[0];
  if (!lead || !inbound) return;
  const draft = await draftLeadReply({ brandName: lead.brandName, contactName: lead.contactName, inboundText: inbound.body, goals: lead.goals ?? undefined });
  await prisma.$transaction([
    prisma.leadMessage.create({ data: { leadId: lead.id, direction: "OUTBOUND", subject: draft.subject, body: draft.text, aiGenerated: true } }),
    prisma.auditLog.create({ data: { actorId: admin.id, action: "LEAD_AI_REPLY_DRAFTED", entityType: "LEAD", entityId: lead.id, details: { provider: draft.provider } } }),
  ]);
  revalidatePath("/admin/leads");
}

async function approveAndSendAiReply(formData: FormData) {
  "use server";
  const admin = await requireRole("ADMIN");
  const input = messageIdSchema.safeParse({ leadId: formData.get("leadId"), messageId: formData.get("messageId") });
  if (!input.success) return;
  const draft = await prisma.leadMessage.findFirst({ where: { id: input.data.messageId, leadId: input.data.leadId, direction: "OUTBOUND", aiGenerated: true, sentAt: null }, include: { lead: { select: { id: true, email: true } } } });
  if (!draft) return;
  const result = await sendMail({ to: draft.lead.email, subject: draft.subject ?? `Re: ${draft.lead.id}`, text: draft.body });
  await prisma.$transaction([
    ...(result.status === "sent" ? [prisma.leadMessage.update({ where: { id: draft.id }, data: { sentAt: new Date() } })] : []),
    prisma.auditLog.create({ data: { actorId: admin.id, action: result.status === "sent" ? "LEAD_AI_REPLY_APPROVED_AND_SENT" : "LEAD_AI_REPLY_APPROVAL_FAILED", entityType: "LEAD", entityId: draft.lead.id, details: { messageId: draft.id, delivery: result.status } } }),
  ]);
  revalidatePath("/admin/leads");
}

function statusLabel(status: string) {
  return status.toLowerCase().replaceAll("_", " ");
}

export default async function AdminLeadsPage() {
  await requireRole("ADMIN");
  const leads = await prisma.lead.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { messages: { orderBy: { createdAt: "asc" } } } });
  const leadIds = leads.map((lead) => lead.id);
  const [agentNotes, agentDrafts] = await Promise.all([
    prisma.agentNote.findMany({ where: { entityType: "LEAD", entityId: { in: leadIds } }, orderBy: { createdAt: "desc" }, select: { id: true, entityId: true, body: true, createdAt: true } }),
    prisma.agentArtifact.findMany({ where: { artifactType: "lead_reply_draft" }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, title: true, content: true, createdAt: true } }),
  ]);

  return (
    <main className="admin-leads-page section-shell">
      <div className="admin-leads-heading"><span className="section-kicker">PACLIPS ADMIN · LEADS</span><h1>Brand conversations.</h1><p>Review inquiries, outreach drafts, and replies. Messages marked as drafts have not been sent.</p></div>
      {leads.length ? <div className="lead-list">{leads.map((lead) => <article className="lead-card" key={lead.id}>
        <div className="lead-card-top"><div><span className="lead-status">{statusLabel(lead.status)}</span><small> · {lead.source === "GENERAL_CONTACT" ? "general contact" : lead.source.toLowerCase().replaceAll("_", " ")}</small><h2>{lead.brandName}</h2><p>{lead.contactName} · <a href={`mailto:${lead.email}`}>{lead.email}</a>{lead.phone ? ` · ${lead.phone}` : ""}</p></div><time dateTime={lead.createdAt.toISOString()}>{lead.createdAt.toLocaleString()}</time></div>
        <div className="lead-details-grid"><div><span>Budget</span><strong>{lead.budgetRange ?? "Not provided"}</strong></div><div><span>URLs</span><strong>{lead.urls.length ? lead.urls.map((url) => safeHost(url) !== "Invalid link" ? <a href={url} target="_blank" rel="noreferrer" key={url}>{safeHost(url)}</a> : <span key={url}>Invalid link</span>) : "None provided"}</strong></div><div><span>Goals</span><strong>{lead.goals ?? "Not provided"}</strong></div></div>
        <p className="lead-original-message">{lead.message}</p>
        {(agentNotes.some((note) => note.entityId === lead.id) || agentDrafts.some((draft) => JSON.stringify(draft.content).includes(lead.id))) && <details className="lead-thread"><summary>Agent notes and reply drafts</summary><div className="lead-messages">{agentNotes.filter((note) => note.entityId === lead.id).map((note) => <div className="lead-message" key={note.id}><div><strong>Internal agent note</strong><span>{note.createdAt.toLocaleString()}</span></div><p>{note.body}</p></div>)}{agentDrafts.filter((draft) => JSON.stringify(draft.content).includes(lead.id)).map((draft) => <div className="lead-message" key={draft.id}><div><strong>{draft.title} · unsent</strong><span>{draft.createdAt.toLocaleString()}</span></div><pre>{JSON.stringify(draft.content, null, 2)}</pre></div>)}</div></details>}
        <form action={updateLeadStatus} className="lead-status-form"><input type="hidden" name="leadId" value={lead.id} /><label>Status <select name="status" defaultValue={lead.status}><option value="NEW">New</option><option value="CONTACTED">Contacted</option><option value="QUALIFIED">Qualified</option><option value="CONVERTED" disabled={!lead.convertedBrandId}>Converted</option><option value="LOST">Lost</option></select></label><button className="button button-small" type="submit">Save status</button></form>
        {lead.source === "GENERAL_CONTACT" ? <p className="lead-converted-note">General inquiries cannot be converted to a brand account. Create the brand workspace from a brand inquiry instead.</p> : lead.convertedBrandId ? <p className="lead-converted-note">Converted to brand workspace · {lead.convertedAt?.toLocaleDateString()}</p> : <form action={convertLeadToBrand} className="lead-convert-form"><input type="hidden" name="leadId" value={lead.id} /><button className="button button-small" type="submit">Convert to brand account</button><small>Creates a brand owner account from this inquiry and requires admin brand approval before campaigns can be submitted.</small></form>}
        <details className="lead-thread"><summary>Outreach thread ({lead.messages.length})</summary><div className="lead-messages">{lead.messages.map((message) => <div className="lead-message" key={message.id}><div><strong>{message.direction === "INBOUND" ? "Brand reply" : message.aiGenerated ? "AI draft · approval required" : "PACLIPS reply"}</strong><span>{message.sentAt ? `Sent ${message.sentAt.toLocaleString()}` : "Draft · not sent"}</span></div>{message.subject && <b>{message.subject}</b>}<p>{message.body}</p>{message.direction === "OUTBOUND" && message.aiGenerated && !message.sentAt && <form action={approveAndSendAiReply} className="lead-approve-form"><input type="hidden" name="leadId" value={lead.id} /><input type="hidden" name="messageId" value={message.id} /><button className="button button-small" type="submit">Approve and send</button><small>Sending requires this separate admin approval.</small></form>}</div>)}</div>
          {lead.messages.some((message) => message.direction === "INBOUND") && <form action={createAiReplyDraft} className="lead-ai-draft-form"><input type="hidden" name="leadId" value={lead.id} /><button type="submit" className="button button-secondary button-small">Draft AI reply</button><small>Creates an unsent draft for your review.</small></form>}
          <form action={sendLeadReply} className="lead-reply-form"><input type="hidden" name="leadId" value={lead.id} /><label>Subject<input name="subject" required defaultValue={`Re: ${lead.brandName} campaign`} maxLength={140} /></label><label>Reply<textarea name="body" required minLength={5} maxLength={5000} rows={4} placeholder="Write a personal reply…" /></label><button type="submit" className="button button-small">Save and send reply <span aria-hidden="true">↗</span></button><small>Resend sends when configured; otherwise the reply is stored as a draft for the team.</small></form>
        </details>
      </article>)}</div> : <div className="campaign-empty"><h2>No brand inquiries yet.</h2><p>New website inquiries will show up here.</p></div>}
    </main>
  );
}
