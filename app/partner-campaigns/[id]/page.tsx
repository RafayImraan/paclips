import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isPartnerCampaignPublishable } from "@/server/partner-campaigns/policy";
import { submitPartnerPost } from "../actions";

export const dynamic = "force-dynamic";

function platformLabels(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  const names: Record<string, string> = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube", x: "X", facebook: "Facebook" };
  return [...new Set(raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const platform = (item as { platform?: unknown }).platform;
    return typeof platform === "string" && names[platform.toLowerCase()] ? [names[platform.toLowerCase()]] : [];
  }))];
}

function resources(raw: unknown): Array<{ id: string; name: string; url: string; type: string }> {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const resource = item as { id?: unknown; name?: unknown; url?: unknown; type?: unknown };
    if (typeof resource.url !== "string" || !resource.url.startsWith("https://")) return [];
    return [{
      id: typeof resource.id === "string" ? resource.id : resource.url,
      name: typeof resource.name === "string" && resource.name.trim() ? resource.name : "Campaign resource",
      url: resource.url,
      type: typeof resource.type === "string" ? resource.type : "resource",
    }];
  });
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let campaign = null as Awaited<ReturnType<typeof prisma.partnerCampaign.findUnique>>;
  try {
    campaign = await prisma.partnerCampaign.findUnique({ where: { id } });
  } catch {
    campaign = null;
  }
  if (!campaign?.publishedAt || !isPartnerCampaignPublishable(campaign) || !campaign.localTitle) {
    return { title: "Partner campaign", robots: { index: false, follow: false } };
  }
  const title = `${campaign.localTitle} · ${campaign.displayBrand ?? "Partner campaign"}`;
  const description = campaign.localBrief?.slice(0, 160) ?? "Verified partner campaign brief for Pakistan-based creators.";
  return {
    title,
    description,
    alternates: { canonical: `/partner-campaigns/${id}` },
    openGraph: { title, description, url: `/partner-campaigns/${id}`, type: "article" },
  };
}

