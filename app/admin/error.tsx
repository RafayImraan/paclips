"use client";

export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="admin-page section-shell"><section className="admin-empty" role="alert"><span className="section-kicker">PACLIPS OPERATIONS</span><h1>Workspace unavailable.</h1><p>Admin data could not be loaded. Try again in a moment.</p><button className="button" onClick={reset}>Retry</button></section></main>;
}
