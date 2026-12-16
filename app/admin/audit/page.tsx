import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const events = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { actor: { select: { name: true, email: true } } } });
  return <main className="admin-page section-shell"><header className="admin-heading"><span className="section-kicker">ACCOUNTABILITY</span><h1>Every decision<br /><span className="blue-text">has a trail.</span></h1><p>Recent changes by admins and users. Sensitive payment details are not stored in this event view.</p></header>{events.length ? <div className="admin-audit-list">{events.map((event) => <article key={event.id}><time dateTime={event.createdAt.toISOString()}>{event.createdAt.toLocaleString()}</time><div><strong>{event.action.replaceAll("_", " ").toLowerCase()}</strong><small>{event.actor?.name ?? event.actor?.email ?? "System"} · {event.entityType}{event.entityId ? ` / ${event.entityId}` : ""}</small>{event.details && <code>{JSON.stringify(event.details)}</code>}</div></article>)}</div> : <div className="admin-empty"><h2>No events recorded yet.</h2><p>Admin and marketplace activity will appear in this log.</p></div>}</main>;
}
