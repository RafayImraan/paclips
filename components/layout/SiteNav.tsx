"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/campaigns", label: "Campaigns" },
  { href: "/for-creators", label: "For creators" },
  { href: "/studio", label: "Studio" },
  { href: "/for-brands", label: "For brands" },
  { href: "/faq", label: "FAQ" },
] as const;

export function SiteNav() {
  const pathname = usePathname();
  const askActive = pathname === "/ask";

  return (
    <nav className="ed-nav" aria-label="Main navigation">
      {links.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`ed-nav-link${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            {item.label}
          </Link>
        );
      })}
      <Link
        href="/ask"
        className={`ed-nav-ask${askActive ? " is-active" : ""}`}
        aria-current={askActive ? "page" : undefined}
      >
        <i aria-hidden="true" />
        <span>Ask PACLIPS</span>
      </Link>
    </nav>
  );
}
