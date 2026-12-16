"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Unified Awwwards-grade Motion Orchestrator for PACLIPS.
 * - Wraps page children so its useEffect ONLY fires AFTER the entire child tree
 *   has finished React hydration (zero hydration mismatches possible).
 * - Uses immediateRender: false on ScrollTrigger tweens so GSAP never stamps
 *   inline styles before scrolling.
 * - Zero DOM attribute mutations (delegated pointer listener for cursor lens & magnet).
 */
export function MotionEngine({ children }: Readonly<{ children?: ReactNode }>) {
  const pathname = usePathname();
  const router = useRouter();
  const barRef = useRef<HTMLSpanElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const lensLabelRef = useRef<HTMLSpanElement>(null);

  // Power-user keyboard shortcut: press "/" outside inputs to jump straight to /ask
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (document.activeElement?.tagName ?? "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || (document.activeElement as HTMLElement)?.isContentEditable) {
        return;
      }
      e.preventDefault();
      if (pathname === "/ask") {
        document.getElementById("ask-paclips-input")?.focus();
      } else {
        router.push("/ask");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pathname, router]);

  // 1. Lenis <-> GSAP ScrollTrigger lockstep engine (mount once)
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gsap.registerPlugin(ScrollTrigger);

    const updateBar = () => {
      const bar = barRef.current;
      if (!bar) return;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, window.scrollY / max));
      bar.style.transform = `scaleX(${progress.toFixed(4)})`;
    };

    if (reduceMotion) {
      updateBar();
      window.addEventListener("scroll", updateBar, { passive: true });
      return () => window.removeEventListener("scroll", updateBar);
    }

    const lenis = new Lenis({
      duration: 1.0,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.35,
    });

    const onLenisScroll = () => {
      ScrollTrigger.update();
      updateBar();
    };
    lenis.on("scroll", onLenisScroll);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    (window as unknown as { __paclipsLenis?: Lenis }).__paclipsLenis = lenis;
    updateBar();

    return () => {
      gsap.ticker.remove(tick);
      lenis.off("scroll", onLenisScroll);
      lenis.destroy();
      delete (window as unknown as { __paclipsLenis?: Lenis }).__paclipsLenis;
    };
  }, []);

  // 2. Delegated Desktop Editorial Cursor Lens + Magnetic Pull
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const lens = lensRef.current;
    const label = lensLabelRef.current;
    if (reduceMotion || !finePointer) return;

    const moveX = lens ? gsap.quickTo(lens, "x", { duration: 0.34, ease: "power3.out" }) : null;
    const moveY = lens ? gsap.quickTo(lens, "y", { duration: 0.34, ease: "power3.out" }) : null;

    let activeZone: Element | null = null;
    let activeMagnet: HTMLElement | null = null;

    const resetMagnet = () => {
      if (!activeMagnet) return;
      activeMagnet.style.removeProperty("--mx");
      activeMagnet.style.removeProperty("--my");
      activeMagnet = null;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (moveX && moveY) {
        moveX(e.clientX);
        moveY(e.clientY);
      }

      const target = e.target as Element | null;

      if (lens && label) {
        const photo = target?.closest(".ed-card-photo");
        const cinema = target?.closest(".ed-cinema-frame");
        const nextZone = photo || cinema || null;
        if (nextZone !== activeZone) {
          activeZone = nextZone;
          if (photo) {
            label.textContent = "VIEW ↗";
            lens.classList.add("is-visible");
          } else if (cinema) {
            label.textContent = "REEL";
            lens.classList.add("is-visible");
          } else {
            lens.classList.remove("is-visible");
          }
        }
      }

      const magnet = target?.closest<HTMLElement>("[data-magnetic]") ?? null;
      if (magnet !== activeMagnet) {
        resetMagnet();
        activeMagnet = magnet;
      }
      if (activeMagnet) {
        const rect = activeMagnet.getBoundingClientRect();
        const dx = (e.clientX - rect.left - rect.width / 2) * 0.18;
        const dy = (e.clientY - rect.top - rect.height / 2) * 0.24;
        activeMagnet.style.setProperty("--mx", `${dx.toFixed(1)}px`);
        activeMagnet.style.setProperty("--my", `${dy.toFixed(1)}px`);
      }
    };

    const onLeaveDoc = () => {
      activeZone = null;
      lens?.classList.remove("is-visible");
      resetMagnet();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeaveDoc);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeaveDoc);
      lens?.classList.remove("is-visible");
      resetMagnet();
    };
  }, [pathname]);

  // 3. Per-route GSAP scroll choreography — immediateRender: false guarantees
  //    ZERO inline style mutations during initial hydration.
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const lenis = (window as unknown as { __paclipsLenis?: Lenis }).__paclipsLenis;
    if (!window.location.hash) {
      if (lenis) lenis.scrollTo(0, { immediate: true });
      else window.scrollTo(0, 0);
    }

    if (reduceMotion) return;

    const ctx = gsap.context(() => {
      const cardPhotos = document.querySelectorAll<HTMLElement>(".ed-card-photo img");
      cardPhotos.forEach((img) => {
        gsap.fromTo(
          img,
          { yPercent: -5, scale: 1.08 },
          {
            yPercent: 5,
            scale: 1.08,
            ease: "none",
            immediateRender: false,
            scrollTrigger: {
              trigger: img.parentElement,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      });

      const glideEls = document.querySelectorAll<HTMLElement>(
        ".ed-index-row, .ed-campaign-card, .ed-ledger-receipt, .ed-diptych-side, .ed-faq-item",
      );
      glideEls.forEach((el, idx) => {
        gsap.fromTo(
          el,
          { y: 20 },
          {
            y: 0,
            duration: 0.7,
            delay: (idx % 3) * 0.05,
            ease: "power3.out",
            immediateRender: false,
            clearProps: "transform",
            scrollTrigger: {
              trigger: el,
              start: "top 95%",
              once: true,
            },
          },
        );
      });

      const closingTitle = document.querySelector<HTMLElement>(".ed-closing-inner h2");
      if (closingTitle && window.matchMedia("(min-width: 721px)").matches) {
        gsap.fromTo(
          closingTitle,
          { x: -16 },
          {
            x: 10,
            ease: "none",
            immediateRender: false,
            scrollTrigger: {
              trigger: closingTitle,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.6,
            },
          },
        );
      }
    });

    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, [pathname]);

  return (
    <>
      <div className="kdb-progress" aria-hidden="true">
        <span ref={barRef} />
      </div>
      <div ref={lensRef} className="ed-cursor-lens" aria-hidden="true">
        <span ref={lensLabelRef}>VIEW ↗</span>
      </div>
      {children}
    </>
  );
}
