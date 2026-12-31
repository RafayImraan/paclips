import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Plus } from "lucide-react";
import { BrandInquiryTrigger } from "@/components/leads/BrandInquiryDialog";
import { HeroCinemaStage } from "@/components/public/HeroCinemaStage";
import { ProcessStudio } from "@/components/public/ProcessStudio";
import { CampaignNetworkShowcase } from "@/components/public/CampaignNetworkShowcase";
import { EarningsCalculator } from "@/components/public/EarningsCalculator";
import { StickyCta } from "@/components/public/StickyCta";
import { CampaignFilter } from "@/components/public/CampaignFilter";
import type { CampaignCardData } from "@/components/campaigns/CampaignCard";
import { homeFaqs } from "@/content/faqs";
import { showcaseCampaigns } from "@/content/showcase-campaigns";
import { siteConfig } from "@/content/site.config";
import { prisma } from "@/lib/prisma";
import { absoluteUrl, safeJsonLd } from "@/lib/seo";
import { isCampaignReadyForCreators } from "@/lib/campaign-economics";
import { getApprovedPartnerCampaigns } from "@/server/partner-campaigns/public-listing";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

async function getCampaigns(): Promise<CampaignCardData[]> {
  try {
    const rows = await prisma.campaign.findMany({
      where: {
        status: "ACTIVE",
        fundingConfirmedAt: { not: null },
        termsReviewedAt: { not: null },
        accessType: { not: "PRIVATE" },
        brand: { slug: { not: { startsWith: "admin-qa-" } } },
        NOT: { brand: { slug: "paclips-house" } },
      },
      orderBy: [{ targetPrizePoolCents: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        brand: { select: { name: true, verified: true } },
        _count: { select: { members: true } },
      },
    });
    return rows.filter(isCampaignReadyForCreators).slice(0, 6) as CampaignCardData[];
  } catch {
    return process.env.NODE_ENV === "production" ? [] : showcaseCampaigns;
  }
}

export default async function HomePage() {
  const [campaigns, partnerCampaigns] = await Promise.all([
    getCampaigns(),
    getApprovedPartnerCampaigns(),
  ]);
  const featuredPartnerCampaigns = partnerCampaigns.slice(0, 3);
  const featuredCampaigns = campaigns.slice(0, Math.max(0, 6 - featuredPartnerCampaigns.length));
  const homeJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: homeFaqs.map(([question, answer]) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Active PACLIPS Creator Campaigns",
      itemListElement: [
        ...featuredCampaigns.map((c, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: c.title,
          url: absoluteUrl(`/campaigns/${c.slug}`),
        })),
        ...featuredPartnerCampaigns.map((c, idx) => ({
          "@type": "ListItem",
          position: featuredCampaigns.length + idx + 1,
          name: c.localTitle,
          url: absoluteUrl(`/campaigns/${c.id}`),
        })),
      ],
    },
  ];

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(homeJsonLd) }} />
      {/* 1. POSTER-SCALE EDITORIAL HERO */}
      <section className="ed-hero">
        <div className="ed-wrap">
          <div className="ed-hero-top">
            <h1 className="ed-hero-h1">
              <span className="ed-mask"><span className="ed-mask-line">Clip it.</span></span>
              <span className="ed-mask"><span className="ed-mask-line">Post it.</span></span>
              <span className="ed-mask">
                <span className="ed-mask-line">
                  Get <span className="serif-paid">paid.</span>
                </span>
              </span>
            </h1>

            <div className="ed-hero-aside">
              <span className="ed-label">CREATOR DISTRIBUTION · PAKISTAN</span>
              <p>
                Short-form brand briefs for editors and creators. Publish on your own accounts and split funded PKR prize pools by verified views.
              </p>
              <div className="ed-hero-ctas">
                <Link href="/campaigns" className="ed-btn ed-btn-ink" data-magnetic>
                  Browse briefs <ArrowRight aria-hidden="true" />
                </Link>
                <BrandInquiryTrigger className="ed-btn ed-btn-outline" data-magnetic>
                  Launch a brand campaign
                </BrandInquiryTrigger>
              </div>
            </div>
          </div>

          <div className="ed-hero-ledger" aria-label="Platform terms">
            <div className="ed-ledger-cell">
              <span>Creator Fee</span>
              <strong>Shown on each brief</strong>
            </div>
            <div className="ed-ledger-cell">
              <span>Qualification</span>
              <strong>Per campaign brief</strong>
            </div>
            <div className="ed-ledger-cell">
              <span>QA Review</span>
              <strong>{siteConfig.reviewWindow}</strong>
            </div>
            <div className="ed-ledger-cell">
              <span>Payouts</span>
              <strong>PKR · JazzCash · Bank</strong>
            </div>
          </div>
        </div>

        {/* FULL-BLEED CINEMA STAGE WITH REAL VIDEO CHAPTER SCRUBBING */}
        <HeroCinemaStage />
      </section>

      {/* 2. SWISS MANIFESTO INDEX (Zero Cards, Zero Fake Widgets) */}
      <section className="ed-section" id="benefits">
        <div className="ed-wrap">
          <div className="ed-manifesto-grid">
            <div>
              <span className="ed-label">WHY PACLIPS</span>
              <h2 className="ed-manifesto-title">
                Your channels.
                <br />
                <span className="serif-italic" style={{ color: "var(--cobalt)" }}>
                  Clear campaign budgets.
                </span>
              </h2>
            </div>

            <div className="ed-index-list">
              <div className="ed-index-row">
                <span className="ed-index-num">01</span>
                <div>
                  <h3>Briefs published before work</h3>
                  <p>Source footage, Do/Don&apos;t rules, eligible platforms, and exact PKR pool caps sit on the page before you join.</p>
                </div>
              </div>
              <div className="ed-index-row">
                <span className="ed-index-num">02</span>
                <div>
                  <h3>Human review, brief by brief</h3>
                  <p>Post natively on your own feed, paste the link once, and follow live approval status and eligible view snapshots.</p>
                </div>
              </div>
              <div className="ed-index-row">
                <span className="ed-index-num">03</span>
                <div>
                  <h3>Proportional pool splits</h3>
                  <p>Meet the view threshold shown in the brief. At close, eligible creators split the confirmed funded pool by their approved share of views.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. EDITORIAL LOOKBOOK CAMPAIGN BOARD */}
      <section className="ed-section ed-section-bordered" id="campaigns">
        <div className="ed-wrap">
          <div className="ed-section-bar">
            <div>
              <span className="ed-label">OPEN BRIEFS</span>
              <h2>
                Active campaigns <span className="serif-italic" style={{ color: "var(--cobalt)" }}>this week.</span>
              </h2>
            </div>
            <Link href="/campaigns" className="ed-text-link">
              View full board <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <CampaignFilter campaigns={featuredCampaigns} partnerCampaigns={featuredPartnerCampaigns} />
        </div>
      </section>

      {/* 4. FULL-BLEED OBSIDIAN PROCESS STUDIO */}
      <ProcessStudio />

      {/* 5. CREATOR NETWORK, BRANCHING CLIPPER FLOW & ILLUSTRATIVE CROP DEMO */}
      <CampaignNetworkShowcase />

      {/* 6. ARCHITECTURAL POOL-SHARE LEDGER */}
      <EarningsCalculator prizePoolMin={2_000_000} prizePoolMax={8_000_000} entryViews={20_000} />

      {/* 7. FULL-BLEED 50/50 ARCHITECTURAL EXPANDING DIPTYCH */}
      <section className="ed-diptych" aria-label="Choose your path">
        <article className="ed-diptych-side ed-diptych-creator">
          <span className="ed-diptych-watermark" aria-hidden="true">01</span>
          <div>
            <span className="ed-label">FOR CREATORS &amp; CLIPPERS</span>
            <h2>
              Keep your feed.
              <br />
              <span className="serif-italic" style={{ color: "var(--cobalt)" }}>Get paid for cuts.</span>
            </h2>
            <p>Pick briefs you actually want to edit, post on your own accounts, and track every view toward the pool.</p>
            <ul className="ed-diptych-list">
              <li>Zero exclusive contracts or channel lock-in</li>
              <li>Native posting across Reels, TikTok &amp; YouTube Shorts</li>
              <li>Verified view snapshots &amp; post-close settlement after final checks</li>
            </ul>
          </div>
          <div>
            <Link href="/for-creators" className="ed-btn ed-btn-ink" data-magnetic>
              Read creator guide <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </article>

        <article className="ed-diptych-side ed-diptych-brand">
          <span className="ed-diptych-watermark" aria-hidden="true">02</span>
          <div>
            <span className="ed-label">FOR BRANDS &amp; BUSINESSES</span>
            <h2>
              Dozens of feeds.
              <br />
              <span className="serif-italic" style={{ color: "var(--yellow)" }}>One coordinated brief.</span>
            </h2>
            <p>Distribute your product across authentic Pakistani creator channels with human QA and verifiable post links.</p>
            <ul className="ed-diptych-list">
              <li>Coordinated short-form volume on IG, TikTok &amp; Shorts</li>
              <li>Brief setup, brand-safety guardrails &amp; QA moderation</li>
              <li>Clean reporting with approved URLs &amp; verified view snapshots</li>
            </ul>
          </div>
          <div>
            <BrandInquiryTrigger className="ed-btn ed-btn-yellow" data-magnetic>
              Start a brand campaign <ArrowRight aria-hidden="true" />
            </BrandInquiryTrigger>
          </div>
        </article>
      </section>

      {/* 8. HAIRLINE-RULED EDITORIAL FAQ */}
      <section className="ed-section">
        <div className="ed-wrap">
          <div className="ed-faq-grid">
            <div>
              <span className="ed-label">QUESTIONS</span>
              <h2 style={{ marginTop: 12, fontSize: "clamp(32px, 4vw, 50px)", fontWeight: 900, lineHeight: 0.98 }}>
                Straight answers.
              </h2>
              <p style={{ marginTop: 14, color: "var(--ink-2)", maxWidth: "36ch" }}>
                Everything about thresholds, QA reviews, platforms, and payouts.
              </p>
              <div style={{ display: "flex", gap: 20, marginTop: 22, flexWrap: "wrap" }}>
                <Link href="/faq" className="ed-text-link">All FAQs</Link>
                <Link href="/contact" className="ed-text-link">Contact team</Link>
              </div>
            </div>

            <div className="ed-faq-list">
              {homeFaqs.map(([question, answer], index) => (
                <details className="ed-faq-item" key={question} open={index === 0}>
                  <summary>
                    <span>{question}</span>
                    <Plus size={18} className="ed-faq-plus" aria-hidden="true" />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 9. FULL-BLEED CLOSING STATEMENT */}
      <section className="ed-closing-band" id="page-cta">
        <div className="ed-wrap ed-closing-inner">
          <div>
            <span className="ed-label" style={{ color: "var(--yellow)" }}>START NOW</span>
            <h2>
              Pick a brief.
              <br />
              <span className="serif-italic" style={{ color: "var(--yellow)" }}>Make the cut.</span>
            </h2>
          </div>
          <div className="ed-closing-actions">
            <Link href="/signup?role=CREATOR&next=%2Fcampaigns" className="ed-btn ed-btn-yellow" data-magnetic>
              Start earning <ArrowRight aria-hidden="true" />
            </Link>
            <BrandInquiryTrigger className="ed-btn ed-btn-on-dark" aria-label="Promote your brand" data-magnetic>
              Promote your brand <ArrowRight aria-hidden="true" />
            </BrandInquiryTrigger>
          </div>
        </div>
      </section>

      <StickyCta
        href="/signup?role=CREATOR&next=%2Fcampaigns"
        title="Active briefs are open now"
        label="Start earning"
        detail="Illustrative pool-share math · see each funded brief"
        targetId="campaigns"
        hideId="page-cta"
        showBrandInquiry
      />
    </main>
  );
}
