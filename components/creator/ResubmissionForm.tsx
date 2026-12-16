"use client";

import { useActionState } from "react";
import { resubmitClip, type CreatorActionState } from "@/app/dashboard/actions";

const initialState: CreatorActionState = { ok: false, message: "" };

export function ResubmissionForm({ submissionId, campaignTitle, accounts = [], requirePostingOtp = false }: { submissionId: string; campaignTitle: string; accounts?: { id: string; platform: string; handle: string }[]; requirePostingOtp?: boolean }) {
  const [state, action, pending] = useActionState(resubmitClip, initialState);
  return <form action={action} className="creator-appeal-form">
    <input type="hidden" name="submissionId" value={submissionId} />
    <span className="section-kicker">RESUBMIT</span>
    <h4>Resubmit for {campaignTitle}</h4>
    <label>Resubmission note<textarea name="note" required minLength={1} maxLength={1000} rows={3} placeholder="Explain what you changed and why it meets the campaign rules." /></label>
    {!!accounts.length && <label>Connected verified account<select name="socialAccountId" defaultValue=""><option value="">Campaign default / choose if needed</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.platform} · @{account.handle}</option>)}</select></label>}
    <label>New public post URL<input name="url" type="url" required maxLength={500} placeholder="https://www.tiktok.com/@you/video/…" /></label>
    {requirePostingOtp && <label>Posting OTP<input name="otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} minLength={6} required aria-label={`Posting OTP for ${campaignTitle}`} /></label>}
    {state.message && <p role={state.ok ? "status" : "alert"} className={state.ok ? "creator-action-success" : "creator-action-error"}>{state.message}</p>}
    <button className="button button-small button-secondary" disabled={pending}>{pending ? "Sending…" : "Resubmit clip"}</button>
  </form>;
}
