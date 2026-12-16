"use client";

export default function BrandWorkspaceError({ retry }: { retry: () => void }) {
  return <main className="brand-dashboard section-shell"><section className="brand-workspace-empty" role="alert"><span className="section-kicker">BRAND WORKSPACE</span><h1>We couldn’t open your workspace.</h1><p>Please try again. Your campaign and funding records are unchanged.</p><button className="button button-small" type="button" onClick={retry}>Try again</button></section></main>;
}
