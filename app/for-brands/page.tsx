import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { BrandInquiryTrigger } from "@/components/leads/BrandInquiryDialog";
import { absoluteUrl, breadcrumbJsonLd, safeJsonLd } from "@/lib/seo";

export const metadata = {
  title: "For Brands — Creator-Led Short-Form Distribution in Pakistan",
  description:
    "Plan short-form Reels, TikTok, and YouTube Shorts campaigns with clear creator briefs, human QA moderation, brand-safety rules, and verified view snapshots.",
  alternates: { canonical: "/for-brands" },
};

export default function ForBrandsPage() {
  const jsonLd = [
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "For Brands", path: "/for-brands" },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: "PACLIPS Creator-Led Brand Distribution",
      provider: { "@type": "Organization", name: "PACLIPS", url: absoluteUrl("/") },
      areaServed: "Pakistan",
      description: "Coordinated short-form clipping and UGC distribution across Instagram Reels, TikTok, and YouTube Shorts for Pakistani brands.",
    },
  ];

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <section className="ed-obsidian-band" style={{ paddingBlock: "clamp(48px, 6.5vw, 88px)" }}>
        <div className="ed-wrap ed-page-header-grid">
          <div>
            <span className="ed-label" style={{ color: "var(--yellow)" }}>FOR BRANDS &amp; BUSINESSES</span>
            <h1 style={{ marginTop: 12, color: "#fff", fontSize: "clamp(40px, 5.8vw, 76px)", fontWeight: 900, lineHeight: 0.94 }}>
              Dozens of feeds.{" "}
              <span className="serif-italic" style={{ color: "var(--yellow)" }}>One brief.</span>
            </h1>
            <p style={{ marginTop: 16, color: "rgba(255,255,255,0.78)", maxWidth: "50ch", fontSize: 17 }}>
              Build a creator-led short-form campaign across Instagram Reels, TikTok, and YouTube Shorts—with human QA moderation and verifiable post URLs.
            </p>
            <div className="ed-hero-ctas" style={{ marginTop: 26 }}>
              <BrandInquiryTrigger className="ed-btn ed-btn-yellow" aria-label="Promote your brand" data-magnetic>
                Launch a campaign <ArrowRight aria-hidden="true" />
              </BrandInquiryTrigger>
              <Link href="/campaigns" className="ed-btn ed-btn-on-dark" data-magnetic>
                See active briefs
              </Link>
            </div>
          </div>

          <div className="ed-aside-rule-dark ed-aside-stack">
            <div><span className="ed-label" style={{ color: "rgba(255,255,255,0.5)" }}>CHANNELS</span><div className="mono" style={{ fontWeight: 700, color: "#fff", marginTop: 3 }}>Instagram · TikTok · YouTube</div></div>
            <div><span className="ed-label" style={{ color: "rgba(255,255,255,0.5)" }}>PUBLISHING</span><div className="mono" style={{ fontWeight: 700, color: "#fff", marginTop: 3 }}>Creator-owned accounts</div></div>
            <div><span className="ed-label" style={{ color: "rgba(255,255,255,0.5)" }}>REVIEW MODE</span><div className="mono" style={{ fontWeight: 700, color: "var(--yellow)", marginTop: 3 }}>Set per campaign</div></div>
            <div><span className="ed-label" style={{ color: "rgba(255,255,255,0.5)" }}>REPORTING</span><div className="mono" style={{ fontWeight: 700, color: "#fff", marginTop: 3 }}>Live URLs &amp; verified view snapshots</div></div>
          </div>
        </div>
      </section>

      <section className="ed-strip-band" aria-label="Brand campaign showcase">
        <div className="ed-wrap ed-photo-strip">
          <figure><Image src="/images/campaigns/pulse-audio.jpg" alt="Illustrative consumer electronics campaign visual" width={600} height={450} sizes="(max-width: 700px) 100vw, 33vw" unoptimized loading="lazy" /><figcaption className="mono">TECH · UGC FORMAT</figcaption></figure>
          <figure><Image src="/images/campaigns/noor-botanicals.jpg" alt="Illustrative skincare campaign visual" width={600} height={450} sizes="(max-width: 700px) 100vw, 33vw" unoptimized loading="lazy" /><figcaption className="mono">BEAUTY · UGC FORMAT</figcaption></figure>
          <figure><Image src="/images/campaigns/finpay-wallet.jpg" alt="Illustrative fintech campaign visual" width={600} height={450} sizes="(max-width: 700px) 100vw, 33vw" unoptimized loading="lazy" /><figcaption className="mono">FINTECH · REELS &amp; SHORTS FORMAT</figcaption></figure>
        </div>
      </section>

      <section className="ed-section">
        <div className="ed-wrap ed-manifesto-grid">
          <div>
            <span className="ed-label">LAUNCH SEQUENCE</span>
            <h2 className="ed-manifesto-title">How brand drops run.</h2>
            <p style={{ marginTop: 14, color: "var(--ink-2)", maxWidth: "38ch" }}>
              No algorithm placement is ever promised—we multiply authentic, brand-safe opportunities across real creator feeds.
            </p>
          </div>
          <div className="ed-index-list">
            <div className="ed-index-row">
              <span className="ed-index-num">01</span>
              <div><h3>Align on audience &amp; pool</h3><p>Share your drop, target Pakistani audience, and budget range so our team scopes the right campaign format.</p></div>
            </div>
            <div className="ed-index-row">
              <span className="ed-index-num">02</span>
              <div><h3>Lock Do/Don&apos;t guardrails</h3><p>Confirm platforms, any supplied source footage, disclosure rules, funded pool, creator fee, and the campaign-specific view threshold.</p></div>
            </div>
            <div className="ed-index-row">
              <span className="ed-index-num">03</span>
              <div><h3>Human QA &amp; live links</h3><p>Every submitted clip is checked before approval. Review live URLs, creator participation, and platform views in your workspace.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="ed-closing-band">
        <div className="ed-wrap ed-closing-inner">
          <div>
            <span className="ed-label" style={{ color: "var(--yellow)" }}>NEXT DROP</span>
            <h2>Put your brand in <span className="serif-italic" style={{ color: "var(--yellow)" }}>more feeds.</span></h2>
          </div>
          <div className="ed-closing-actions">
            <BrandInquiryTrigger className="ed-btn ed-btn-yellow" data-magnetic>
              Start a brand campaign <ArrowRight aria-hidden="true" />
            </BrandInquiryTrigger>
          </div>
        </div>
      </section>
    </main>
  );
}
