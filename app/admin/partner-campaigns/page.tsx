import type { PartnerCampaign } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { markPartnerPayoutPaid, recordPartnerReceipt, saveManualPartnerCampaign, updatePartnerSubmissionStatus } from "./actions";

export const dynamic = "force-dynamic";

function sourceRemainingLabel(raw: unknown) {
  if (!raw || typeof raw !== "object") return "Not entered";
  const remaining = (raw as { remaining?: unknown }).remaining;
  if (!remaining || typeof remaining !== "object") return "Not entered";
  const value = (remaining as { value?: unknown }).value;
  const currency = (remaining as { currency?: unknown }).currency;
  if (!Number.isSafeInteger(value) || typeof currency !== "string") return "Unknown";
  return `${currency.toUpperCase()} ${(Number(value) / 100).toFixed(2)}`;
}

function sourceCurrency(raw: unknown) {
  if (!raw || typeof raw !== "object") return "USD";
  const remaining = (raw as { remaining?: unknown }).remaining;
  if (!remaining || typeof remaining !== "object") return "USD";
  const currency = (remaining as { currency?: unknown }).currency;
  return typeof currency === "string" ? currency.toUpperCase() : "USD";
}

function platformsCsv(raw: unknown) {
  if (!Array.isArray(raw)) return "";
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const platform = (item as { platform?: unknown }).platform;
    return typeof platform === "string" ? [platform] : [];
  }).join(", ");
}

function resourcesText(raw: unknown) {
  if (!Array.isArray(raw)) return "";
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const resource = item as { name?: unknown; url?: unknown };
    if (typeof resource.url !== "string" || !resource.url.startsWith("https://")) return [];
    return [`${typeof resource.name === "string" ? resource.name : "Campaign resource"} | ${resource.url}`];
  }).join("\n");
}

