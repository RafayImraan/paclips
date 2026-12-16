import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Red_Hat_Display, Instrument_Serif, Commissioner, JetBrains_Mono } from "next/font/google";
import { PaclipsLogo } from "@/components/brand/PaclipsLogo";
import { SiteNav } from "@/components/layout/SiteNav";
import { HeaderActions } from "@/components/layout/HeaderActions";
import { BrandInquiryDialog, BrandInquiryTrigger } from "@/components/leads/BrandInquiryDialog";
import { MotionEngine } from "@/components/public/MotionEngine";
import { PageTransition } from "@/components/PageTransition";
import { siteConfig } from "@/content/site.config";
import "./paclips-editorial.css";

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

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://paclips.com"),
  title: { default: "PACLIPS — Paid creator campaigns", template: "%s — PACLIPS" },
  description: siteConfig.description,
  openGraph: {
    title: "PACLIPS — Paid creator campaigns",
    description: siteConfig.description,
    siteName: siteConfig.name,
    type: "website",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "PACLIPS paid creator campaigns" }],
  },
  twitter: { card: "summary_large_image", images: ["/opengraph-image"] },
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
      <body>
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
      </body>
    </html>
  );
}