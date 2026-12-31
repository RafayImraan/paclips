"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { JoinCampaignButton } from "@/components/creator/JoinCampaignButton";

export type CreatorCampaignSlide = {
  id: string;
  slug: string;
  href?: string;
  title: string;
  brand: string;
  category: string;
  type: "CLIPPING" | "UGC";
  platforms: string[];
  reward: string;
  rewardUnit: string;
  spent: string;
  budget: string;
  progress: number;
  creatorCount: number;
  joinable: boolean;
};

const EDITORIAL_COVERS = [
  "/images/campaigns/karachi-roast.jpg",
  "/images/campaigns/pulse-audio.jpg",
  "/images/campaigns/campus-drivers.jpg",
  "/images/campaigns/noor-botanicals.jpg",
  "/images/campaigns/velocity-run.jpg",
  "/images/campaigns/finpay-wallet.jpg",
] as const;

function coverForSlug(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  return EDITORIAL_COVERS[hash % EDITORIAL_COVERS.length];
}

export function CreatorCampaignCarousel({
  items,
  label,
}: {
  items: CreatorCampaignSlide[];
  label: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [atEnd, setAtEnd] = useState(false);

  const updatePosition = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const first = track.firstElementChild as HTMLElement | null;
    if (!first) return;
    const styles = window.getComputedStyle(track);
    const gap = Number.parseFloat(styles.columnGap || styles.gap) || 0;
    const step = first.getBoundingClientRect().width + gap;
    if (step > 0) {
      setActiveIndex(Math.min(items.length - 1, Math.max(0, Math.round(track.scrollLeft / step))));
    }
    setAtEnd(track.scrollLeft + track.clientWidth >= track.scrollWidth - 4);
  }, [items.length]);

  function move(direction: -1 | 1) {
    const track = trackRef.current;
    const first = track?.firstElementChild as HTMLElement | null;
    if (!track || !first) return;
    const styles = window.getComputedStyle(track);
    const gap = Number.parseFloat(styles.columnGap || styles.gap) || 0;
    track.scrollBy({ left: direction * (first.getBoundingClientRect().width + gap), behavior: "smooth" });
  }

  function goTo(index: number) {
    const track = trackRef.current;
    const slide = track?.children[index] as HTMLElement | undefined;
    slide?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  }

  useEffect(() => {
    updatePosition();
    window.addEventListener("resize", updatePosition);
    return () => window.removeEventListener("resize", updatePosition);
  }, [updatePosition]);

  if (!items.length) return null;

  return (
    <section className="creator-carousel" aria-label={label}>
      <div className="creator-carousel-toolbar">
        <p aria-live="polite" className="mono">
          <strong>{String(activeIndex + 1).padStart(2, "0")}</strong>
          <span> / {String(items.length).padStart(2, "0")}</span>
        </p>
        <div className="creator-carousel-controls">
          <button type="button" onClick={() => move(-1)} disabled={activeIndex === 0} aria-label="Previous campaign">
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => move(1)} disabled={atEnd} aria-label="Next campaign">
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="creator-carousel-track" ref={trackRef} onScroll={updatePosition}>
        {items.map((item, index) => (
          <article className="creator-carousel-slide" data-active={index === activeIndex} key={item.id}>
            <Link href={item.href ?? `/campaigns/${item.slug}`} className="creator-carousel-cover" aria-label={`Open ${item.title}`}>
              <Image src={coverForSlug(item.slug)} alt={`${item.title} cover`} width={900} height={675} sizes="(max-width: 720px) 85vw, 40vw" unoptimized loading="lazy" />
              <span className={item.type === "CLIPPING" ? "is-clipping" : ""}>
                {item.type === "CLIPPING" ? "CLIPPING" : "UGC"}
              </span>
            </Link>

            <div className="creator-carousel-copy">
              <div className="creator-carousel-meta">
                <span>{item.brand}</span>
                <span>{item.category}</span>
              </div>

              <h3>
                <Link href={item.href ?? `/campaigns/${item.slug}`}>{item.title}</Link>
              </h3>

              <div className="creator-carousel-reward">
                <strong className="mono">{item.reward}</strong>
                <span>{item.rewardUnit}</span>
              </div>

              <div
                className="creator-carousel-progress"
                aria-label={`${item.progress}% of ${item.budget} campaign budget used`}
              >
                <span style={{ width: `${Math.max(4, item.progress)}%` }} />
              </div>

              <div className="creator-carousel-stats mono">
                <span>
                  <b>{item.spent}</b> / {item.budget}
                </span>
                <span>
                  <b>{item.creatorCount.toLocaleString()}</b> creators
                </span>
              </div>

              <div className="creator-carousel-platforms" aria-label="Supported platforms">
                {item.platforms.map((platform) => (
                  <span key={platform}>{platform}</span>
                ))}
              </div>

              <div className="creator-carousel-footer">
                {item.joinable ? (
                  <JoinCampaignButton campaignId={item.id} compact />
                ) : (
                  <Link className="creator-carousel-link" href={item.href ?? `/campaigns/${item.slug}`}>
                    Open brief <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {items.length > 1 && (
        <div className="creator-carousel-dots" aria-label="Choose a campaign">
          {items.map((item, index) => (
            <button
              type="button"
              key={item.id}
              className={index === activeIndex ? "is-active" : ""}
              onClick={() => goTo(index)}
              aria-label={`Go to campaign ${index + 1}`}
              aria-current={index === activeIndex ? "true" : undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}
