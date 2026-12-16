"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Lightweight, zero-LCP-blocking route entrance.
 * Never animates on initial hard load, never uses GPU-heavy blur filters.
 */
export function PageTransition({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduceMotion && !window.location.hash && content.current?.animate) {
      content.current.animate(
        [
          { opacity: 0, transform: "translateY(12px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 280, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
    }

    const focusHeading = () => {
      const heading = document.querySelector<HTMLElement>("#main-content main h1, #main-content h1");
      if (!heading) return false;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      return true;
    };

    const frame = window.requestAnimationFrame(() => {
      focusHeading();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  return (
    <div id="main-content" tabIndex={-1} ref={content} className="kdb-route-shell">
      {children}
    </div>
  );
}
