import { Skeleton } from "@/components/public/Skeleton";

export default function Loading() {
  return (
    <main className="campaign-detail-page shell" role="status" aria-busy="true" aria-label="Loading campaign">
      <div className="section-shell detail-breadcrumb"><Skeleton className="skeleton-line short" /></div>
      <section className="section-shell detail-hero">
        <div className="detail-hero-copy">
          <Skeleton className="skeleton-line short" />
          <Skeleton className="title-skeleton detail-skeleton" />
          <Skeleton className="skeleton-line" />
        </div>
        <Skeleton as="div" className="detail-image-skeleton skeleton-block" />
      </section>
      <div className="section-shell detail-layout">
        <div className="detail-content">
          <Skeleton as="div" className="skeleton-block detail-skeleton" />
          <Skeleton as="div" className="skeleton-block detail-skeleton" />
        </div>
        <Skeleton as="div" className="detail-join-column">
          <Skeleton as="div" className="skeleton-block detail-skeleton" />
        </Skeleton>
      </div>
      <span className="sr-only">Loading campaign</span>
    </main>
  );
}
