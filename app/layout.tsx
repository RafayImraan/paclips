import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Red_Hat_Display, Instrument_Serif, Commissioner, JetBrains_Mono } from "next/font/google";
import { PaclipsLogo } from "@/components/brand/PaclipsLogo";
import { SiteNav } from "@/components/layout/SiteNav";
import { HeaderActions } from "@/components/layout/HeaderActions";
import { BrandInquiryDialog, BrandInquiryTrigger } from "@/components/leads/BrandInquiryDialog";
import { MotionEngine } from "@/components/public/MotionEngine";
import { LaunchCountdown } from "@/components/public/LaunchCountdown";
import { LaunchMoneyRain } from "@/components/public/LaunchMoneyRain";
import { PageTransition } from "@/components/PageTransition";
import { siteConfig } from "@/content/site.config";
import { SITE_URL, organizationJsonLd, safeJsonLd, websiteJsonLd } from "@/lib/seo";
import { isLaunchModeEnabled } from "@/lib/launch-mode";
import "./paclips-editorial.css";
import "./launch-mode.css";

const redHatDisplay = Red_Hat_Display({
  weight: ["400", "500", "600", "700", "800", "900"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-red-hat-display",
});

const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-instrument-serif",
});

const commissioner = Commissioner({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-commissioner",
});

const jetbrainsMono = JetBrains_Mono({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

const launchMode = isLaunchModeEnabled();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: launchMode ? "PACLIPS — A New Era Unfolds on 01.01.2027." : "PACLIPS — Paid Short-Form Clipping & UGC Campaigns in Pakistan",
    template: "%s — PACLIPS",
  },
  description: launchMode
    ? "PACLIPS — A New Era Unfolds on 01.01.2027."
    : "Earn PKR from funded short-form clipping and UGC campaigns across Instagram Reels, TikTok, and YouTube Shorts. Campaign fees and payout rules are shown on every brief.",
  applicationName: "PACLIPS",
  keywords: [
    "PACLIPS",
    "paid clipping campaigns Pakistan",
    "UGC marketplace Pakistan",
    "earn money editing reels Pakistan",
    "TikTok clipping Pakistan",
    "YouTube Shorts monetization Pakistan",
    "creator-led marketing Pakistan",
    "short-form video distribution",
    "JazzCash creator payouts",
  ],
  authors: [{ name: "PACLIPS", url: SITE_URL }],
  creator: "PACLIPS",
  publisher: "PACLIPS",
  category: "Creator Economy & Marketing",
  robots: launchMode
    ? { index: false, follow: false, googleBot: { index: false, follow: false } }
    : {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          "max-image-preview": "large",
          "max-snippet": -1,
          "max-video-preview": -1,
        },
      },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } }
    : {}),
  openGraph: {
    title: launchMode ? "PACLIPS — A New Era Unfolds on 01.01.2027." : "PACLIPS — Clip It. Post It. Get Paid.",
    description: launchMode
      ? "PACLIPS — A New Era Unfolds on 01.01.2027."
      : "Funded short-form brand briefs for Pakistani editors and creators. Campaign-specific fees, eligibility, and payout terms are shown before creators join.",
    url: SITE_URL,
    siteName: siteConfig.name,
    locale: "en_PK",
    type: "website",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "PACLIPS — Paid short-form creator campaigns" }],
  },
  twitter: {
    card: "summary_large_image",
    title: launchMode ? "PACLIPS — A New Era Unfolds on 01.01.2027." : "PACLIPS — Clip It. Post It. Get Paid.",
    description: launchMode
      ? "PACLIPS — A New Era Unfolds on 01.01.2027."
      : "Funded paid clipping and UGC campaigns in Pakistan across Instagram Reels, TikTok, and YouTube Shorts, with campaign-specific fees shown upfront.",
    images: ["/opengraph-image"],
  },
};

