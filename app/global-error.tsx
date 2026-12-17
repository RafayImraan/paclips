"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f4f2ec", color: "#0b0e14", fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
          <section style={{ width: "min(100%, 540px)", padding: 40, border: "1px solid rgba(11,14,20,0.22)", borderRadius: 4, background: "#ffffff" }}>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "#6c7282" }}>
              PACLIPS · RECOVERY
            </span>
            <h1 style={{ margin: "14px 0 12px", fontSize: "clamp(32px, 6vw, 48px)", lineHeight: 0.98, letterSpacing: "-0.04em" }}>
              Something slipped off the timeline.
            </h1>
            <p style={{ margin: "0 0 24px", color: "#3d4352", lineHeight: 1.6 }}>
              We hit an unexpected snag loading this page. Try reloading or head back to the homepage.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <button
                type="button"
                onClick={() => reset()}
                style={{ minHeight: 44, padding: "0 20px", border: 0, borderRadius: 4, background: "#0b0e14", color: "#fff", fontWeight: 700, cursor: "pointer" }}
              >
                Try again
              </button>
              <Link
                href="/"
                style={{ minHeight: 44, padding: "0 20px", display: "inline-flex", alignItems: "center", border: "1px solid rgba(11,14,20,0.28)", borderRadius: 4, color: "#0b0e14", textDecoration: "none", fontWeight: 700 }}
              >
                Go home
              </Link>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
