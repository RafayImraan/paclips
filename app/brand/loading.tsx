import { Skeleton } from "@/components/public/Skeleton";

export default function Loading() {
  return (
    <main className="brand-page shell" role="status" aria-busy="true" aria-label="Loading brand workspace">
      <Skeleton as="div" className="brand-loading-hero">
        <span />
        <b />
        <small />
      </Skeleton>
      <Skeleton as="div" className="brand-loading-metrics">
        <span />
        <span />
        <span />
        <span />
      </Skeleton>
      <Skeleton as="div" className="brand-loading-panel" />
      <span className="sr-only">Loading brand workspace</span>
    </main>
  );
}
