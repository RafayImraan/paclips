import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isPartnerCampaignPublishable } from "@/server/partner-campaigns/policy";
import { joinPartnerCampaign, submitPartnerPost } from "@/app/partner-campaigns/actions";
import { CampaignPoolMotion } from "@/components/campaigns/CampaignPoolMotion";
import { PARTNER_CREATOR_SHARE_BPS } from "@/server/partner-campaigns/manual";

function platformLabels(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  const names: Record<string, string> = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube", x: "X", facebook: "Facebook" };
  return [...new Set(raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const value = (item as { platform?: unknown }).platform;
    return typeof value === "string" && names[value.toLowerCase()] ? [names[value.toLowerCase()]] : [];
  }))];
}

function campaignResources(raw: unknown): Array<{ id: string; name: string; url: string; type: string }> {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const resource = item as { id?: unknown; name?: unknown; url?: unknown; type?: unknown };
    if (typeof resource.url !== "string" || !resource.url.startsWith("https://")) return [];
    return [{ id: typeof resource.id === "string" ? resource.id : resource.url, name: typeof resource.name === "string" && resource.name.trim() ? resource.name : "Campaign resource", url: resource.url, type: typeof resource.type === "string" ? resource.type : "resource" }];
  });
}

function poolAmounts(campaign: { sourceBudget: unknown; sourceRemainingMinor: number | null }) {
  const root = campaign.sourceBudget && typeof campaign.sourceBudget === "object" ? campaign.sourceBudget as Record<string, unknown> : {};
  const budget = root.budget && typeof root.budget === "object" ? root.budget as Record<string, unknown> : {};
  const remainingRoot = root.remaining && typeof root.remaining === "object" ? root.remaining as Record<string, unknown> : {};
  const sourceTotal = typeof budget.value === "number" ? budget.value : campaign.sourceRemainingMinor ?? 0;
  const sourceRemaining = typeof campaign.sourceRemainingMinor === "number" ? campaign.sourceRemainingMinor : typeof remainingRoot.value === "number" ? remainingRoot.value : sourceTotal;
  const total = Math.floor(sourceTotal * PARTNER_CREATOR_SHARE_BPS / 10_000);
  const remaining = Math.floor(Math.max(0, Math.min(sourceTotal, sourceRemaining)) * PARTNER_CREATOR_SHARE_BPS / 10_000);
  const currency = String(budget.currency ?? "USD").toUpperCase();
  const money = (minor: number) => `${currency === "USD" ? "$" : ""}${(minor / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${currency === "USD" ? "" : ` ${currency}`}`;
  return { total: money(total), remaining: money(remaining), spentPercent: total > 0 ? Math.min(100, Math.max(0, Math.round((total - remaining) / total * 100))) : 0 };
}

