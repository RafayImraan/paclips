import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { faqs } from "@/content/faqs";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers to common questions about PACLIPS campaigns, creator earnings, payouts and brand campaigns.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(([question, answer]) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };

  return (
    <main className="ed-section">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="ed-wrap">
        <div className="ed-faq-grid">
          <div>
            <Link href="/" className="ed-label" style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 18 }}>
              <ArrowLeft size={14} /> Home
            </Link>
            <span className="ed-label" style={{ display: "block" }}>FAQ</span>
            <h1 style={{ marginTop: 10, fontSize: "clamp(38px, 5vw, 62px)", fontWeight: 900, lineHeight: 0.96 }}>
              Straight <span className="serif-italic" style={{ color: "var(--cobalt)" }}>answers.</span>
            </h1>
            <p style={{ marginTop: 14, color: "var(--ink-2)", maxWidth: "36ch" }}>
              Rules, qualification thresholds, QA reviews, and payouts—plainly explained.
            </p>
            <div style={{ marginTop: 24 }}>
              <Link href="/contact" className="ed-btn ed-btn-ink ed-btn-sm">Contact team <ArrowRight aria-hidden="true" /></Link>
            </div>
          </div>

          <div className="ed-faq-list">
            {faqs.map(([question, answer], index) => (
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
    </main>
  );
}
