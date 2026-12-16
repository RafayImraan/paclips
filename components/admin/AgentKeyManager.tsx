"use client";

import { useState } from "react";

type KeyRow = { id: string; name: string; keyPrefix: string; scopes: string[]; allowedIps: string[]; sandboxOnly: boolean; lastUsedAt: string | null; expiresAt: string | null; revokedAt: string | null; createdAt: string };
type Scope = "leads:read" | "leads:write" | "brands:read" | "campaigns:read" | "submissions:read" | "submissions:write" | "payouts:read" | "stats:read" | "views:read" | "fraud:read" | "approvals:read" | "approvals:write" | "reports:read" | "reports:write" | "webhooks:manage";
type EndpointRow = { id: string; name: string; url: string; eventTypes: string[]; active: boolean; createdAt: string };
type DeliveryRow = { id: string; endpointId: string; eventId: string; eventType: string; attempts: number; deliveredAt: string | null; lastStatusCode: number | null; lastError: string | null; createdAt: string };
const scopes: Scope[] = ["leads:read", "leads:write", "brands:read", "campaigns:read", "submissions:read", "submissions:write", "payouts:read", "stats:read", "views:read", "fraud:read", "approvals:read", "approvals:write", "reports:read", "reports:write", "webhooks:manage"];

export function AgentKeyManager({ initialKeys, initialKillSwitch, initialEndpoints, initialDeliveries }: { initialKeys: KeyRow[]; initialKillSwitch: boolean; initialEndpoints: EndpointRow[]; initialDeliveries: DeliveryRow[] }) {
  const [keys, setKeys] = useState(initialKeys);
  const [endpoints, setEndpoints] = useState(initialEndpoints);
  const [deliveries, setDeliveries] = useState(initialDeliveries);
  const [paused, setPaused] = useState(initialKillSwitch);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Scope[]>(["stats:read"]);
  const [ips, setIps] = useState("");
  const [sandboxOnly, setSandboxOnly] = useState(true);
  const [token, setToken] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function request(url: string, method: string, body?: unknown) {
    const response = await fetch(url, { method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const data = await response.json() as { data?: Record<string, unknown>; error?: string };
    if (!response.ok) throw new Error(data.error ?? "The request failed.");
    return data.data ?? {};
  }

  async function createKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNotice(""); setToken("");
    try {
      const result = await request("/api/admin/agent-keys", "POST", { name, scopes: selected, allowedIps: ips.split(/[\n,]/).map((item) => item.trim()).filter(Boolean), sandboxOnly });
      setToken(String(result.token ?? "")); setNotice("Key created. Copy the token now; it will not be shown again.");
      setName(""); setIps(""); setSelected(["stats:read"]); setSandboxOnly(true);
      const refreshed = await request("/api/admin/agent-keys", "GET");
      setKeys(refreshed.keys as KeyRow[]);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not create key."); }
    finally { setBusy(false); }
  }

  async function changeKey(id: string, action: "revoke" | "rotate") {
    if (action === "revoke" && !window.confirm("Revoke this key now? Existing agent requests will stop immediately.")) return;
    setBusy(true); setNotice("");
    try {
      const result = await request(`/api/admin/agent-keys/${id}`, "PATCH", { action });
      if (result.token) { setToken(String(result.token)); setNotice("Key rotated. Copy the new token now; it will not be shown again."); }
      const refreshed = await request("/api/admin/agent-keys", "GET"); setKeys(refreshed.keys as KeyRow[]); setEndpoints(refreshed.endpoints as EndpointRow[]); setDeliveries(refreshed.deliveries as DeliveryRow[]);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not update key."); }
    finally { setBusy(false); }
  }

  async function toggleEndpoint(endpoint: EndpointRow) {
    setBusy(true); setNotice("");
    try { await request(`/api/admin/agent-webhooks/${endpoint.id}`, "PATCH", { active: !endpoint.active }); const refreshed = await request("/api/admin/agent-keys", "GET"); setEndpoints(refreshed.endpoints as EndpointRow[]); setDeliveries(refreshed.deliveries as DeliveryRow[]); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Could not update webhook."); }
    finally { setBusy(false); }
  }

  async function toggleKillSwitch() {
    setBusy(true); setNotice("");
    try { const result = await request("/api/admin/agent-control", "PATCH", { killSwitch: !paused }); setPaused(Boolean(result.killSwitch)); setNotice(Boolean(result.killSwitch) ? "Agent API paused. All keys are blocked." : "Agent API resumed."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Could not update agent control."); }
    finally { setBusy(false); }
  }

  return <div className="agent-admin">
    <section className="admin-panel agent-control-panel"><div><span className="section-kicker">GLOBAL SAFETY CONTROL</span><h2>Agent activity is {paused ? "paused" : "live"}.</h2><p>The kill switch blocks every agent key at API authentication. Human admin access remains available.</p></div><button className={paused ? "button" : "button button-secondary"} type="button" onClick={toggleKillSwitch} disabled={busy}>{paused ? "Resume agent API" : "Pause all agent activity"}</button></section>
    <section className="admin-panel agent-create-panel"><span className="section-kicker">ISSUE A SCOPED KEY</span><h2>Create agent access.</h2><form onSubmit={createKey}>
      <label>Key name<input required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Daily operations assistant" /></label>
      <fieldset><legend>Permissions</legend><div className="agent-scope-grid">{scopes.map((scope) => <label key={scope}><input type="checkbox" checked={selected.includes(scope)} onChange={(event) => setSelected(event.target.checked ? [...selected, scope] : selected.filter((item) => item !== scope))} />{scope}</label>)}</div></fieldset>
      <label>IP allowlist <small>Optional; one IP per line or comma-separated. Configure trusted proxy headers first.</small><textarea rows={2} value={ips} onChange={(event) => setIps(event.target.value)} placeholder="203.0.113.10" /></label>
      <label className="agent-sandbox-toggle"><input type="checkbox" checked={sandboxOnly} onChange={(event) => setSandboxOnly(event.target.checked)} /> Restrict this key to non-production sandbox environments <small>Recommended. Uncheck only when issuing a reviewed production key.</small></label>
      <button className="button" disabled={busy || !selected.length}>{busy ? "Working…" : "Create key"}</button>
    </form></section>
    {token && <section className="agent-one-time-token" aria-live="polite"><strong>Copy this key now. It is shown only once.</strong><code>{token}</code><button type="button" className="button button-secondary" onClick={() => navigator.clipboard?.writeText(token)}>Copy key</button></section>}
    {notice && <p role="status" className="agent-notice">{notice}</p>}
    <section className="admin-panel"><span className="section-kicker">API KEYS</span><h2>Keys and access.</h2>{keys.length ? <div className="agent-key-list">{keys.map((key) => <article className="agent-key-row" key={key.id}><div><strong>{key.name} · {key.sandboxOnly ? "Sandbox only" : "Production enabled"}</strong><code>{key.keyPrefix}…</code><small>{key.scopes.join(" · ")}</small><small>{key.allowedIps.length ? `IP allowlist: ${key.allowedIps.join(", ")}` : "No IP restriction"} · {key.revokedAt ? "Revoked" : key.expiresAt ? `Expires ${new Date(key.expiresAt).toLocaleDateString()}` : "No expiry"}</small></div>{!key.revokedAt && <div><button className="button button-secondary button-small" type="button" disabled={busy} onClick={() => changeKey(key.id, "rotate")}>Rotate</button><button className="button button-secondary button-small" type="button" disabled={busy} onClick={() => changeKey(key.id, "revoke")}>Revoke</button></div>}</article>)}</div> : <p className="admin-muted">No agent keys have been created.</p>}</section>
    <section className="admin-panel"><span className="section-kicker">OUTBOUND WEBHOOKS</span><h2>Event endpoints.</h2>{endpoints.length ? <div className="agent-key-list">{endpoints.map((endpoint) => <article className="agent-key-row" key={endpoint.id}><div><strong>{endpoint.name} · {endpoint.active ? "Active" : "Paused"}</strong><code>{new URL(endpoint.url).hostname}</code><small>{endpoint.eventTypes.join(" · ")}</small></div><button className="button button-secondary button-small" type="button" disabled={busy} onClick={() => toggleEndpoint(endpoint)}>{endpoint.active ? "Pause webhook" : "Resume webhook"}</button></article>)}</div> : <p className="admin-muted">No webhook endpoints. An administrator-scoped key with `webhooks:manage` may add one after host allowlisting and secret encryption are configured.</p>}</section>
    <section className="admin-panel"><span className="section-kicker">DELIVERY LOG</span><h2>Recent webhook attempts.</h2>{deliveries.length ? <div className="agent-delivery-list">{deliveries.map((delivery) => <article key={delivery.id}><div><strong>{delivery.eventType}</strong><small>Endpoint {delivery.endpointId} · event {delivery.eventId} · {delivery.attempts} attempt(s)</small></div><span>{delivery.deliveredAt ? `Delivered ${new Date(delivery.deliveredAt).toLocaleString()}` : `Pending${delivery.lastStatusCode ? ` · HTTP ${delivery.lastStatusCode}` : ""}`}</span>{delivery.lastError && <small>{delivery.lastError}</small>}</article>)}</div> : <p className="admin-muted">Webhook delivery attempts will appear here.</p>}</section>
  </div>;
}
