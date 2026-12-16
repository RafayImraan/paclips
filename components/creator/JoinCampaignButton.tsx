"use client";

import { useActionState } from "react";
import Link from "next/link";
import { joinCampaign, type CreatorActionState } from "@/app/dashboard/actions";

const initialState: CreatorActionState = { ok: false, message: "" };

export function JoinCampaignButton({ campaignId, inviteToken = "", compact = false, joined = false }: { campaignId: string; inviteToken?: string; compact?: boolean; joined?: boolean }) {
  const [state, action, pending] = useActionState(joinCampaign, initialState);
  return <div className="creator-join-form">
    {joined ? <Link href="/dashboard#my-campaigns" className={`button detail-join-button${compact ? " button-small" : ""}`}>Open your workspace <span aria-hidden="true">→</span></Link> : <form action={action}>
      <input type="hidden" name="campaignId" value={campaignId} />
      {inviteToken && <input type="hidden" name="inviteToken" value={inviteToken} />}
      <button type="submit" className={`button detail-join-button${compact ? " button-small" : ""}`} disabled={pending}>{pending ? "Joining…" : "Join this campaign"}</button>
    </form>}
    {state.message && <p role={state.ok ? "status" : "alert"} className={state.ok ? "creator-action-success" : "creator-action-error"}>{state.message}</p>}
  </div>;
}
