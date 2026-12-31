import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { breadcrumbJsonLd, safeJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "PACLIPS Studio — Coming Soon",
  description: "PACLIPS Studio is in development. Join creator campaigns and submit clips while we build the editing workspace.",
  alternates: { canonical: "/studio" },
};

export default function StudioPage() {
  const jsonLd = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "For Creators", path: "/for-creators" },
    { name: "PACLIPS Studio", path: "/studio" },
  ]);

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <section className="ed-page-header">
        <div className="ed-wrap ed-page-header-grid">
          <div>
            <span className="ed-label">PACLIPS STUDIO · COMING SOON</span>
            <h1>PACLIPS Studio<br /><span className="serif-italic" style={{ color: "var(--cobalt)" }}>is on its way.</span></h1>
            <p>We are building a focused editing workspace for creators. Studio is not available for download or subscription yet. Campaigns and clip submissions are available through PACLIPS.</p>
            <div className="ed-hero-ctas" style={{ marginTop: 24 }}>
              <Link href="/campaigns" className="ed-btn ed-btn-ink" data-magnetic>Browse campaigns <ArrowRight aria-hidden="true" /></Link>
              <Link href="/for-creators" className="ed-btn ed-btn-outline" data-magnetic>Creator guide</Link>
            </div>
          </div>
          <div className="ed-aside-rule ed-aside-stack">
            <div><span className="ed-label">STATUS</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>In development</div></div>
            <div><span className="ed-label">DOWNLOAD</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>Not available yet</div></div>
            <div><span className="ed-label">SUBSCRIPTION</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>No plan or checkout active</div></div>
          </div>
        </div>
      </section>
      <section className="ed-section">
        <div className="ed-wrap ed-aside-rule ed-aside-stack">
          <div><span className="ed-label">UNTIL THEN</span><p style={{ marginTop: 8, maxWidth: "62ch" }}>Join a campaign, publish from your own social account, and submit the public post URL on its PACLIPS page. Review updates appear in your creator dashboard.</p></div>
        </div>
      </section>
      <section className="ed-closing-band">
        <div className="ed-wrap ed-closing-inner">
          <div><span className="ed-label" style={{ color: "var(--yellow)" }}>START WITH A BRIEF</span><h2>Explore campaigns.<br /><span className="serif-italic" style={{ color: "var(--yellow)" }}>Studio is on its way.</span></h2></div>
          <div className="ed-closing-actions">
            <Link href="/campaigns" className="ed-btn ed-btn-yellow" data-magnetic>Explore campaigns <ArrowRight aria-hidden="true" /></Link>
            <Link href="/signup?role=CREATOR&next=%2Fdashboard" className="ed-btn ed-btn-on-dark" data-magnetic>Create account</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
