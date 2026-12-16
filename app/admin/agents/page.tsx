import { AgentKeyManager } from "@/components/admin/AgentKeyManager";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function AgentAdminPage() {
  const [keys, control, endpoints, deliveries] = await Promise.all([
    prisma.agentApiKey.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true, keyPrefix: true, scopes: true, allowedIps: true, sandboxOnly: true, lastUsedAt: true, expiresAt: true, revokedAt: true, createdAt: true } }),
    prisma.agentControl.upsert({ where: { id: "global" }, update: {}, create: { id: "global" } }),
    prisma.agentWebhookEndpoint.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true, url: true, eventTypes: true, active: true, createdAt: true } }),
    prisma.agentWebhookDelivery.findMany({ orderBy: { createdAt: "desc" }, take: 50, select: { id: true, endpointId: true, eventId: true, eventType: true, attempts: true, deliveredAt: true, lastStatusCode: true, lastError: true, createdAt: true } }),
  ]);
  return <main className="admin-page section-shell"><header className="admin-heading"><span className="section-kicker">EXTERNAL AUTOMATION</span><h1>Scoped access,<br /><span className="blue-text">human control.</span></h1><p>Issue limited API keys, review proposals, and pause agent access globally.</p></header><AgentKeyManager initialKeys={keys.map((key) => ({ ...key, lastUsedAt: key.lastUsedAt?.toISOString() ?? null, expiresAt: key.expiresAt?.toISOString() ?? null, revokedAt: key.revokedAt?.toISOString() ?? null, createdAt: key.createdAt.toISOString() }))} initialKillSwitch={control.killSwitch} initialEndpoints={endpoints.map((endpoint) => ({ ...endpoint, createdAt: endpoint.createdAt.toISOString() }))} initialDeliveries={deliveries.map((delivery) => ({ ...delivery, deliveredAt: delivery.deliveredAt?.toISOString() ?? null, createdAt: delivery.createdAt.toISOString() }))} /></main>;
}
