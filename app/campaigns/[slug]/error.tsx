"use client";

export default function CampaignDetailError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="section-shell route-error"><span className="section-kicker">CAMPAIGN DETAILS</span><h1>We couldn’t open this brief.</h1><p>Try loading the campaign again. If the issue continues, return to campaign discovery.</p><button className="button" onClick={reset}>Try again <span aria-hidden="true">↗</span></button></main>;
}
