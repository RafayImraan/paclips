import { Skeleton } from "@/components/public/Skeleton";

export default function Loading() {
  return (
    <main className="creator-page shell" role="status" aria-busy="true" aria-label="Loading creator workspace">
      <Skeleton as="div" className="creator-loading-heading">
        <span />
        <b />
        <small />
      </Skeleton>
      <Skeleton as="div" className="creator-loading-stats">
        <span />
        <span />
        <span />
        <span />
      </Skeleton>
      <Skeleton as="div" className="creator-loading-panel" />
      <span className="sr-only">Loading creator workspace</span>
    </main>
  );
}
