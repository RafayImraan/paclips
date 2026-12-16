"use client";

import { useActionState, useState } from "react";
import { applyToCampaign, type CreatorActionState } from "@/app/dashboard/actions";

const empty: CreatorActionState = { ok: false, message: "" };

export function CampaignApplicationForm({ campaignId, questions, accounts }: {
  campaignId: string;
  questions: string[];
  accounts: { id: string; platform: string; handle: string }[];
}) {
  const [state, action, pending] = useActionState(applyToCampaign, empty);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  if (!accounts.length) return <p className="creator-form-note">Apply after connecting and verifying a social account on one of this campaign’s platforms.</p>;
  return <form action={action} className="creator-submit-form">
    <input type="hidden" name="campaignId" value={campaignId} />
    <input type="hidden" name="answers" value={JSON.stringify(answers)} />
    <label>Connected verified account<select name="socialAccountId" required defaultValue=""><option value="" disabled>Choose an account</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.platform} · @{account.handle}</option>)}</select></label>
    {questions.map((question) => <label key={question}>{question}<textarea required maxLength={1000} rows={3} value={answers[question] ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, [question]: event.target.value }))} /></label>)}
    {state.message && <p role={state.ok ? "status" : "alert"} className={state.ok ? "creator-action-success" : "creator-action-error"}>{state.message}</p>}
    <button className="button detail-join-button" disabled={pending}>{pending ? "Sending application…" : "Apply to this campaign"}</button>
  </form>;
}
