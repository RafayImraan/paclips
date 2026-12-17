"use client";

import { useState } from "react";
import Image from "next/image";

const CHAPTERS = [
  {
    num: "01",
    title: "Read the brief before you cut",
    body: "Every funded campaign shows its brief, eligible platforms, creator fee, and any supplied source assets before you join. Choose a brief that fits your feed.",
    image: "/images/campaigns/karachi-roast.jpg",
    alt: "Karachi Roast commercial editorial visual",
    specs: [
      { k: "Pool terms", v: "Per funded brief" },
      { k: "Creator fee", v: "Shown upfront" },
      { k: "Lock-in", v: "None" },
    ],
  },
  {
    num: "02",
    title: "Post natively on your own accounts",
    body: "Publish natively on a platform allowed by the brief, then submit the public link. Reviews follow the campaign's selected review mode and stated review window.",
    image: "/images/campaigns/campus-drivers.jpg",
    alt: "Podcast recording studio visual",
    specs: [
      { k: "Channels", v: "IG · TT · YT" },
      { k: "Review", v: "Per campaign" },
      { k: "Ownership", v: "100% yours" },
    ],
  },
  {
    num: "03",
    title: "Meet the brief's view threshold",
    body: "Approved posts qualify only after reaching the threshold shown on that campaign. View snapshots may be provider-checked or manually recorded with evidence; payout follows closeout and final funding checks.",
    image: "/images/campaigns/velocity-run.jpg",
    alt: "Night street sprint visual",
    specs: [
      { k: "Threshold", v: "Per campaign brief" },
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
              <Image src={current.image} alt={current.alt} width={1200} height={750} sizes="(max-width: 900px) 100vw, 50vw" unoptimized />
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
