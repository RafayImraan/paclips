import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export type LegalSection = { heading: string; paragraphs: string[] };

export function LegalPage({ title, description, sections }: { title: string; description: string; sections: LegalSection[] }) {
  return (
    <main className="ed-wrap">
      <article className="ed-legal-wrap">
        <Link href="/" className="ed-label" style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 20 }}>
          <ArrowLeft size={14} /> Home
        </Link>
        <span className="ed-label" style={{ display: "block" }}>PACLIPS · POLICIES</span>
        <h1>{title}</h1>
        <p style={{ marginTop: 14, fontSize: 17, color: "var(--ink-2)", marginBottom: 32 }}>{description}</p>
        {sections.map((section) => (
          <section className="ed-legal-sec" key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </section>
        ))}
        <p style={{ marginTop: 28, fontSize: 14.5, color: "var(--ink-2)" }}>
          Questions? <Link className="ed-text-link" href="/contact">Contact the PACLIPS team</Link>.
        </p>
      </article>
    </main>
  );
}
