"use client";

import { useActionState } from "react";
import { appealSubmission, type CreatorActionState } from "@/app/dashboard/actions";

const initial: CreatorActionState = { ok: false, message: "" };

export function SubmissionAppealForm({ submissionId }: { submissionId: string }) {
  const [state, action, pending] = useActionState(appealSubmission, initial);
  return <form action={action} className="creator-appeal-form"><input type="hidden" name="submissionId" value={submissionId} /><label>Ask for a second review<textarea name="reason" required minLength={10} maxLength={1000} rows={3} /></label>{state.message && <p role={state.ok ? "status" : "alert"}>{state.message}</p>}<button className="button button-small button-secondary" disabled={pending}>{pending ? "Sending…" : "Submit appeal"}</button></form>;
}
