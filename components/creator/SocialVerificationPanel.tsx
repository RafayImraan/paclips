"use client";

import { useActionState } from "react";
import { requestSocialVerification, type SocialActionState } from "@/app/dashboard/social-actions";

const initial: SocialActionState = { ok: false, message: "" };

export function SocialVerificationPanel({ accounts, requests }: {
  accounts: { platform: string; handle: string; verified: boolean }[];
  requests: { id: string; platform: string; handle: string; verificationCode: string; status: string }[];
}) {
  const [state, action, pending] = useActionState(requestSocialVerification, initial);
  return <section className="creator-panel creator-social-panel" id="social-accounts">
    <div className="creator-social-intro"><span className="section-kicker">SOCIAL ACCOUNTS</span><h3>Connect your creator profile.</h3><p>Add the verification code to your public profile bio. Our team reviews the profile before it can be used for campaign submissions.</p></div>
    <div className="creator-social-content">
      {accounts.length > 0 && <div className="creator-submissions-list">{accounts.map((account) => <article className="creator-submission-row" key={`${account.platform}-${account.handle}`}><div className="creator-submission-main"><strong>{account.platform} · @{account.handle}</strong><span>{account.verified ? "Verified" : "Not verified"}</span></div></article>)}</div>}
      {requests.length > 0 && <div className="creator-submissions-list">{requests.map((request) => <article className="creator-submission-row" key={request.id}><div className="creator-submission-main"><strong>{request.platform} · @{request.handle} · {request.status.toLowerCase()}</strong>{request.status === "PENDING" && <span>Bio code: <code>{request.verificationCode}</code></span>}</div></article>)}</div>}
      <form action={action} className="creator-submit-form"><label>Platform<select name="platform" defaultValue="TIKTOK"><option value="TIKTOK">TikTok</option><option value="INSTAGRAM">Instagram</option><option value="YOUTUBE">YouTube</option></select></label><label>Username / handle<input name="handle" required minLength={2} maxLength={51} placeholder="@yourname" /></label>{state.message && <p role={state.ok ? "status" : "alert"} className={state.ok ? "creator-action-success" : "creator-action-error"}>{state.message}</p>}<button className="button button-small" disabled={pending}>{pending ? "Requesting…" : "Request verification"}</button></form>
    </div>
  </section>;
}
