"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CheckCircle2, RotateCcw, Send, Sparkles } from "lucide-react";
import {
  ASSISTANT_KB,
  MODE_PROMPTS,
  matchAssistantQuery,
  type AssistantEntry,
  type AssistantMode,
} from "@/content/assistant-kb";
import { BrandInquiryTrigger } from "@/components/leads/BrandInquiryDialog";
import { formatPkr } from "@/lib/money";
import { campaignPoolCents } from "@/lib/campaign-economics";
import type { CampaignCardData } from "@/components/campaigns/CampaignCard";

type Exchange = {
  id: string;
  query: string;
  entry: AssistantEntry | null;
  confidence: "high" | "medium" | "fallback";
  related: AssistantEntry[];
};

const MODES: readonly { id: AssistantMode; label: string; hint: string }[] = [
  { id: "creator", label: "Creator", hint: "Briefs, posting & views" },
  { id: "brand", label: "Brand", hint: "Distribution & budgets" },
  { id: "rules", label: "Rules & Payouts", hint: "20K split, QA & PKR" },
];

export function AskStudio({ campaigns }: { campaigns: CampaignCardData[] }) {
  const [mode, setMode] = useState<AssistantMode>("creator");
  const [input, setInput] = useState("");
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [showIndex, setShowIndex] = useState(false);
  const feedEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (exchanges.length > 0) {
      feedEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [exchanges]);

  const submitQuery = (raw: string) => {
    const clean = raw.trim().slice(0, 400);
    if (!clean) return;
    const match = matchAssistantQuery(clean, mode);
    setExchanges((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${prev.length}`,
        query: clean,
        entry: match.entry,
        confidence: match.confidence,
        related: match.related,
      },
    ]);
    setInput("");
    setShowIndex(false);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitQuery(input);
  };

  const resetSession = () => {
    setExchanges([]);
    setInput("");
    inputRef.current?.focus();
  };

  return (
    <section className="ask-studio">
      <div className="ed-wrap">
        {/* Top Masthead */}
        <header className="ask-header">
          <div>
            <span className="ed-label" style={{ color: "var(--yellow)" }}>
              PACLIPS INTELLIGENCE DESK · VERIFIED RULES
            </span>
            <h1 className="ask-title">
              Ask <span className="serif-italic" style={{ color: "var(--yellow)" }}>PACLIPS.</span>
            </h1>
            <p className="ask-subtitle">
              Instant, rule-verified answers in English or Roman Urdu—covering active briefs, 20,000-view prize pools, QA turnaround, and brand distribution.
            </p>
          </div>

          <div className="ask-mode-bar" role="tablist" aria-label="Select question topic">
            {MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={mode === item.id}
                className={`ask-mode-btn${mode === item.id ? " is-active" : ""}`}
                onClick={() => setMode(item.id)}
              >
                <strong>{item.label}</strong>
                <span>{item.hint}</span>
              </button>
            ))}
          </div>
        </header>

        {/* Main 2-Column Obsidian Command Stage */}
        <div className="ask-grid">
          {/* Left Editorial Rail */}
          <aside className="ask-rail">
            <div className="ask-rail-block">
              <div className="ask-rail-head">
                <span className="ed-label" style={{ color: "rgba(255,255,255,0.55)" }}>
                  SUGGESTED PROMPTS
                </span>
                <button
                  type="button"
                  className="ask-rail-toggle"
                  onClick={() => setShowIndex((v) => !v)}
                >
                  {showIndex ? "Hide index" : `All ${ASSISTANT_KB.length} topics`}
                </button>
              </div>
              <div className="ask-prompt-list">
                {MODE_PROMPTS[mode].map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="ask-prompt-btn"
                    onClick={() => submitQuery(q)}
                  >
                    <span>{q}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>

            {showIndex && (
              <div className="ask-rail-block ask-index-drawer">
                <span className="ed-label" style={{ color: "var(--yellow)" }}>
                  KNOWLEDGE INDEX
                </span>
                <div className="ask-index-items">
                  {ASSISTANT_KB.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="ask-index-item"
                      onClick={() => submitQuery(item.title)}
                    >
                      <small>{item.category}</small>
                      <span>{item.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="ask-rail-facts">
              <div>
                <small>QUALIFICATION</small>
                <strong className="mono">20,000+ views</strong>
              </div>
              <div>
                <small>QA TURNAROUND</small>
                <strong className="mono">28–48 hours</strong>
              </div>
              <div>
                <small>PRIZE POOLS</small>
                <strong className="mono">PKR 20K–80K</strong>
              </div>
            </div>
          </aside>

          {/* Right Interactive Desk */}
          <div className="ask-stage">
            <div className="ask-feed" aria-live="polite">
              {exchanges.length === 0 ? (
                <div className="ask-empty-stage">
                  <div className="ask-empty-badge">
                    <Sparkles size={14} aria-hidden="true" />
                    <span>VERIFIED KNOWLEDGE ENGINE · ZERO GUESSWORK</span>
                  </div>
                  <h2>
                    What do you want to know{" "}
                    <span className="serif-italic" style={{ color: "var(--cobalt)" }}>right now?</span>
                  </h2>
                  <p>
                    Ask in English or Roman Urdu—for example, <em>“Kitne views par paise milte hain?”</em>,{" "}
                    <em>“Show active campaigns”</em>, or <em>“How do brands launch a drop?”</em>.
                  </p>
                  <div className="ask-starter-grid">
                    {MODE_PROMPTS[mode].map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="ask-starter-card"
                        onClick={() => submitQuery(q)}
                      >
                        <span>{q}</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="ask-thread">
                  <div className="ask-thread-bar">
                    <span className="mono">
                      {exchanges.length} {exchanges.length === 1 ? "ANSWER" : "ANSWERS"} IN SESSION
                    </span>
                    <button type="button" className="ask-reset-btn" onClick={resetSession}>
                      <RotateCcw size={13} aria-hidden="true" /> New session
                    </button>
                  </div>

                  {exchanges.map((item) => (
                    <article className="ask-exchange" key={item.id}>
                      {/* User Question */}
                      <div className="ask-user-q">
                        <span className="mono">YOU</span>
                        <p>{item.query}</p>
                      </div>

                      {/* Verified Studio Answer Sheet */}
                      {item.entry ? (
                        <div className="ask-answer-sheet">
                          <div className="ask-answer-top">
                            <span className="ask-verified-pill">
                              <CheckCircle2 size={13} aria-hidden="true" />
                              {item.entry.category}
                            </span>
                            <span className="mono ask-confidence">VERIFIED RULE</span>
                          </div>

                          <h3>{item.entry.title}</h3>
                          <p className="ask-answer-summary">{item.entry.summary}</p>

                          {item.entry.metrics && item.entry.metrics.length > 0 && (
                            <div className="ask-metrics-row">
                              {item.entry.metrics.map((m) => (
                                <div key={m.label}>
                                  <small>{m.label}</small>
                                  <strong className="mono">{m.value}</strong>
                                </div>
                              ))}
                            </div>
                          )}

                          <ul className="ask-bullet-list">
                            {item.entry.bullets.map((b) => (
                              <li key={b}>{b}</li>
                            ))}
                          </ul>

                          {/* Embedded Live Campaign Cards when user asks for open briefs */}
                          {item.entry.showLiveCampaigns && campaigns.length > 0 && (
                            <div className="ask-live-campaigns">
                              <span className="ed-label">LIVE ON PACLIPS RIGHT NOW</span>
                              <div className="ask-mini-grid">
                                {campaigns.slice(0, 3).map((c) => (
                                  <Link href={`/campaigns/${c.slug}`} className="ask-mini-card" key={c.id}>
                                    <span className="mono">{c.type} · {c.brand.name}</span>
                                    <strong>{c.title}</strong>
                                    <div className="ask-mini-foot mono">
                                      <span>{formatPkr(campaignPoolCents(c))}</span>
                                      <span>Open ↗</span>
                                    </div>
                                  </Link>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Direct Action CTA */}
                          {item.entry.cta && (
                            <div className="ask-answer-cta">
                              {item.entry.cta.kind === "link" ? (
                                <Link href={item.entry.cta.href} className="ed-btn ed-btn-ink ed-btn-sm">
                                  {item.entry.cta.label} <ArrowRight aria-hidden="true" />
                                </Link>
                              ) : (
                                <BrandInquiryTrigger className="ed-btn ed-btn-cobalt ed-btn-sm">
                                  {item.entry.cta.label} <ArrowRight aria-hidden="true" />
                                </BrandInquiryTrigger>
                              )}
                            </div>
                          )}

                          {/* Clickable Follow-Up Prompts */}
                          <div className="ask-followups">
                            <span className="mono">NEXT QUESTIONS</span>
                            <div>
                              {item.entry.followUps.map((f) => (
                                <button key={f} type="button" onClick={() => submitQuery(f)}>
                                  {f}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Transparent Human Escalation Card (Zero Hallucination) */
                        <div className="ask-answer-sheet">
                          <div className="ask-answer-top">
                            <span className="ask-verified-pill">DIRECT TEAM ESCALATION</span>
                          </div>
                          <h3>Let our team answer that accurately.</h3>
                          <p className="ask-answer-summary">
                            That question goes beyond our standard published rules (or involves a specific account/campaign detail). Send it straight to the PACLIPS team—we reply within 28–48 hours—or pick a related guide below.
                          </p>
                          <div className="ask-answer-cta" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            <Link href="/contact" className="ed-btn ed-btn-ink ed-btn-sm">
                              Message PACLIPS team <ArrowRight aria-hidden="true" />
                            </Link>
                            <BrandInquiryTrigger className="ed-btn ed-btn-outline ed-btn-sm">
                              Brand inquiry
                            </BrandInquiryTrigger>
                          </div>
                          {item.related.length > 0 && (
                            <div className="ask-followups">
                              <span className="mono">RELATED TOPICS</span>
                              <div>
                                {item.related.map((r) => (
                                  <button key={r.id} type="button" onClick={() => submitQuery(r.title)}>
                                    {r.title}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  ))}
                  <div ref={feedEndRef} />
                </div>
              )}
            </div>

            {/* Bottom Prompt Input Bar */}
            <form className="ask-composer" onSubmit={onSubmit}>
              <label htmlFor="ask-paclips-input" className="sr-only">
                Ask PACLIPS a question
              </label>
              <input
                ref={inputRef}
                id="ask-paclips-input"
                type="text"
                maxLength={400}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything — e.g. '20k views par kitna payout milta hai?' or 'How do brands launch?'"
              />
              <button type="submit" className="ed-btn ed-btn-yellow" disabled={!input.trim()}>
                <span>Ask</span>
                <Send size={14} aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
