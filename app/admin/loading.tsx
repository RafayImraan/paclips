import { Skeleton } from "@/components/public/Skeleton";

export default function Loading() {
  return (
    <main className="admin-page shell" role="status" aria-busy="true" aria-label="Loading admin workspace">
      <div className="admin-heading"><Skeleton className="skeleton-line" /></div>
      <Skeleton as="div" className="filter-grid filter-skeleton" />
      <Skeleton as="div" className="admin-stats-grid">
        <Skeleton as="div" className="admin-stat-card skeleton-block" />
        <Skeleton as="div" className="admin-stat-card skeleton-block" />
        <Skeleton as="div" className="admin-stat-card skeleton-block" />
      </Skeleton>
      <Skeleton as="div" className="brand-loading-panel" />
      <span className="sr-only">Loading admin workspace</span>
    </main>
  );
}
