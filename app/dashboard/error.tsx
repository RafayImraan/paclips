"use client";

export default function CreatorDashboardError({ retry }: { retry: () => void }) {
  return <main className="creator-dashboard section-shell"><section className="creator-load-error" role="alert"><span className="section-kicker">CREATOR WORKSPACE</span><h1>We couldn’t open your workspace.</h1><p>Please try again. Your campaign and submission records are unchanged.</p><button className="button button-small" type="button" onClick={retry}>Try again</button></section></main>;
}
