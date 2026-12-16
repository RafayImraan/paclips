import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../workspace.css";
import "../workspace-studio.css";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
