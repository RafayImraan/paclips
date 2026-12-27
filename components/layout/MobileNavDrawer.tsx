"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { BrandInquiryTrigger } from "@/components/leads/BrandInquiryDialog";

type MobileNavDrawerProps = {
  isSignedIn: boolean;
  workspaceHref: string;
  workspaceLabel: string;
  signOutAction: () => Promise<void>;
};

const NAV_ITEMS = [
  { num: "01", href: "/campaigns", label: "Active briefs" },
  { num: "02", href: "/for-creators", label: "For creators" },
  { num: "03", href: "/studio", label: "PACLIPS Studio" },
  { num: "04", href: "/for-brands", label: "For brands" },
  { num: "05", href: "/ask", label: "Ask PACLIPS" },
  { num: "06", href: "/faq", label: "FAQ" },
  { num: "07", href: "/contact", label: "Contact" },
] as const;

export function MobileNavDrawer({
  isSignedIn,
  workspaceHref,
  workspaceLabel,
  signOutAction,
}: MobileNavDrawerProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Auto-close cleanly whenever route changes
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setOpen(false));
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="ed-mobile-trigger">
      <button
        type="button"
        className="ed-menu-btn"
        aria-expanded={open}
        aria-controls="paclips-mobile-sheet"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
        <span>{open ? "Close" : "Menu"}</span>
      </button>

      {open && (
        <>
          <div className="ed-sheet-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <nav
            id="paclips-mobile-sheet"
            className="ed-mobile-sheet"
            aria-label="Mobile navigation"
          >
            <div className="ed-mobile-links">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`ed-mobile-link${active ? " is-active" : ""}`}
                    onClick={() => setOpen(false)}
                  >
                    <span className="ed-mobile-num">{item.num}</span>
                    <span>{item.label}</span>
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                );
              })}
            </div>

            <div className="ed-mobile-actions">
              {isSignedIn ? (
                <>
                  <Link href={workspaceHref} className="ed-btn ed-btn-ink" onClick={() => setOpen(false)}>
                    {workspaceLabel}
                  </Link>
                  <form action={signOutAction}>
                    <button type="submit" className="ed-btn ed-btn-outline" style={{ width: "100%" }}>
                      Sign out
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <Link
                    href="/signup?role=CREATOR&next=%2Fcampaigns"
                    className="ed-btn ed-btn-ink"
                    onClick={() => setOpen(false)}
                  >
                    Start earning <ArrowUpRight aria-hidden="true" />
                  </Link>
                  <Link href="/login" className="ed-btn ed-btn-outline" onClick={() => setOpen(false)}>
                    Sign in
                  </Link>
                </>
              )}
              <BrandInquiryTrigger
                className="ed-btn ed-btn-cobalt"
                onClick={() => setOpen(false)}
              >
                Promote your brand <ArrowUpRight aria-hidden="true" />
              </BrandInquiryTrigger>
            </div>
          </nav>
        </>
      )}
    </div>
  );
}
