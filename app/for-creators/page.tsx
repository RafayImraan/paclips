import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { absoluteUrl, breadcrumbJsonLd, safeJsonLd } from "@/lib/seo";

export const metadata = {
  title: "For Creators — Earn PKR Editing Clips & UGC",
  description:
    "Join funded clipping and UGC campaigns in Pakistan. Each PACLIPS brief shows its creator fee, eligibility rules, and payout terms before you join.",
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
      description: "Funded short-form clipping and UGC campaigns for Pakistani creators, with campaign-specific creator fees and payout terms disclosed on each brief.",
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
              <Link href="/studio" className="ed-btn ed-btn-outline" data-magnetic>Explore PACLIPS Studio</Link>
              <Link href="/login?next=%2Fdashboard" className="ed-btn ed-btn-outline" data-magnetic>Creator sign in</Link>
            </div>
          </div>
          <div className="ed-aside-rule ed-aside-stack">
            <div><span className="ed-label">PLATFORMS</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>Instagram · TikTok · YouTube</div></div>
            <div><span className="ed-label">QUALIFICATION</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>Per campaign brief</div></div>
            <div><span className="ed-label">REVIEW TARGET</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>Per campaign brief</div></div>
            <div><span className="ed-label">CAMPAIGN TERMS</span><div className="mono" style={{ fontWeight: 700, marginTop: 3 }}>See each funded brief</div></div>
          </div>
        </div>
      </section>

      <section className="ed-strip-band" aria-label="Featured creator campaign visuals">
        <div className="ed-wrap ed-photo-strip">
          <figure><Image src="/images/campaigns/karachi-roast.jpg" alt="Illustrative food and beverage campaign visual" width={600} height={450} sizes="(max-width: 700px) 100vw, 33vw" unoptimized loading="lazy" /><figcaption className="mono">01 · CLIPPING · FOOD &amp; BEVERAGE</figcaption></figure>
          <figure><Image src="/images/campaigns/velocity-run.jpg" alt="Illustrative sports campaign visual" width={600} height={450} sizes="(max-width: 700px) 100vw, 33vw" unoptimized loading="lazy" /><figcaption className="mono">02 · CLIPPING · SPORTS</figcaption></figure>
          <figure><Image src="/images/campaigns/campus-drivers.jpg" alt="Illustrative podcast campaign visual" width={600} height={450} sizes="(max-width: 700px) 100vw, 33vw" unoptimized loading="lazy" /><figcaption className="mono">03 · CLIPPING · PODCAST</figcaption></figure>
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
              <div><h3>Pick a funded brief</h3><p>Check the exact pool, creator fee, review owner, view threshold, and any supplied source assets before joining.</p></div>
            </div>
            <div className="ed-index-row">
              <span className="ed-index-num">02</span>
              <div><h3>Publish on your own account</h3><p>Cut in your own pacing, follow the brief rules and any email-unlocked posting notes, publish natively, and submit your public post URL — PACLIPS never asks for social passwords.</p></div>
            </div>
            <div className="ed-index-row">
              <span className="ed-index-num">03</span>
              <div><h3>Track review and pool share</h3><p>Follow the review status and campaign-specific view threshold. Final shares depend on approved evidence, confirmed funding, and closeout checks.</p></div>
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
