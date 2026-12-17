import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Mail } from "lucide-react";
import { BrandInquiryTrigger } from "@/components/leads/BrandInquiryDialog";
import { GeneralContactForm } from "@/components/leads/GeneralContactForm";
import { hasConfiguredContactEmail, siteConfig } from "@/content/site.config";

export const metadata: Metadata = {
  title: "Contact PACLIPS",
  description: "Contact the PACLIPS team about campaigns, accounts, privacy, or support.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <main className="ed-split-layout">
      <section className="ed-split-left">
        <div>
          <Link href="/" className="ed-label" style={{ color: "rgba(255,255,255,0.65)", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <ArrowLeft size={14} /> Home
          </Link>
          <span className="ed-label" style={{ display: "block", marginTop: 28, color: "var(--yellow)" }}>CONTACT</span>
          <h1>
            Talk to <span className="serif-italic" style={{ color: "var(--yellow)" }}>PACLIPS.</span>
          </h1>
          <p>Campaign briefs, creator support, account help, or privacy inquiries—message our team directly.</p>
          <div className="ed-hero-ctas" style={{ marginTop: 24 }}>
            {hasConfiguredContactEmail && (
              <a className="ed-btn ed-btn-yellow ed-btn-sm" href={`mailto:${siteConfig.contactEmail}`}>
                <Mail size={14} /> {siteConfig.contactEmail}
              </a>
            )}
            <BrandInquiryTrigger className="ed-btn ed-btn-on-dark ed-btn-sm">
              Brand inquiry <ArrowUpRight aria-hidden="true" />
            </BrandInquiryTrigger>
          </div>
        </div>

        <div className="ed-process-specs ed-split-specs">
          <div><small>Team follow-up</small><strong>Response times vary</strong></div>
          <div><small>Team desk</small><strong>{hasConfiguredContactEmail ? siteConfig.contactEmail : "Direct form"}</strong></div>
        </div>
      </section>

      <section className="ed-split-right">
        <div className="ed-form-box">
          <GeneralContactForm />
        </div>
      </section>
    </main>
  );
}
