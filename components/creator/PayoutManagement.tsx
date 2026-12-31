"use client";

import { useActionState, useState } from "react";
import { archivePayoutMethod, requestCreatorPayout, savePayoutMethod, setDefaultPayoutMethod, type PayoutActionState } from "@/app/dashboard/payout-actions";
import { formatPkr } from "@/lib/money";
import { siteConfig } from "@/content/site.config";

const empty: PayoutActionState = { ok: false, message: "" };

export function PayoutManagement({ methods, payouts, wallet, availableCents, minimumCents, maximumCents }: {
  methods: { id: string; label: string; provider: string; maskedDetails: string; isDefault: boolean }[];
  payouts: { id: string; amountCents: number; feeCents: number; netAmountCents: number; status: string; requestedAt: string; reference: string | null }[];
  wallet: { availableCents: number; reservedCents: number; paidCents: number };
  availableCents: number;
  minimumCents: number;
  maximumCents: number;
}) {
  const [methodState, saveMethod, savingMethod] = useActionState(savePayoutMethod, empty);
  const [requestState, request, requesting] = useActionState(requestCreatorPayout, empty);
  const [methodId, setMethodId] = useState("");
  const canRequest = methods.length > 0 && availableCents >= minimumCents;
  return <section className="creator-section" id="payouts">
    <div className="creator-section-heading"><div><span className="section-kicker">PAYOUTS</span><h2>Manage your payout details.</h2></div></div>
    <div className="creator-overview-grid">
      <section className="creator-panel">
        <span className="section-kicker">SAVED METHODS</span>
        {methods.length ? <div className="creator-submissions-list">{methods.map((method) => <article className="creator-submission-row" key={method.id}>
          <div className="creator-submission-main"><strong>{method.label}{method.isDefault ? " · Default" : ""}</strong><span>{method.provider} · {method.maskedDetails}</span></div>
          <div className="creator-submission-stats">
            {!method.isDefault && <form action={setDefaultPayoutMethod}><input type="hidden" name="methodId" value={method.id} /><button className="button button-secondary button-small">Make default</button></form>}
            <form action={archivePayoutMethod}><input type="hidden" name="methodId" value={method.id} /><button className="text-link">Remove</button></form>
          </div>
        </article>)}</div> : <p className="creator-empty-inline">No payout method saved yet.</p>}
        <details className="creator-method-details"><summary>{methods.length ? "Add another payout method" : "Add a payout method"}<span aria-hidden="true">+</span></summary><form action={saveMethod} className="creator-submit-form">
          <label>Method name<input name="label" required minLength={2} maxLength={40} placeholder="My bank account" /></label>
          <label>Provider<select name="provider" defaultValue="BANK"><option value="BANK">Bank transfer</option><option value="JAZZCASH">JazzCash</option><option value="EASYPAISA">Easypaisa</option><option value="PAYONEER">Payoneer</option><option value="OTHER">Other</option></select></label>
          <label>Account holder name<input name="accountName" required minLength={2} maxLength={100} autoComplete="name" /></label>
          <label>Bank name<input name="bankName" maxLength={160} autoComplete="organization" /></label>
          <label>Account / wallet number<input name="accountNumber" maxLength={160} autoComplete="off" /></label>
          <label>Routing / IBAN<input name="routingNumber" maxLength={160} autoComplete="off" /></label>
          <label>Mobile number<input name="phone" maxLength={160} autoComplete="tel" /></label>
          <label>Payoneer / account email<input name="email" type="email" maxLength={160} autoComplete="email" /></label>
          <label>Additional transfer instructions<input name="instructions" maxLength={160} /></label>
          <p className="creator-form-note">Sensitive payout details are encrypted before storage. PACLIPS handles transfers manually; requests stay pending until reviewed.</p>
          {methodState.message && <p role={methodState.ok ? "status" : "alert"} className={methodState.ok ? "creator-action-success" : "creator-action-error"}>{methodState.message}</p>}
          <button className="button button-small" disabled={savingMethod}>{savingMethod ? "Saving…" : "Save payout method"}</button>
        </form></details>
      </section>
      <section className="creator-panel">
        <span className="section-kicker">REQUEST A TRANSFER</span>
        <h3>{formatPkr(availableCents)} available</h3>
        <p>Available is credited net earnings after any campaign creator fee and reserved payout requests. Payout range: {formatPkr(minimumCents)}–{formatPkr(maximumCents)}. Approved requests enter the weekly {siteConfig.payoutProcessingCycle} transfer run; the payout provider may take additional time.</p>
        <div className="creator-wallet-phases"><span>Available <b>{formatPkr(wallet.availableCents)}</b></span><span>Reserved <b>{formatPkr(wallet.reservedCents)}</b></span><span>Paid <b>{formatPkr(wallet.paidCents)}</b></span></div>
        <form action={request} className="creator-submit-form">
          <label>Payout method<select name="methodId" required value={methodId} onChange={(event) => setMethodId(event.target.value)}><option value="" disabled>Choose a saved method</option>{methods.map((method) => <option key={method.id} value={method.id}>{method.label}{method.isDefault ? " · Default" : ""}</option>)}</select></label>
          <label>Net transfer amount (PKR)<input name="amount" type="number" min={(minimumCents / 100).toFixed(0)} max={(Math.min(availableCents, maximumCents) / 100).toFixed(0)} step="1" required /></label>
          {requestState.message && <p role={requestState.ok ? "status" : "alert"} className={requestState.ok ? "creator-action-success" : "creator-action-error"}>{requestState.message}</p>}
          <button className="button button-small" disabled={!canRequest || requesting}>{requesting ? "Submitting…" : "Request payout"}</button>
          {!methods.length && <p className="creator-form-note">Save a payout method before requesting a transfer.</p>}
          {methods.length > 0 && availableCents < minimumCents && <p className="creator-form-note">Your available approved balance has not reached the minimum payout yet.</p>}
        </form>
      </section>
    </div>
    <section className="creator-panel creator-payout-history"><span className="section-kicker">PAYOUT HISTORY</span><h3>Your requests.</h3>{payouts.length ? <div className="creator-submissions-list">{payouts.map((payout) => <article className="creator-submission-row" key={payout.id}><div className="creator-submission-main"><strong>{formatPkr(payout.netAmountCents || payout.amountCents - payout.feeCents)} net · {payout.status.toLowerCase()}</strong><span>{formatPkr(payout.amountCents)} gross · {formatPkr(payout.feeCents)} fee · Requested {new Date(payout.requestedAt).toLocaleDateString()}{payout.reference ? ` · Transfer reference ${payout.reference}` : ""}</span></div></article>)}</div> : <p className="creator-empty-inline">Your payout requests will appear here.</p>}</section>
  </section>;
}
