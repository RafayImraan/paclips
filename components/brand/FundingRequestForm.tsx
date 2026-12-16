"use client";

import { useActionState } from "react";
import { requestFunding, type BrandActionState } from "@/app/brand/actions";

const initialState: BrandActionState = { ok: false, message: "" };

export function FundingRequestForm({ brands, campaigns }: { brands: { id: string; name: string }[]; campaigns: { id: string; brandId: string; brandName: string; title: string }[] }) {
  const [state, action, pending] = useActionState(requestFunding, initialState);
  return <form action={action} className="brand-funding-form">
    <label>Brand<select name="brandId" required defaultValue={brands[0]?.id ?? ""}>{brands.map((brand) => <option value={brand.id} key={brand.id}>{brand.name}</option>)}</select></label>
    <label>Campaign <small>Optional · attach this funding request to a campaign</small><select name="campaignId" defaultValue=""><option value="">General brand funding</option>{campaigns.map((campaign) => <option value={campaign.id} key={campaign.id}>{campaign.brandName} · {campaign.title}</option>)}</select></label>
    <label>Amount (PKR)<input name="amount" type="number" inputMode="decimal" min="1" max="1000000" step="0.01" placeholder="20000.00" required /></label>
    <label>Transfer reference <small>Optional · don’t enter bank account details</small><input name="reference" maxLength={120} placeholder="Your bank transfer reference" /></label>
    {state.message && <p className={state.ok ? "brand-action-success" : "brand-action-error"} role={state.ok ? "status" : "alert"}>{state.message}</p>}
    <button className="button" type="submit" disabled={pending}>{pending ? "Sending request…" : "Request transfer instructions"}</button>
  </form>;
}
