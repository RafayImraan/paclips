"use client";

export default function CampaignsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="section-shell route-error"><span className="section-kicker">CAMPAIGNS</span><h1>Something interrupted the search.</h1><p>We couldn’t load campaigns just now. Your filters are safe; try again in a moment.</p><button className="button" onClick={reset}>Try again <span aria-hidden="true">↗</span></button></main>;
}
