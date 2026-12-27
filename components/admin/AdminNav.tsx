"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const sections = [
  ["Overview", "/admin"],
  ["Approvals", "/admin/approvals"],
  ["Submissions", "/admin/submissions"],
  ["Social verification", "/admin/social"],
  ["Views & earnings", "/admin/views"],
  ["Payouts", "/admin/payouts"],
  ["Leads CRM", "/admin/leads"],
  ["Users", "/admin/users"],
  ["Campaigns", "/admin/campaigns"],
  ["Partner campaigns", "/admin/partner-campaigns"],
  ["Analytics", "/admin/analytics"],
  ["Agent API", "/admin/agents"],
  ["Audit log", "/admin/audit"],
  ["Settings", "/admin/settings"],
] as const;

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="admin-nav section-shell" aria-label="PACLIPS administration">
      {sections.map(([label, href]) => {
        const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
        return <Link key={href} href={href} aria-current={active ? "page" : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