function ManualCampaignFields({ campaign }: { campaign?: PartnerCampaign }) {
  return (
    <>
      {campaign ? <input type="hidden" name="partnerCampaignId" value={campaign.id} /> : null}
      <label>Content Rewards campaign URL<input name="sourceUrl" type="url" defaultValue={campaign?.sourceUrl ?? ""} placeholder="https://contentrewards.com/c/campaigns/..." required /></label>
      <div className="admin-form-grid">
        <label>Campaign ID (from URL; optional)<input name="sourceCampaignId" defaultValue={campaign?.sourceCampaignId ?? ""} /></label>
        <label>Source organization label (optional)<input name="sourceOrganizationId" defaultValue={campaign?.sourceOrganizationId === "manual-content-rewards" ? "" : campaign?.sourceOrganizationId ?? ""} placeholder="Internal label" /></label>
      </div>
      <label>Source campaign name<input name="sourceName" defaultValue={campaign?.sourceName ?? ""} maxLength={500} required /></label>
      <label>Source brief / requirements<textarea name="sourceDescription" defaultValue={campaign?.sourceDescription ?? ""} maxLength={20000} rows={4} /></label>
      <div className="admin-form-grid">
        <label>Manually checked source status<select name="sourceStatus" defaultValue={campaign?.sourceStatus ?? "active"}><option value="needs_verification">Needs source verification</option><option value="active">Active</option><option value="paused">Paused</option><option value="archived">Archived / removed</option><option value="scheduled">Scheduled</option><option value="draft">Draft</option></select></label>
        <label>Source visibility<select name="sourceVisibility" defaultValue={campaign?.sourceVisibility ?? "public"}><option value="public">Public</option><option value="private">Private</option></select></label>
        <label>Creator access<select name="sourceAccess" defaultValue={campaign?.sourceAccess ?? "open"}><option value="open">Open</option><option value="application">Application required (not publishable)</option><option value="private">Invite-only (not publishable)</option></select></label>
        <label>Source payment model<input name="sourceType" defaultValue={campaign?.sourceType ?? "cpm"} maxLength={80} placeholder="cpm / per_post / pool / retainer" required /></label>
      </div>
      <label>Accepted platforms (comma-separated)<input name="sourcePlatforms" defaultValue={platformsCsv(campaign?.sourcePlatforms)} placeholder="tiktok, instagram, youtube" required /></label>
      <label>Approved resources (one per line: label | HTTPS URL)<textarea name="sourceResourcesText" defaultValue={resourcesText(campaign?.sourceResources)} maxLength={10000} rows={3} /></label>
      <label>Submission route<select name="submissionMode" defaultValue={campaign?.submissionMode ?? "PUBLIC_URL"}><option value="PUBLIC_URL">Creator submits URL to PACLIPS for manual handoff</option><option value="CONTENT_REWARDS_DIRECT">Creator joins and submits on Content Rewards</option></select></label>
      <div className="admin-form-grid">
        <label>Source budget state<select name="sourceBudgetState" defaultValue={campaign?.sourceBudgetState ?? "unknown"}><option value="funded">Funded</option><option value="unfunded">Unfunded</option><option value="unknown">Unknown</option></select></label>
        <label>Remaining source amount<input name="sourceRemainingAmount" type="number" min="0" step="0.01" defaultValue={campaign?.sourceRemainingMinor != null ? (campaign.sourceRemainingMinor / 100).toFixed(2) : ""} placeholder="Enter checked balance" /></label>
        <label>Source currency<input name="sourceCurrency" defaultValue={sourceCurrency(campaign?.sourceBudget)} maxLength={3} pattern="[A-Za-z]{3}" required /></label>
      </div>
      <div className="admin-form-grid">
        <label>Display brand / client name<input name="displayBrand" defaultValue={campaign?.displayBrand ?? ""} maxLength={100} required /></label>
        <label>Content recipient<input name="contentRecipientName" defaultValue={campaign?.contentRecipientName ?? ""} maxLength={150} required /></label>
      </div>
      <label>Local campaign title<input name="localTitle" defaultValue={campaign?.localTitle ?? campaign?.sourceName ?? ""} maxLength={180} required /></label>
      <label>Creator-facing brief<textarea name="localBrief" defaultValue={campaign?.localBrief ?? ""} maxLength={3000} rows={4} required /></label>
      <label>Creator rules and clip-use/forwarding terms<textarea name="localRulesText" defaultValue={campaign?.localRulesText ?? ""} maxLength={6000} rows={5} required /></label>
      <div className="admin-form-grid">
        <label>Pakistan creator eligibility<select name="creatorEligibility" defaultValue={campaign?.creatorEligibility ?? "REVIEW_REQUIRED"}><option value="REVIEW_REQUIRED">Needs review</option><option value="PK_ALLOWED">Pakistan creators allowed</option><option value="PK_EXCLUDED">Pakistan creators excluded</option></select></label>
        <label>Creator reward label<input name="creatorOfferLabel" defaultValue={campaign?.creatorOfferLabel ?? ""} maxLength={100} placeholder="Exact creator-facing reward" required /></label>
      </div>
      <label>Full creator payout terms<textarea name="creatorOfferText" defaultValue={campaign?.creatorOfferText ?? ""} maxLength={3000} rows={4} placeholder="Currency, basis, caps, minimums, deductions and settlement timing." required /></label>
      <label>Manual source check note<input name="sourceCheckNote" defaultValue={campaign?.sourceCheckNote ?? ""} maxLength={500} placeholder="When/what did you verify on Content Rewards?" /></label>
      <label className="admin-check-row"><input type="checkbox" name="sourceCheckConfirmed" value="yes" defaultChecked={campaign?.sourceCheckState === "MANUALLY_CHECKED"} /> I checked the source campaign status and terms manually.</label>
      <div className="admin-form-grid">
        <button className="button button-secondary button-small" name="decision" value="SAVE">Save for review</button>
        <button className="button button-small" name="decision" value="PUBLISH">Approve &amp; publish</button>
        {campaign ? <button className="button button-secondary button-small" name="decision" value="UNLIST">Unlist</button> : null}
        {campaign ? <button className="button button-secondary button-small" name="decision" value="REJECT">Reject</button> : null}
      </div>
    </>
  );
}

function moneyLabel(amount: number | null, currency: string | null) {
  return amount != null && currency ? `${currency} ${(amount / 100).toFixed(2)}` : "Not recorded";
}

async function getPartnerSubmissionRows() {
  return prisma.partnerSubmission.findMany({
    orderBy: { createdAt: "desc" },
    take: 150,
    include: { user: { select: { name: true, email: true } }, partnerCampaign: { select: { id: true, localTitle: true } } },
  });
}

