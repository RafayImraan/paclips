"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { BrandInquiryTrigger } from "@/components/leads/BrandInquiryDialog";

type StickyCtaProps = {
  href: string;
  title: string;
  label: string;
  detail?: string;
  targetId?: string;
  hideId?: string;
  showBrandInquiry?: boolean;
};

export function StickyCta({ href, title, label, detail, targetId, hideId, showBrandInquiry }: StickyCtaProps) {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const target = targetId ? document.getElementById(targetId) : null;
    const hide = hideId ? document.getElementById(hideId) : null;

    let raf = 0;
    const update = () => {
      raf = 0;
      const pastTarget = target ? target.getBoundingClientRect().bottom < 120 : window.scrollY > 560;
      const beforeHide = hide ? hide.getBoundingClientRect().top > window.innerHeight - 80 : true;
      setVisible(pastTarget && beforeHide);
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [targetId, hideId]);

  if (!visible || dismissed) return null;

  return (
    <aside className="kdb-sticky-cta" aria-label="Quick action">
      <div className="kdb-sticky-copy">
        <strong>{title}</strong>
        {detail ? <span className="kdb-sticky-detail">{detail}</span> : null}
      </div>
      <div className="kdb-sticky-actions">
        <Link href={href} className="ed-btn ed-btn-yellow ed-btn-sm">
          {label}
          <ArrowRight aria-hidden="true" />
        </Link>
        {showBrandInquiry ? (
          <BrandInquiryTrigger className="ed-btn ed-btn-on-dark ed-btn-sm kdb-sticky-secondary">
            Promote brand
          </BrandInquiryTrigger>
        ) : null}
        <button
          type="button"
          className="kdb-sticky-close"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss quick action bar"
        >
          <X size={15} />
        </button>
      </div>
    </aside>
  );
}
