export default function Loading() {
  return (
    <main className="ed-wrap ed-loading-shell" role="status" aria-busy="true" aria-label="Loading page">
      <div className="ed-loading-bar" aria-hidden="true" />
      <div className="ed-skel ed-skel-label" aria-hidden="true" />
      <div className="ed-skel ed-skel-title" aria-hidden="true" />
      <div className="ed-skel ed-skel-stage" aria-hidden="true" />
      <span className="sr-only">Loading</span>
    </main>
  );
}
