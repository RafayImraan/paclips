"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { submitClip, type CreatorActionState } from "@/app/dashboard/actions";

const initialState: CreatorActionState = { ok: false, message: "" };

type CampaignOption = { id: string; title: string; platforms: string[]; requirePostingOtp: boolean; requireVerifiedSocial: boolean; draftApprovalRequired: boolean };
type DraftOption = { id: string; campaignId: string; status: string; version: number; fileName: string };
type AccountOption = { id: string; platform: string; handle: string };

export function SubmissionForm({ campaigns, accounts = [], drafts = [] }: { campaigns: CampaignOption[]; accounts?: AccountOption[]; drafts?: DraftOption[] }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(submitClip, initialState);
  const [campaignId, setCampaignId] = useState("");
  const [draftId, setDraftId] = useState("");
  const [draftFileName, setDraftFileName] = useState("");
  const [uploadState, setUploadState] = useState("");
  const selected = campaigns.find((campaign) => campaign.id === campaignId);
  const eligibleAccounts = accounts.filter((account) => selected?.platforms.some((platform) => platform.toUpperCase() === account.platform.toUpperCase()));
  const requiresOtp = selected?.requirePostingOtp ?? false;
  const requiresDraft = selected?.draftApprovalRequired ?? false;
  const campaignDrafts = drafts.filter((draft) => draft.campaignId === campaignId);
  const approvedDrafts = campaignDrafts.filter((draft) => draft.status === "APPROVED");

  async function uploadDraft(formData: FormData) {
    setUploadState("Uploading your draft…");
    try {
      const response = await fetch("/api/drafts/upload", { method: "POST", body: formData });
      const result = await response.json() as { ok: boolean; message?: string };
      setUploadState(result.message ?? (result.ok ? "Draft uploaded for review." : "Draft upload failed."));
      if (result.ok) {
        setDraftFileName("");
        router.refresh();
      }
    } catch {
      setUploadState("Draft upload failed. Try again.");
    }
  }

  return <form action={action} className="creator-submit-form">
    <div className="creator-upload-step"><span>01</span><label>Choose your campaign<select name="campaignId" required value={campaignId} onChange={(event) => { setCampaignId(event.target.value); setDraftId(""); setDraftFileName(""); setUploadState(""); }}><option value="" disabled>Choose a joined campaign</option>{campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.title} · {campaign.platforms.join(", ")}</option>)}</select></label></div>
    {!!eligibleAccounts.length && <label>Verified account <small>Choose the account you will post from when verification is required.</small><select name="socialAccountId" defaultValue=""><option value="">Campaign default / choose if needed</option>{eligibleAccounts.map((account) => <option key={account.id} value={account.id}>{account.platform} · @{account.handle}</option>)}</select></label>}
    {selected?.requireVerifiedSocial && !eligibleAccounts.length && <p role="status" className="creator-form-note">Verify a {selected.platforms.join(" or ")} account in the Social Verification section before submitting. PACLIPS never asks for your social-media password.</p>}
    {requiresDraft && <fieldset className="creator-draft-field"><legend>Draft approval required</legend><span className="creator-draft-step">02 · PRE-APPROVAL VIDEO</span><p className="creator-upload-help">Upload the video for this campaign. The team must approve it before you can submit the live post.</p>{campaignDrafts.length ? <div className="creator-draft-list">{campaignDrafts.map((draft) => <label key={draft.id}><input type="radio" name="draftChoice" checked={draftId === draft.id} disabled={draft.status !== "APPROVED"} onChange={() => setDraftId(draft.id)} /> v{draft.version} · {draft.fileName} · {draft.status.toLowerCase()}</label>)}</div> : <p>No draft uploaded yet.</p>}<input type="hidden" name="draftId" value={draftId} /><div className="creator-draft-upload"><label className="creator-file-picker"><span className="creator-file-icon" aria-hidden="true">↑</span><span><strong>Choose a video draft</strong><small>{draftFileName || "MP4, WebM, MOV or MKV · up to 4 MB"}</small></span><input type="file" name="file" accept="video/mp4,video/webm,video/quicktime,video/x-matroska" onChange={(event) => setDraftFileName(event.currentTarget.files?.[0]?.name ?? "")} /></label><button className="button button-secondary button-small" type="button" disabled={!campaignId || !draftFileName || uploadState === "Uploading your draft…"} onClick={(event) => { const form = event.currentTarget.form; if (!form || !campaignId) return; const data = new FormData(form); data.set("campaignId", campaignId); void uploadDraft(data); }}>{uploadState === "Uploading your draft…" ? "Uploading…" : "Upload draft"}</button></div>
{approvedDrafts.length ? <p className="creator-form-note">Select an approved draft above. After you submit the public post link, PACLIPS records it as posted.</p> : <p className="creator-form-note">After upload, wait for approval. You can submit the live post link here once approved.</p>}{uploadState && <p role="status" className="creator-upload-status">{uploadState}</p>}</fieldset>}
    <div className="creator-upload-step"><span>{requiresDraft ? "03" : "02"}</span><label>Paste your live post link(s) <small>One URL per line · up to five posts on the same platform</small><textarea name="urls" required rows={3} maxLength={2500} placeholder={"https://www.tiktok.com/@you/video/…\nhttps://www.tiktok.com/@you/video/…"} /></label></div>
    {requiresOtp && <label>Posting OTP<input name="otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} minLength={6} required aria-label="Posting OTP" /></label>}
    <label className="creator-check-row"><input type="checkbox" name="requirementsAccepted" value="yes" required /> I confirm I read the campaign brief and follow every do/don’t rule.</label>
    <p className="creator-form-note">PACLIPS checks public links, connected profiles, post recency, and bot-risk signals before review. Duplicate links are blocked. Follow the <a href="/content-guidelines">PACLIPS creator rules</a>: use content you may publish, disclose sponsorships when required, and never buy or fake views.</p>
    {state.message && <p role={state.ok ? "status" : "alert"} className={state.ok ? "creator-action-success" : "creator-action-error"}>{state.message}</p>}
    <button className="button button-small" type="submit" disabled={pending || (selected?.requireVerifiedSocial && !eligibleAccounts.length) || (requiresDraft && !approvedDrafts.some((draft) => draft.id === draftId))}>{pending ? "Submitting…" : selected?.requireVerifiedSocial && !eligibleAccounts.length ? "Verify your account first" : requiresDraft && !approvedDrafts.some((draft) => draft.id === draftId) ? "Select an approved draft first" : "Submit clips"}</button>
  </form>;
}
