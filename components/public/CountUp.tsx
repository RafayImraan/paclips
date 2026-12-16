"use client";

import { useEffect, useRef } from "react";

type CountUpProps = {
  to: number;
  duration?: number;
  format?: "compact" | "integer";
  className?: string;
  ariaLabel?: string;
};

function formatValue(value: number, format?: CountUpProps["format"]) {
  if (format === "compact") return `${value}K`;
  if (format === "integer") return value.toLocaleString("en-US");
  return String(value);
}

export function CountUp({ to, duration = 1400, format, className, ariaLabel }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.textContent = formatValue(to, format);
      return;
    }
    let frame = 0;
    let started = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting) || started) return;
        started = true;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          const value = Math.round(to * eased);
          node.textContent = formatValue(value, format);
          if (progress < 1) frame = window.requestAnimationFrame(tick);
        };
        frame = window.requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [to, duration, format]);

  return (
    <span ref={ref} className={className} role={ariaLabel ? "img" : undefined} aria-label={ariaLabel ?? undefined} aria-live="off">
      {formatValue(0, format)}
    </span>
  );
}