export default async function AdminPartnerCampaignsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  let campaigns: Awaited<ReturnType<typeof prisma.partnerCampaign.findMany>> = [];
  let submissions: Awaited<ReturnType<typeof getPartnerSubmissionRows>> = [];
  let databaseReady = true;
  try {
    [campaigns, submissions] = await Promise.all([
      prisma.partnerCampaign.findMany({ orderBy: [{ updatedAt: "desc" }], take: 200 }),
      getPartnerSubmissionRows(),
    ]);
  } catch {
    databaseReady = false;
  }

  const notice = typeof params.notice === "string" ? params.notice : "";
  const newestCheck = campaigns.reduce<Date | null>((latest, campaign) => !campaign.lastSourceCheckedAt || latest && latest > campaign.lastSourceCheckedAt ? latest : campaign.lastSourceCheckedAt, null);

  return (
    <main className="admin-page section-shell">
      <header className="admin-heading">
        <span className="section-kicker">MANUAL PARTNER CAMPAIGN DESK</span>
        <h1>Authorized briefs,<br /><span className="blue-text">for local creators.</span></h1>
        <p>PACLIPS is an independent creator marketplace. This optional admin desk manually enters authorized external briefs; it has no source-platform integration or affiliation. Verify the source terms before publishing and update or unlist a brief when its source changes.</p>
      </header>
      {notice && <div className="admin-notice" role={notice === "saved" ? "status" : "alert"}>{noticeMessages[notice] ?? "Check the campaign fields and source requirements."}</div>}

      {!databaseReady ? (
        <div className="admin-empty" role="status"><h2>Partner campaign tables are not available yet.</h2><p>The additive migration is prepared locally but has not been applied. Apply it only after client sign-off.</p></div>
      ) : (
        <>
          <section className="admin-review-card">
            <div>
              <span className="brand-campaign-status campaign-active">MANUAL SOURCE ENTRY</span>
              <p style={{ marginTop: 8 }}>Campaign status is checked and maintained by an administrator; there is no automatic source sync.</p>
              <small>Most recent manual source check: {newestCheck?.toLocaleString() ?? "Never"} · campaigns: {campaigns.length} · clip URLs: {submissions.length}</small>
            </div>
          </section>

          <section style={{ marginTop: 28 }}>
            <header className="admin-heading"><span className="section-kicker">ADD CAMPAIGN</span><h2>Enter the authorized brief.</h2><p>Only enter campaigns the client is authorized to display. Verify that Pakistani creators are allowed and fill the actual creator offer before publishing.</p></header>
            <form action={saveManualPartnerCampaign} className="admin-review-card manual-partner-campaign-form"><ManualCampaignFields /></form>
          </section>

          <section style={{ marginTop: 36 }}>
            <header className="admin-heading"><span className="section-kicker">CAMPAIGN DIRECTORY</span><h2>Update or unlist.</h2><p>When a source brief pauses, closes or changes, check it manually and update the PACLIPS entry. The automatic source sync is off.</p></header>
            {campaigns.length ? (
              <div className="admin-card-list">
                {campaigns.map((campaign) => (
                  <article className="admin-review-card" key={campaign.id}>
                    <div>
                      <span className={`brand-campaign-status campaign-${campaign.reviewStatus.toLowerCase()}`}>{campaign.reviewStatus.replaceAll("_", " ")}</span>
                      <span className={`brand-campaign-status campaign-${campaign.creatorEligibility.toLowerCase()}`} style={{ marginLeft: 6 }}>{campaign.creatorEligibility.replaceAll("_", " ")}</span>
                      <h3>{campaign.localTitle || campaign.sourceName}</h3>
                      <p>{campaign.displayBrand ?? "No display brand"} · source status {campaign.sourceStatus} · access {campaign.sourceAccess} · source check {campaign.sourceCheckState.replaceAll("_", " ")}</p>
                      <small>Source budget state: {campaign.sourceBudgetState ?? "unknown"} · remaining: {sourceRemainingLabel(campaign.sourceBudget)}</small>
                      <small>Last manually checked: {campaign.lastSourceCheckedAt?.toLocaleString() ?? "Never"} · submission: {campaign.submissionMode}</small>
                      {campaign.sourceCheckNote && <small>Check note: {campaign.sourceCheckNote}</small>}
                      <a className="text-link" href={campaign.sourceUrl} target="_blank" rel="noopener noreferrer">Open source campaign ↗</a>
                      {campaign.creatorOfferLabel && <p style={{ marginTop: 8 }}>Creator offer: {campaign.creatorOfferLabel}</p>}
                    </div>
                    <form action={saveManualPartnerCampaign} className="manual-partner-campaign-form"><ManualCampaignFields campaign={campaign} /></form>
                  </article>
                ))}
              </div>
            ) : <div className="admin-empty"><h2>No campaigns entered yet.</h2><p>Add an authorized Content Rewards campaign above. It will stay off the public board until reviewed and published.</p></div>}
          </section>

          <section style={{ marginTop: 36 }}>
            <header className="admin-heading"><span className="section-kicker">PACLIPS URL SUBMISSIONS &amp; CASHOUT TRACKING</span><h2>Forward and settle manually.</h2><p>For PACLIPS URL campaigns, the client manually forwards creator links when the source permits it. Campaigns set to Content Rewards direct submission send creators to the source platform and do not enter this queue. Record any actual client settlement and cashout here; no transfer is performed.</p></header>
            {submissions.length ? (
              <div className="admin-card-list">
                {submissions.map((submission) => (
                  <article className="admin-review-card" key={submission.id}>
                    <div>
                      <span className={`brand-campaign-status campaign-${submission.status.toLowerCase()}`}>{submission.status.replaceAll("_", " ")}</span>
                      <h3>{submission.partnerCampaign.localTitle ?? "Partner campaign"}</h3>
                      <p>{submission.user.name || submission.user.email || "Creator"} · {new Date(submission.createdAt).toLocaleString()}</p>
                      <a className="text-link" href={submission.url} target="_blank" rel="noopener noreferrer">Open public post ↗</a>
                      {submission.sourceSubmissionId && <small>Content Rewards reference: {submission.sourceSubmissionId}</small>}
                      {submission.sourceReceiptMinor != null && <small>Client-received amount: {moneyLabel(submission.sourceReceiptMinor, submission.sourceReceiptCurrency)} · creator share (50%): {moneyLabel(submission.creatorPayoutMinor, submission.creatorPayoutCurrency)}</small>}
                      {submission.paymentReference && <small>Cashout reference: {submission.paymentReference} · paid {submission.paidAt?.toLocaleString() ?? ""}</small>}
                      {submission.reviewerNote && <small>Admin note: {submission.reviewerNote}</small>}
                    </div>
                    <div>
                      {!["PAID", "SOURCE_REJECTED", "SOURCE_SETTLED"].includes(submission.status) && (
                        <form action={updatePartnerSubmissionStatus} className="manual-partner-submission-form">
                          <input type="hidden" name="submissionId" value={submission.id} />
                          <label>Status<select name="status" defaultValue={submission.status}><option value="RECEIVED">Received</option><option value="FORWARDED">Manually forwarded</option><option value="SOURCE_APPROVED">Source approved</option><option value="SOURCE_REJECTED">Source rejected</option><option value="ON_HOLD">On hold</option></select></label>
                          <label>Content Rewards submission ID (if available)<input name="sourceSubmissionId" defaultValue={submission.sourceSubmissionId ?? ""} maxLength={160} /></label>
                          <label>Admin note<input name="note" defaultValue={submission.reviewerNote ?? ""} maxLength={1000} /></label>
                          <button className="button button-secondary button-small">Save status</button>
                        </form>
                      )}
                      {submission.status === "SOURCE_APPROVED" && submission.sourceReceiptMinor === null && (
                        <form action={recordPartnerReceipt} className="manual-partner-submission-form">
                          <input type="hidden" name="submissionId" value={submission.id} />
                          <label>Amount actually received by client for this post<input name="receivedAmount" type="number" min="0.01" step="0.01" required /></label>
                          <label>Currency<select name="currency"><option value="USD">USD</option><option value="PKR">PKR</option></select></label>
                          <label>Receipt reference<input name="reference" maxLength={160} /></label>
                          <small>The amount is entered manually after settlement; the local ledger calculates a 50% creator share. No Content Rewards money transfer is performed by PACLIPS.</small>
                          <button className="button button-small">Record receipt &amp; creator share</button>
                        </form>
                      )}
                      {submission.status === "SOURCE_SETTLED" && (
                        <form action={markPartnerPayoutPaid} className="manual-partner-submission-form">
                          <input type="hidden" name="submissionId" value={submission.id} />
                          <label>Manual cashout reference<input name="paymentReference" maxLength={160} required /></label>
                          <button className="button button-small">Mark cashout paid</button>
                        </form>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : <div className="admin-empty"><h2>No partner URLs submitted yet.</h2></div>}
          </section>
        </>
      )}
    </main>
  );
}

const noticeMessages: Record<string, string> = {
  invalid: "Check the required fields and values.",
  "source-url": "Use an official HTTPS Content Rewards campaign URL, and include or auto-read its campaign ID.",
  "source-data": "Check the platform list and resource URLs.",
  budget: "A funded campaign needs a positive manually checked remaining amount.",
  "check-source": "Check the campaign in Content Rewards and confirm that source check before publishing.",
  "review-gates": "This campaign does not pass the publish gates: active/public/open source, funded balance, fresh manual check, PK creator eligibility, and complete source-direct or PACLIPS-URL terms.",
  duplicate: "That source campaign ID is already in PACLIPS. Update its existing entry.",
  missing: "The campaign could not be found.",
  "save-failed": "The campaign could not be saved. Check for a duplicate source ID or database issue.",
  saved: "Manual campaign changes saved.",
};
