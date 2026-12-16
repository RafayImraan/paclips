export default function Loading() {
  return (
    <main className="ed-wrap ed-loading-shell" role="status" aria-busy="true" aria-label="Loading campaigns">
      <div className="ed-loading-bar" aria-hidden="true" />
      <div className="ed-skel ed-skel-label" aria-hidden="true" />
      <div className="ed-skel ed-skel-title" aria-hidden="true" />
      <div className="ed-campaign-grid" style={{ marginTop: 32 }}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div className="ed-skel-card" key={i} aria-hidden="true">
            <div className="ed-skel ed-skel-photo" />
            <div className="ed-skel ed-skel-line" />
            <div className="ed-skel ed-skel-line short" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading campaigns</span>
    </main>
  );
}
