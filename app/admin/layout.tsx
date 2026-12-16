import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/AdminNav";
import { requireRole } from "@/lib/authz";
import "../workspace.css";
import "../workspace-studio.css";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireRole("ADMIN");
  return <div className="admin-shell"><AdminNav />{children}</div>;
}
