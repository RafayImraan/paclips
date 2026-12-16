import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="ed-obsidian-band" style={{ minHeight: "70vh", display: "grid", alignItems: "center" }}>
      <div className="ed-wrap">
        <span className="ed-label" style={{ color: "var(--yellow)" }}>404 · NOT FOUND</span>
        <h1 style={{ marginTop: 12, color: "#fff", fontSize: "clamp(42px, 6vw, 80px)", fontWeight: 900, lineHeight: 0.94 }}>
          Wrong <span className="serif-italic" style={{ color: "var(--yellow)" }}>cut.</span>
        </h1>
        <p style={{ marginTop: 16, color: "rgba(255,255,255,0.75)", maxWidth: "46ch" }}>
          This link may be expired, private, or mistyped. Jump back to open briefs or return home.
        </p>
        <div className="ed-hero-ctas" style={{ marginTop: 28 }}>
          <Link className="ed-btn ed-btn-yellow" href="/">Go home <ArrowRight aria-hidden="true" /></Link>
          <Link className="ed-btn ed-btn-on-dark" href="/campaigns">Browse briefs</Link>
        </div>
      </div>
    </main>
  );
}
