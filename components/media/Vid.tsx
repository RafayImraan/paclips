"use client";

import { useEffect, useRef } from "react";
import { videoSlots, type VideoSlot } from "@/content/images";

type VidProps = { slot: VideoSlot; className?: string };

export function Vid({ slot, className }: VidProps) {
  const video = videoSlots[slot];
  const frame = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = player.current;
    if (!element) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || connection?.saveData) {
      element.preload = "none";
      element.pause();
      return;
    }
    element.preload = "metadata";
    void element.play().catch(() => undefined);
  }, []);
  return (
    <div ref={frame} className={`media-frame ${className ?? ""}`} style={{ aspectRatio: video.ratio }}>
      <video ref={player} src={video.src} poster={video.poster} aria-label={video.label} muted loop playsInline preload="none" onError={() => frame.current?.classList.add("media-missing")} />
      <span className="media-placeholder" aria-hidden="true">{video.label}</span>
    </div>
  );
}
