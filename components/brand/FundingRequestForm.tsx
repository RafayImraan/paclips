"use client";

import { useActionState, useState } from "react";
import { requestFunding, type BrandActionState } from "@/app/brand/actions";

const initialState: BrandActionState = { ok: false, message: "" };

export function FundingRequestForm({ brands, campaigns }: { brands: { id: string; name: string }[]; campaigns: { id: string; brandId: string; brandName: string; title: string }[] }) {
  const [state, action, pending] = useActionState(requestFunding, initialState);
  const [campaignId, setCampaignId] = useState("");
  const [amount, setAmount] = useState("");
  const requestedCents = Math.round(Number(amount) * 100);
  const feeCents = campaignId ? Math.round(requestedCents * 0.1) : 0;
  const netPoolCreditCents = Math.max(0, requestedCents - feeCents);
  const formatAmount = (cents: number) => `PKR ${(cents / 100).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return <form action={action} className="brand-funding-form">
    <label>Brand<select name="brandId" required defaultValue={brands[0]?.id ?? ""}>{brands.map((brand) => <option value={brand.id} key={brand.id}>{brand.name}</option>)}</select></label>
    <label>Campaign <small>Optional · attach this funding request to a campaign</small><select name="campaignId" value={campaignId} onChange={(event) => setCampaignId(event.target.value)}><option value="">General brand funding</option>{campaigns.map((campaign) => <option value={campaign.id} key={campaign.id}>{campaign.brandName} · {campaign.title}</option>)}</select></label>
    <label>Amount (PKR)<input name="amount" type="number" inputMode="decimal" min="1" max="1000000" step="0.01" placeholder="20000.00" value={amount} onChange={(event) => setAmount(event.target.value)} required /></label>
    {campaignId ? <p className="brand-review-note" aria-live="polite">10% platform fee: {formatAmount(feeCents)} · estimated credit to this prize pool: {formatAmount(netPoolCreditCents)}. Funding is confirmed only after the transfer is verified.</p> : <p className="brand-review-note">General funding is not assigned to a campaign automatically. No platform fee is deducted until funds are allocated to a campaign.</p>}
    <label>Transfer reference <small>Optional · don’t enter bank account details</small><input name="reference" maxLength={120} placeholder="Your bank transfer reference" /></label>
    {state.message && <p className={state.ok ? "brand-action-success" : "brand-action-error"} role={state.ok ? "status" : "alert"}>{state.message}</p>}
    <button className="button" type="submit" disabled={pending}>{pending ? "Sending request…" : "Request transfer instructions"}</button>
  </form>;
}