export default async function PartnerCampaignDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query, session] = await Promise.all([params, searchParams, auth().catch(() => null)]);
  const campaign = await (async () => {
    try { return await prisma.partnerCampaign.findUnique({ where: { id } }); }
    catch { return null; }
  })();
  if (!campaign?.publishedAt || !isPartnerCampaignPublishable(campaign)) notFound();

  const submitted = query.submitted === "1";
  const error = typeof query.error === "string" ? query.error : "";
  const campaignPlatforms = platformLabels(campaign.sourcePlatforms);
  const campaignResources = resources(campaign.sourceResources);
  const submitUrl = `/login?next=${encodeURIComponent(`/partner-campaigns/${campaign.id}`)}`;

  return (
    <main>
      <section className="ed-detail-hero">
        <div className="ed-wrap">
          <Link href="/campaigns" className="ed-label" style={{ color: "rgba(255,255,255,.7)", display: "inline-flex", marginBottom: 20 }}>← All campaigns</Link>
          <div className="ed-detail-hero-grid">
            <div>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <span className="ed-photo-stamp is-clipping" style={{ position: "static" }}>Partner campaign</span>
                <span className="ed-label" style={{ color: "rgba(255,255,255,.7)" }}>VERIFIED FOR PAKISTAN-BASED CREATORS</span>
              </div>
              <p style={{ marginTop: 16, fontWeight: 700 }}>{campaign.displayBrand}</p>
              <h1>{campaign.localTitle}</h1>
              <p>{campaign.localBrief}</p>
              <div className="mono" style={{ marginTop: 18, fontSize: 12, color: "var(--yellow)" }}>{campaignPlatforms.join(" · ") || "See campaign terms for allowed platforms"}</div>
            </div>
            <aside className="ed-join-rail">
              <span className="ed-label">{campaign.submissionMode === "CONTENT_REWARDS_DIRECT" ? "SOURCE-LISTED RATE" : "YOUR CREATOR REWARD"}</span>
              <strong className="mono" style={{ display: "block", marginTop: 8, fontSize: 23 }}>{campaign.creatorOfferLabel}</strong>
              <p style={{ marginTop: 12, color: "var(--ink-2)", fontSize: 13.5, lineHeight: 1.6 }}>{campaign.creatorOfferText}</p>
              <small style={{ display: "block", marginTop: 12, color: "var(--ink-muted)" }}>{campaign.submissionMode === "CONTENT_REWARDS_DIRECT" ? "The rate and payment eligibility are controlled by the official Content Rewards campaign terms; PACLIPS does not collect this campaign's post URL or record its payout." : "The creator offer and settlement conditions above apply to this brief."}</small>
            </aside>
          </div>
        </div>
      </section>

      <div className="ed-wrap ed-detail-body">
        <div>
          <section className="ed-detail-block">
            <span className="ed-label">CREATOR RULES</span>
            <h2>What this brief requires</h2>
            <p style={{ marginTop: 12, whiteSpace: "pre-wrap", color: "var(--ink-2)", fontSize: 15.5, lineHeight: 1.7 }}>{campaign.localRulesText}</p>
          </section>
          {campaign.submissionMode !== "CONTENT_REWARDS_DIRECT" && campaignResources.length > 0 && (
            <section className="ed-detail-block">
              <span className="ed-label">APPROVED CAMPAIGN RESOURCES</span>
              <h2>Assets and references</h2>
              <ul style={{ marginTop: 12, display: "grid", gap: 9 }}>
                {campaignResources.map((resource) => (
                  <li key={resource.id}><a href={resource.url} target="_blank" rel="noopener noreferrer" className="ed-text-link">{resource.name} · {resource.type} ↗</a></li>
                ))}
              </ul>
            </section>
          )}
          <section className="ed-detail-block">
            <span className="ed-label">SUBMISSION &amp; CONTENT USE</span>
            <h2>Before you submit</h2>
            <p style={{ marginTop: 12, color: "var(--ink-2)", fontSize: 14.5, lineHeight: 1.7 }}>
              {campaign.submissionMode === "CONTENT_REWARDS_DIRECT" ? (
                <>This brief requires you to join and submit each clip directly on the official Content Rewards campaign page. PACLIPS does not collect or forward the post URL for this campaign. Review the official source terms and the clip-use rules above before you submit. The named campaign operator is <strong>{campaign.contentRecipientName}</strong>.</>
              ) : (
                <>This brief accepts a public post URL. By submitting, you authorize the campaign operator to share the URL and related submission details with <strong>{campaign.contentRecipientName}</strong> for review and fulfillment of this brief, under the rules and creator offer shown on this page. Do not submit content or music you do not have the right to use.</>
              )}
            </p>
          </section>
        </div>

        <aside className="ed-join-rail" id="submit-panel" aria-label={campaign.submissionMode === "CONTENT_REWARDS_DIRECT" ? "Open the official campaign page" : "Submit your public post link"}>
          {campaign.submissionMode === "CONTENT_REWARDS_DIRECT" ? (
            <>
              <span className="ed-label">SUBMIT ON CONTENT REWARDS</span>
              <p style={{ marginTop: 12, color: "var(--ink-2)", fontSize: 14, lineHeight: 1.65 }}>This campaign&apos;s source instructions require joining and submitting through Content Rewards. PACLIPS does not accept the clip URL in this route.</p>
              <a href={campaign.sourceUrl} target="_blank" rel="noopener noreferrer" className="ed-btn ed-btn-cobalt" style={{ marginTop: 14 }}>Open official campaign ↗</a>
              <small style={{ display: "block", marginTop: 12, color: "var(--ink-muted)" }}>Check the source page for current status, eligibility, assets and payment terms before participating.</small>
            </>
          ) : (
            <>
              <span className="ed-label">SUBMIT A PUBLIC POST URL</span>
              {submitted ? <div className="ed-notice" role="status" style={{ marginTop: 12 }}>Your post URL was received for review.</div> : null}
              {error === "invalid" && <div className="ed-notice" role="alert" style={{ marginTop: 12 }}>Enter a public HTTPS post URL from an accepted social platform and accept the sharing terms.</div>}
              {error === "duplicate" && <div className="ed-notice" role="alert" style={{ marginTop: 12 }}>That post URL has already been submitted.</div>}
              {error === "mode" && <div className="ed-notice" role="alert" style={{ marginTop: 12 }}>This campaign requires a submission method that is not enabled on this site yet.</div>}
              {error === "platform" && <div className="ed-notice" role="alert" style={{ marginTop: 12 }}>The submitted post platform is not accepted by this campaign.</div>}
              {session?.user?.role === "CREATOR" ? (
                <form action={submitPartnerPost} style={{ display: "grid", gap: 12, marginTop: 14 }}>
                  <input type="hidden" name="campaignId" value={campaign.id} />
                  <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }}>
                    Public post URL
                    <input name="postUrl" type="url" inputMode="url" placeholder="https://www.tiktok.com/@.../video/..." required maxLength={2048} />
                  </label>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 9, color: "var(--ink-2)", fontSize: 12.5, lineHeight: 1.55 }}>
                    <input name="consent" type="checkbox" value="yes" required style={{ marginTop: 3 }} />
                    <span>I confirm this is my public post and agree that its URL and submission details may be shared with {campaign.contentRecipientName} for this brief.</span>
                  </label>
                  <button className="ed-btn ed-btn-cobalt" type="submit">Submit link</button>
                </form>
              ) : (
                <Link href={submitUrl} className="ed-btn ed-btn-cobalt" style={{ marginTop: 14 }}>Sign in to submit</Link>
              )}
              {session?.user?.role === "CREATOR" && <Link href="/partner-campaigns/submissions" className="ed-text-link" style={{ marginTop: 12, display: "inline-flex" }}>View my submitted links ↗</Link>}
              <small style={{ display: "block", marginTop: 12, color: "var(--ink-muted)" }}>Draft-file uploads are not accepted in this workflow.</small>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