export async function PartnerCampaignExperience({ id, query }: { id: string; query: Record<string, string | string[] | undefined> }) {
  const [campaign, session] = await Promise.all([
    prisma.partnerCampaign.findUnique({ where: { id } }).catch(() => null),
    auth().catch(() => null),
  ]);
  if (!campaign?.publishedAt || !isPartnerCampaignPublishable(campaign)) notFound();

  const [membership, creatorSubmissions] = session?.user?.id ? await Promise.all([
    prisma.partnerCampaignMember.findUnique({ where: { partnerCampaignId_userId: { partnerCampaignId: campaign.id, userId: session.user.id } }, select: { status: true } }).catch(() => null),
    prisma.partnerSubmission.findMany({ where: { partnerCampaignId: campaign.id, userId: session.user.id }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, status: true, createdAt: true } }).catch(() => []),
  ]) : [null, []];
  const joined = Boolean(membership && ["JOINED", "ACTIVE"].includes(membership.status));
  const submitted = query.submitted === "1";
  const sheetSynced = query.sheet === "synced";
  const error = typeof query.error === "string" ? query.error : "";
  const platforms = platformLabels(campaign.sourcePlatforms);
  const resources = campaignResources(campaign.sourceResources);
  const pool = poolAmounts(campaign);
  const loginUrl = `/login?next=${encodeURIComponent(`/campaigns/${campaign.id}`)}`;

  return <main>
    <section className="ed-detail-hero"><div className="ed-wrap">
      <Link href="/campaigns" className="ed-label" style={{ color: "rgba(255,255,255,.7)", display: "inline-flex", marginBottom: 20 }}>← All campaigns</Link>
      <div className="ed-detail-hero-grid"><div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}><span className="ed-photo-stamp is-clipping" style={{ position: "static" }}>PACLIPS managed</span><span className="ed-label" style={{ color: "rgba(255,255,255,.7)" }}>VERIFIED FOR PAKISTAN-BASED CREATORS</span></div>
        <h1>{campaign.localTitle}</h1><p>{campaign.localBrief}</p>
        <div className="mono" style={{ marginTop: 18, fontSize: 12, color: "var(--yellow)" }}>{platforms.join(" · ") || "See campaign terms for allowed platforms"}</div>
      </div><aside className="ed-join-rail"><span className="ed-label">YOUR CREATOR REWARD</span><strong className="mono" style={{ display: "block", marginTop: 8, fontSize: 23, lineHeight: 1.25, color: "var(--ink)" }}>{campaign.creatorOfferLabel}</strong><p style={{ marginTop: 12, color: "var(--ink-2)", fontSize: 13.5, lineHeight: 1.6 }}>{campaign.creatorOfferText}</p><CampaignPoolMotion total={pool.total} remaining={pool.remaining} spentPercent={pool.spentPercent} /><small style={{ display: "block", marginTop: 12, color: "var(--ink-muted)" }}>PACLIPS manages this brief, submission records and creator payout coordination. The campaign reviewer’s final decision is shown here. Approved earnings become available after campaign funds clear.</small></aside></div>
    </div></section>
    <div className="ed-wrap ed-detail-body"><div>
      <section className="ed-detail-block"><span className="ed-label">CREATOR RULES</span><h2>What this brief requires</h2><p style={{ marginTop: 12, whiteSpace: "pre-wrap", color: "var(--ink-2)", fontSize: 15.5, lineHeight: 1.7 }}>{campaign.localRulesText}</p></section>
      {resources.length > 0 && <section className="ed-detail-block"><span className="ed-label">APPROVED CAMPAIGN RESOURCES</span><h2>Assets and references</h2><ul style={{ marginTop: 12, display: "grid", gap: 9 }}>{resources.map((resource) => <li key={resource.id}><a href={resource.url} target="_blank" rel="noopener noreferrer" className="ed-text-link">{resource.name} · {resource.type} ↗</a></li>)}</ul></section>}
      <section className="ed-detail-block"><span className="ed-label">SUBMISSION &amp; CONTENT USE</span><h2>Before you submit</h2><p style={{ marginTop: 12, color: "var(--ink-2)", fontSize: 14.5, lineHeight: 1.7 }}>Submit a public post URL you own. PACLIPS records it for this brief and shares it with the authorized campaign reviewer. Use only campaign assets and music you have permission to publish. The reviewer’s decision is final for campaign approval; approved creator earnings are paid after the corresponding campaign funds clear.</p></section>
    </div><aside className="ed-join-rail" id="submit-panel" aria-label="Join and submit to this campaign">
      <span className="ed-label">JOIN &amp; SUBMIT</span><p style={{ marginTop: 12, color: "var(--ink-2)", fontSize: 14, lineHeight: 1.65 }}>Join this brief, publish on an accepted platform, then submit your public clip URL here. Your campaign and review status also appear in your creator dashboard.</p>
      {submitted && <div className="ed-notice" role="status" style={{ marginTop: 12 }}>{sheetSynced ? "Your clip link was received and added to the PACLIPS review sheet." : "Your clip link was received by PACLIPS. Sheet sync is pending; the team can retry it."}</div>}
      {error === "invalid" && <div className="ed-notice" role="alert" style={{ marginTop: 12 }}>Enter a public HTTPS post URL from an accepted social platform and accept the sharing terms.</div>}{error === "duplicate" && <div className="ed-notice" role="alert" style={{ marginTop: 12 }}>That post URL has already been submitted.</div>}{error === "platform" && <div className="ed-notice" role="alert" style={{ marginTop: 12 }}>The submitted post platform is not accepted by this campaign.</div>}{error === "join-first" && <div className="ed-notice" role="alert" style={{ marginTop: 12 }}>Join this campaign before submitting a clip.</div>}
      {joined && <div className="ed-notice" role="status" style={{ marginTop: 12 }}>You joined this campaign. Submit your clip link below.</div>}
      {creatorSubmissions.length > 0 && <section aria-label="Your clip review status" style={{ display: "grid", gap: 8, marginTop: 18 }}><span className="ed-label">YOUR CLIP STATUS</span>{creatorSubmissions.map((item) => { const labels: Record<string, string> = { RECEIVED: "Received · waiting for review", FORWARDED: "Forwarded for campaign review", SOURCE_APPROVED: "Approved · funds pending", SOURCE_REJECTED: "Rejected", ON_HOLD: "On hold", SOURCE_SETTLED: "Funds cleared · payout queued", PAID: "Paid" }; return <div key={item.id} className="ed-notice" role="status">{item.createdAt.toLocaleDateString()} · {labels[item.status] ?? item.status.replaceAll("_", " ")}</div>; })}</section>}
      {session?.user?.role === "CREATOR" ? joined ? <form action={submitPartnerPost} style={{ display: "grid", gap: 12, marginTop: 14 }}><input type="hidden" name="campaignId" value={campaign.id} /><label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }}>Public clip link<input name="postUrl" type="url" inputMode="url" placeholder="https://www.tiktok.com/@.../video/..." required maxLength={2048} /></label><label style={{ display: "flex", alignItems: "flex-start", gap: 9, color: "var(--ink-2)", fontSize: 12.5, lineHeight: 1.55 }}><input name="consent" type="checkbox" value="yes" required style={{ marginTop: 3 }} /><span>I confirm this is my public post and agree that its URL and submission details may be shared with the authorized campaign reviewer.</span></label><button className="ed-btn ed-btn-cobalt" type="submit">Submit clip</button></form> : <form action={joinPartnerCampaign} style={{ marginTop: 14 }}><input type="hidden" name="campaignId" value={campaign.id} /><button className="ed-btn ed-btn-cobalt" type="submit">Join campaign</button></form> : <Link href={loginUrl} className="ed-btn ed-btn-cobalt" style={{ marginTop: 14 }}>Sign in to join</Link>}
      <Link href="/dashboard#my-submissions" className="ed-text-link" style={{ display: "inline-flex", marginTop: 18 }}>View all my submissions ↗</Link>
    </aside></div>
  </main>;
}
