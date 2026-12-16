import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { BrandInquiryTrigger } from "@/components/leads/BrandInquiryDialog";

export const metadata: Metadata = {
  title: "Join PACLIPS",
  description: "Join PACLIPS as a creator or request brand campaign access.",
  robots: { index: false, follow: false },
};

function safeNext(value: string | undefined) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("://")) return "/campaigns";
  return value;
}

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string; role?: string }> }) {
  const { next } = await searchParams;
  const returnTo = safeNext(next);

  return (
    <main className="ed-split-layout">
      <section className="ed-split-left">
        <div>
          <Link href="/" className="ed-label" style={{ color: "rgba(255,255,255,0.65)", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <ArrowLeft size={14} /> Home
          </Link>
          <span className="ed-label" style={{ display: "block", marginTop: 28, color: "var(--yellow)" }}>GET STARTED</span>
          <h1>
            Find your <span className="serif-italic" style={{ color: "var(--yellow)" }}>way in.</span>
          </h1>
          <p>Creators join immediately on first sign-in. Brand workspaces activate after team review.</p>
        </div>
        <div className="ed-process-specs ed-split-specs">
          <div><small>Creators</small><strong>Instant access</strong></div>
          <div><small>Brands</small><strong>Team-reviewed</strong></div>
        </div>
      </section>

      <section className="ed-split-right">
        <div className="ed-form-box">
          <article className="ed-choice-row">
            <span className="ed-label">FOR CREATORS &amp; CLIPPERS</span>
            <h2>Make the cut.</h2>
            <p>Browse active briefs, post on your own accounts, and track eligible views and pool shares.</p>
            <Link href={`/login?role=CREATOR&next=${encodeURIComponent(returnTo)}`} className="ed-btn ed-btn-ink" data-magnetic>
              Create creator account <ArrowUpRight aria-hidden="true" />
            </Link>
          </article>

          <article className="ed-choice-row">
            <span className="ed-label">FOR BRANDS &amp; BUSINESSES</span>
            <h2>Launch a campaign.</h2>
            <p>Tell our team what you&apos;re launching. We review brand access and help structure your brief and pool.</p>
            <BrandInquiryTrigger className="ed-btn ed-btn-outline" data-magnetic>
              Request brand access <ArrowUpRight aria-hidden="true" />
            </BrandInquiryTrigger>
          </article>
        </div>
      </section>
    </main>
  );
}
