"use client";

import { useState } from "react";

const CHAPTERS = [
  {
    num: "01",
    title: "Read the brief before you cut",
    body: "Every campaign lists its source footage, Do/Don't rules, eligible platforms, and funded PKR prize pool upfront. Join only the briefs that fit your feed.",
    image: "/images/campaigns/karachi-roast.jpg",
    alt: "Karachi Roast commercial editorial visual",
    specs: [
      { k: "Prize pools", v: "PKR 20K–80K" },
      { k: "Access", v: "Open / Applied" },
      { k: "Lock-in", v: "None" },
    ],
  },
  {
    num: "02",
    title: "Post natively on your own accounts",
    body: "Publish your cut directly on Instagram Reels, TikTok, or YouTube Shorts. Paste the live link on PACLIPS—human QA verifies it against the brief in 28–48 hours.",
    image: "/images/campaigns/campus-drivers.jpg",
    alt: "Podcast recording studio visual",
    specs: [
      { k: "Channels", v: "IG · TT · YT" },
      { k: "QA review", v: "28–48 hours" },
      { k: "Ownership", v: "100% yours" },
    ],
  },
  {
    num: "03",
    title: "Pass 20,000 views and split the pool",
    body: "Approved clips crossing 20,000 eligible views qualify for the campaign pool. Follow your live rank and receive your proportional PKR payout after close.",
    image: "/images/campaigns/velocity-run.jpg",
    alt: "Night street sprint visual",
    specs: [
      { k: "Threshold", v: "20,000 views" },
      { k: "Split model", v: "Proportional" },
      { k: "Settlement", v: "Post-close audit" },
    ],
  },
] as const;

export function ProcessStudio() {
  const [active, setActive] = useState(0);
  const current = CHAPTERS[active];

  return (
    <section className="ed-obsidian-band" id="how-it-works">
      <div className="ed-wrap">
        <div className="ed-obsidian-head">
          <div>
            <span className="ed-label" style={{ color: "var(--yellow)" }}>
              HOW IT RUNS
            </span>
            <h2>
              Three steps. <span className="serif-italic" style={{ color: "var(--yellow)" }}>No agency bloat.</span>
            </h2>
          </div>
          <span className="mono" style={{ fontSize: 12, color: "rgba(255,255,255,0.55)" }}>
            0{active + 1} / 03
          </span>
        </div>

        <div className="ed-process-grid">
          <div className="ed-process-steps" role="tablist" aria-label="Campaign workflow">
            {CHAPTERS.map((step, idx) => (
              <button
                key={step.num}
                type="button"
                role="tab"
                aria-selected={active === idx}
                className={`ed-process-item${active === idx ? " is-active" : ""}`}
                onClick={() => setActive(idx)}
              >
                <span className="ed-process-num">{step.num}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </button>
            ))}
          </div>

          <div className="ed-process-stage" key={current.num}>
            <div className="ed-process-photo ed-wipe-in">
              <img src={current.image} alt={current.alt} />
            </div>
            <div className="ed-process-specs ed-spec-in">
              {current.specs.map((spec) => (
                <div key={spec.k}>
                  <small>{spec.k}</small>
                  <strong>{spec.v}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
