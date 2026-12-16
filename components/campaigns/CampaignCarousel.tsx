"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export function CampaignCarousel({
  children,
  itemCount,
  label,
  itemLabel = "campaign",
}: {
  children: ReactNode;
  itemCount: number;
  label: string;
  itemLabel?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [atEnd, setAtEnd] = useState(itemCount <= 1);

  const updatePosition = useCallback(() => {
    const track = trackRef.current;
    const first = track?.firstElementChild as HTMLElement | null;
    if (!track || !first) return;
    const styles = window.getComputedStyle(track);
    const gap = Number.parseFloat(styles.columnGap || styles.gap) || 0;
    const step = first.getBoundingClientRect().width + gap;
    setActiveIndex(Math.min(itemCount - 1, Math.max(0, Math.round(track.scrollLeft / step))));
    setAtEnd(track.scrollLeft + track.clientWidth >= track.scrollWidth - 2);
  }, [itemCount]);

  useEffect(() => {
    updatePosition();
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updatePosition);
    observer.observe(track);
    return () => observer.disconnect();
  }, [updatePosition]);

  function move(direction: -1 | 1) {
    const track = trackRef.current;
    const first = track?.firstElementChild as HTMLElement | null;
    if (!track || !first) return;
    const styles = window.getComputedStyle(track);
    const gap = Number.parseFloat(styles.columnGap || styles.gap) || 0;
    track.scrollBy({ left: direction * (first.getBoundingClientRect().width + gap), behavior: "smooth" });
  }

  function goTo(index: number) {
    const slide = trackRef.current?.children[index] as HTMLElement | undefined;
    slide?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  }

  if (!itemCount) return null;

  return (
    <div className="campaign-carousel" role="region" aria-roledescription="carousel" aria-label={label} data-item-label={itemLabel}>
      <div className="campaign-carousel-toolbar">
        <p aria-live="polite"><strong>{String(activeIndex + 1).padStart(2, "0")}</strong><span> / {String(itemCount).padStart(2, "0")}</span></p>
        <div className="campaign-carousel-controls">
          <button type="button" onClick={() => move(-1)} disabled={activeIndex === 0} aria-label={`Previous ${itemLabel}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7" /></svg>
          </button>
          <button type="button" onClick={() => move(1)} disabled={atEnd} aria-label={`Next ${itemLabel}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5 7 7-7 7" /></svg>
          </button>
        </div>
      </div>
      <div className="campaign-carousel-track" ref={trackRef} onScroll={updatePosition}>
        {children}
      </div>
      {itemCount > 1 && <div className="campaign-carousel-dots" aria-label={`Choose a ${itemLabel}`}>
        {Array.from({ length: itemCount }, (_, index) => <button type="button" key={index} className={index === activeIndex ? "is-active" : ""} onClick={() => goTo(index)} aria-label={`Go to ${itemLabel} ${index + 1}`} aria-current={index === activeIndex ? "true" : undefined} />)}
      </div>}
    </div>
  );
}
