import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { breadcrumbJsonLd, safeJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "PACLIPS Studio — Local Clip Editing for Creators",
  description: "Create campaign clips locally with PACLIPS Studio, publish them on your own social account, and submit the public post URL to PACLIPS.",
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
            <span className="ed-label">PACLIPS STUDIO · LOCAL EDITOR</span>
            <h1>
              Edit on your machine.
              <br />
              <span className="serif-italic" style={{ color: "var(--cobalt)" }}>Post on your account.</span>
            </h1>
            <p>
              PACLIPS Studio is a separate local editing app. Make clips on your computer, publish natively on your social account, and submit the public post URL to PACLIPS.
            </p>
            <div className="ed-hero-ctas" style={{ marginTop: 24 }}>
              <Link href="/campaigns" className="ed-btn ed-btn-ink" data-magnetic>Browse funded briefs <ArrowRight aria-hidden="true" /></Link>
              <Link href="/for-creators" className="ed-btn ed-btn-outline" data-magnetic>Creator guide</Link>
            </div>
          </div>
          <div className="ed-aside-rule ed-aside-stack">
            <div><span className="ed-label">EDITING</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>Local Windows release in validation</div></div>
            <div><span className="ed-label">PUBLISHING</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>You post from your own account</div></div>
            <div><span className="ed-label">SUBMISSION</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>Public URL · human review</div></div>
            <div><span className="ed-label">FINANCIAL ELIGIBILITY</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>Separate view and funding checks</div></div>
          </div>
        </div>
      </section>

      <section className="ed-section">
        <div className="ed-wrap ed-manifesto-grid">
          <div>
            <span className="ed-label">WORKFLOW</span>
            <h2 className="ed-manifesto-title">A local tool.<br />A clear review path.</h2>
          </div>
          <div className="ed-index-list">
            <div className="ed-index-row">
              <span className="ed-index-num">01</span>
              <div><h3>Join a campaign</h3><p>Read the funded brief, platform rules, creator rate, review owner, and deadlines before you start.</p></div>
            </div>
            <div className="ed-index-row">
              <span className="ed-index-num">02</span>
              <div><h3>Edit locally in Studio</h3><p>Your clip is processed on your computer. Studio does not post to social media or need your social password.</p></div>
            </div>
            <div className="ed-index-row">
              <span className="ed-index-num">03</span>
              <div><h3>Publish, then submit the URL</h3><p>Post from your own account and submit the public URL in your PACLIPS dashboard. A human content-review pass is separate from financial eligibility and payout.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="ed-section">
        <div className="ed-wrap ed-aside-rule ed-aside-stack">
          <div><span className="ed-label">OFFICIAL RELEASE</span><p style={{ marginTop: 8, maxWidth: "62ch" }}>The Windows installer is not available for public download yet. It will be listed here after installer validation and release approval. Please do not install or redistribute internal source builds.</p></div>
          <div><span className="ed-label">PAID PLANS</span><p style={{ marginTop: 8, maxWidth: "62ch" }}>Studio plan features, pricing, and checkout are not active yet. PACLIPS will show the plan terms before any paid enrollment opens.</p></div>
        </div>
      </section>

      <section className="ed-closing-band">
        <div className="ed-wrap ed-closing-inner">
          <div>
            <span className="ed-label" style={{ color: "var(--yellow)" }}>START WITH A BRIEF</span>
            <h2>Pick a campaign.<br /><span className="serif-italic" style={{ color: "var(--yellow)" }}>Then start cutting.</span></h2>
          </div>
          <div className="ed-closing-actions">
            <Link href="/campaigns" className="ed-btn ed-btn-yellow" data-magnetic>Explore campaigns <ArrowRight aria-hidden="true" /></Link>
            <Link href="/signup?role=CREATOR&next=%2Fdashboard" className="ed-btn ed-btn-on-dark" data-magnetic>Create account</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
