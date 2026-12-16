import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { siteConfig } from "@/content/site.config";
import { absoluteUrl, breadcrumbJsonLd, safeJsonLd } from "@/lib/seo";

export const metadata = {
  title: "For Creators — Earn PKR Editing Clips & UGC (0% Fee)",
  description:
    "Join paid clipping and UGC campaigns in Pakistan on PACLIPS. Keep 100% of your PKR prize pool share (0% creator fee) across Instagram Reels, TikTok & YouTube Shorts.",
  alternates: { canonical: "/for-creators" },
};

export default function ForCreatorsPage() {
  const jsonLd = [
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "For Creators", path: "/for-creators" },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: "PACLIPS Paid Creator Campaigns",
      provider: { "@type": "Organization", name: "PACLIPS", url: absoluteUrl("/") },
      areaServed: "Pakistan",
      description: "Paid short-form clipping and UGC campaigns for Pakistani creators with 0% creator fee and JazzCash/Bank payouts.",
    },
  ];

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <section className="ed-page-header">
        <div className="ed-wrap ed-page-header-grid">
          <div>
            <span className="ed-label">FOR CREATORS &amp; CLIPPERS</span>
            <h1>
              Cut clips. Keep your feed.{" "}
              <span className="serif-italic" style={{ color: "var(--cobalt)" }}>Get paid.</span>
            </h1>
            <p>
              Browse verified briefs, publish directly on Instagram, TikTok, or YouTube, paste the link once, and split funded PKR prize pools by verified views.
            </p>
            <div className="ed-hero-ctas" style={{ marginTop: 24 }}>
              <Link href="/campaigns" className="ed-btn ed-btn-ink" data-magnetic>Browse briefs <ArrowRight aria-hidden="true" /></Link>
              <Link href="/login?next=%2Fdashboard" className="ed-btn ed-btn-outline" data-magnetic>Creator sign in</Link>
            </div>
          </div>
          <div className="ed-aside-rule ed-aside-stack">
            <div><span className="ed-label">PLATFORMS</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>Instagram · TikTok · YouTube</div></div>
            <div><span className="ed-label">QUALIFICATION</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>{siteConfig.eligibleViewsThreshold.toLocaleString()} eligible views</div></div>
            <div><span className="ed-label">QA TURNAROUND</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>{siteConfig.reviewWindow}</div></div>
            <div><span className="ed-label">POOL RANGE</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>PKR 20,000 – 80,000</div></div>
          </div>
        </div>
      </section>

      <section className="ed-strip-band" aria-label="Featured creator campaign visuals">
        <div className="ed-wrap ed-photo-strip">
          <figure><img src="/images/campaigns/karachi-roast.jpg" alt="Food & beverage campaign" loading="lazy" /><figcaption className="mono">01 · CLIPPING · PKR 80,000</figcaption></figure>
          <figure><img src="/images/campaigns/velocity-run.jpg" alt="Sports campaign" loading="lazy" /><figcaption className="mono">02 · CLIPPING · PKR 75,000</figcaption></figure>
          <figure><img src="/images/campaigns/campus-drivers.jpg" alt="Podcast campaign" loading="lazy" /><figcaption className="mono">03 · CLIPPING · PKR 45,000</figcaption></figure>
        </div>
      </section>

      <section className="ed-section">
        <div className="ed-wrap ed-manifesto-grid">
          <div>
            <span className="ed-label">WORKFLOW</span>
            <h2 className="ed-manifesto-title">Three steps to first payout.</h2>
          </div>
          <div className="ed-index-list">
            <div className="ed-index-row">
              <span className="ed-index-num">01</span>
              <div><h3>Pick an open brief</h3><p>Check the approved source pack, platform rules, 20,000-view threshold, and funded pool before joining.</p></div>
            </div>
            <div className="ed-index-row">
              <span className="ed-index-num">02</span>
              <div><h3>Publish on your own account</h3><p>Cut in your own pacing, follow the brief rules and any email-unlocked posting notes, publish natively, and submit your public post URL — PACLIPS never asks for social passwords.</p></div>
            </div>
            <div className="ed-index-row">
              <span className="ed-index-num">03</span>
              <div><h3>Track QA and pool rank</h3><p>Human QA verifies submissions in 28–48h. Pass 20,000 eligible views and split the campaign pool proportionally at close.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="ed-closing-band">
        <div className="ed-wrap ed-closing-inner">
          <div>
            <span className="ed-label" style={{ color: "var(--yellow)" }}>START CUTTING</span>
            <h2>Pick a brief. <span className="serif-italic" style={{ color: "var(--yellow)" }}>Post today.</span></h2>
          </div>
          <div className="ed-closing-actions">
            <Link href="/campaigns" className="ed-btn ed-btn-yellow" data-magnetic>Explore campaigns <ArrowRight aria-hidden="true" /></Link>
            <Link href="/signup?role=CREATOR&next=%2Fcampaigns" className="ed-btn ed-btn-on-dark" data-magnetic>Create account</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