export const viewport: Viewport = {
  themeColor: "#f4f2ec",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${redHatDisplay.variable} ${instrumentSerif.variable} ${commissioner.variable} ${jetbrainsMono.variable}`}
    >
      <body className={launchMode ? "launch-lock-body" : undefined} suppressHydrationWarning>
        <div className={launchMode ? "launch-lock-underlay" : undefined} aria-hidden={launchMode} inert={launchMode || undefined}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJsonLd([organizationJsonLd(), websiteJsonLd()]),
          }}
        />
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>

        <header className="ed-header">
          <div className="ed-wrap ed-header-inner">
            <Link href="/" className="kdb-brand" aria-label="PACLIPS home">
              <PaclipsLogo variant="light" />
            </Link>
            <SiteNav />
            <HeaderActions />
          </div>
        </header>

        <BrandInquiryDialog />
        <MotionEngine>
          <PageTransition>{children}</PageTransition>
        </MotionEngine>

        <footer className="ed-footer">
          <div className="ed-wrap">
            <div className="ed-footer-grid">
              <div>
                <Link href="/" className="kdb-brand" aria-label="PACLIPS home">
                  <PaclipsLogo variant="light" />
                </Link>
                <p style={{ marginTop: 14, maxWidth: "36ch", fontSize: 14.5, color: "var(--ink-2)" }}>
                  Paid short-form distribution for Pakistani creators and consumer brands across Instagram, TikTok, and YouTube.
                </p>
              </div>
              <div className="ed-footer-col">
                <h4>Index</h4>
                <ul>
                  <li><Link href="/campaigns">Active briefs</Link></li>
                  <li><Link href="/for-creators">For creators</Link></li>
                  <li><Link href="/studio">PACLIPS Studio</Link></li>
                  <li><Link href="/for-brands">For brands</Link></li>
                  <li><BrandInquiryTrigger className="">Launch a campaign</BrandInquiryTrigger></li>
                </ul>
              </div>
              <div className="ed-footer-col">
                <h4>Help</h4>
                <ul>
                  <li><Link href="/faq">FAQ</Link></li>
                  <li><Link href="/contact">Contact</Link></li>
                  <li><Link href="/content-guidelines">Content rules</Link></li>
                  <li><Link href="/signup">Join PACLIPS</Link></li>
                </ul>
              </div>
              <div className="ed-footer-col">
                <h4>Legal</h4>
                <ul>
                  <li><Link href="/terms">Terms of Use</Link></li>
                  <li><Link href="/privacy">Privacy Policy</Link></li>
                  <li><Link href="/data-deletion">Data Deletion</Link></li>
                </ul>
              </div>
            </div>
            <div className="ed-footer-bottom">
              <span>© {new Date().getFullYear()} PACLIPS</span>
              <span className="mono">INSTAGRAM · TIKTOK · YOUTUBE</span>
            </div>
          </div>
        </footer>
        </div>
        {launchMode && (
          <div className="launch-lock-overlay" role="dialog" aria-modal="true" aria-labelledby="launch-lock-title">
            <div className="launch-lock-visuals" aria-hidden="true">
              <div className="launch-lock-ambient launch-lock-ambient-one" />
              <div className="launch-lock-ambient launch-lock-ambient-two" />
              <div className="launch-lock-frame launch-lock-frame-left"><span>CLIP 001</span><i /><span>00:00:01:24</span></div>
              <div className="launch-lock-frame launch-lock-frame-right"><span>SEQUENCE</span><i /><span>01 / 01</span></div>
              <div className="launch-lock-scanline" />
              <span className="launch-lock-watermark">01</span>
            </div>
            <LaunchMoneyRain />
            <section className="launch-lock-panel">
              <div className="launch-lock-panel-sheen" aria-hidden="true" />
              <div className="launch-lockup">
                <PaclipsLogo variant="dark" />
              </div>
              <h1 className="launch-lock-title" id="launch-lock-title" aria-label="PACLIPS — A New Era Unfolds on 01.01.2027.">
                <span className="launch-lock-title-line">PACLIPS <span className="launch-lock-dash">—</span> A New Era</span>
                <span className="launch-lock-title-line">Unfolds on</span>
                <span className="launch-lock-title-line launch-lock-title-line-date"><span className="launch-lock-date">01.01.2027.</span></span>
              </h1>
              <LaunchCountdown />
              <div className="launch-lock-divider" aria-hidden="true"><span /></div>
              <p className="launch-lock-copy">The next chapter begins soon.</p>
              <div className="launch-lock-filmstrip" aria-hidden="true">
                <span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span />
                <i />
              </div>
              <div className="launch-lock-bottom" aria-hidden="true"><span>BUILT FOR WHAT COMES NEXT</span><i /></div>
            </section>
          </div>
        )}
      </body>
    </html>
  );
}
