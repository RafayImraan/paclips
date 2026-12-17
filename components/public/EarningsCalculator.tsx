"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { formatPkr } from "@/lib/money";

type EarningsCalculatorProps = {
  prizePoolMin: number;
  prizePoolMax: number;
  entryViews: number;
};

const POOL_PRESETS = [2_000_000, 4_000_000, 6_000_000, 8_000_000] as const;
const VIEW_PRESETS = [20_000, 50_000, 100_000, 200_000] as const;

export function EarningsCalculator({ prizePoolMin, prizePoolMax, entryViews }: EarningsCalculatorProps) {
  const [poolCents, setPoolCents] = useState(6_000_000);
  const [yourViews, setYourViews] = useState(60_000);
  const [totalQualifiedViews, setTotalQualifiedViews] = useState(300_000);

  const safeTotalViews = Math.max(yourViews, totalQualifiedViews);

  const { sharePct, estimatedCents } = useMemo(() => {
    if (yourViews < entryViews) return { sharePct: 0, estimatedCents: 0 };
    const ratio = yourViews / safeTotalViews;
    return {
      sharePct: ratio * 100,
      estimatedCents: Math.round(poolCents * ratio),
    };
  }, [entryViews, poolCents, safeTotalViews, yourViews]);

  // Smooth GSAP Odometer rolling digits for PKR readout & percentage
  const tweenState = useRef({ cents: estimatedCents, pct: sharePct });
  const [displayCents, setDisplayCents] = useState(estimatedCents);
  const [displayPct, setDisplayPct] = useState(sharePct);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      const frame = window.requestAnimationFrame(() => {
        setDisplayCents(estimatedCents);
        setDisplayPct(sharePct);
      });
      tweenState.current = { cents: estimatedCents, pct: sharePct };
      return () => window.cancelAnimationFrame(frame);
    }
    const tween = gsap.to(tweenState.current, {
      cents: estimatedCents,
      pct: sharePct,
      duration: 0.42,
      ease: "power3.out",
      onUpdate: () => {
        setDisplayCents(Math.round(tweenState.current.cents));
        setDisplayPct(tweenState.current.pct);
      },
    });
    return () => {
      tween.kill();
    };
  }, [estimatedCents, sharePct]);

  return (
    <section className="ed-section ed-section-bordered" id="calculator">
      <div className="ed-wrap">
        <div className="ed-section-bar">
          <div>
            <span className="ed-label">PAYOUT MATH</span>
            <h2>
              Check the split <span className="serif-italic" style={{ color: "var(--cobalt)" }}>before you post.</span>
            </h2>
          </div>
          <p style={{ maxWidth: "40ch", fontSize: 15, color: "var(--ink-2)" }}>
            Pools split proportionally by verified views among creators above {entryViews.toLocaleString()} views. Estimate is before any creator fee listed on that campaign brief.
          </p>
        </div>

        <div className="ed-ledger-grid">
          <div className="ed-ledger-controls">
            <div className="ed-slider-block">
              <div className="ed-slider-head">
                <label htmlFor="calc-pool">Campaign prize pool</label>
                <output htmlFor="calc-pool">{formatPkr(poolCents)}</output>
              </div>
              <input
                id="calc-pool"
                type="range"
                className="ed-range"
                min={prizePoolMin}
                max={prizePoolMax}
                step={500_000}
                value={poolCents}
                onChange={(e) => setPoolCents(Number(e.target.value))}
              />
              <div className="ed-quick-chips" role="group" aria-label="Prize pool presets">
                {POOL_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`ed-quick-chip${poolCents === p ? " is-active" : ""}`}
                    onClick={() => setPoolCents(p)}
                  >
                    PKR {(p / 100_000).toFixed(0)}K
                  </button>
                ))}
              </div>
            </div>

            <div className="ed-slider-block">
              <div className="ed-slider-head">
                <label htmlFor="calc-views">Your approved eligible views</label>
                <output htmlFor="calc-views">{yourViews.toLocaleString()}</output>
              </div>
              <input
                id="calc-views"
                type="range"
                className="ed-range"
                min={entryViews}
                max={250_000}
                step={5_000}
                value={yourViews}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setYourViews(next);
                  if (next > totalQualifiedViews) setTotalQualifiedViews(next);
                }}
              />
              <div className="ed-quick-chips" role="group" aria-label="View presets">
                {VIEW_PRESETS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`ed-quick-chip${yourViews === v ? " is-active" : ""}`}
                    onClick={() => {
                      setYourViews(v);
                      if (v > totalQualifiedViews) setTotalQualifiedViews(v);
                    }}
                  >
                    {v / 1000}K
                  </button>
                ))}
              </div>
            </div>

            <div className="ed-slider-block" style={{ borderBottom: 0, paddingBottom: 0 }}>
              <div className="ed-slider-head">
                <label htmlFor="calc-total">Total qualified views (all creators)</label>
                <output htmlFor="calc-total">{safeTotalViews.toLocaleString()}</output>
              </div>
              <input
                id="calc-total"
                type="range"
                className="ed-range"
                min={Math.max(entryViews, yourViews)}
                max={1_000_000}
                step={10_000}
                value={safeTotalViews}
                onChange={(e) => setTotalQualifiedViews(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="ed-ledger-receipt">
            <div>
              <span className="ed-label">ESTIMATED SHARE</span>
              <div className="ed-receipt-figure" style={{ marginTop: 10 }} aria-live="polite">
                {formatPkr(displayCents)}
              </div>
            </div>

            <div
              className="ed-receipt-bar"
              role="progressbar"
              aria-label="Your share of the prize pool"
              aria-valuenow={Math.round(sharePct)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${Math.max(2, Math.min(100, sharePct))}%` }} />
            </div>

            <div className="ed-receipt-rows">
              <div className="ed-receipt-row">
                <span>Formula</span>
                <strong>
                  {yourViews.toLocaleString()} ÷ {safeTotalViews.toLocaleString()}
                </strong>
              </div>
              <div className="ed-receipt-row">
                <span>Your pool share</span>
                <strong style={{ color: "var(--cobalt)" }}>{displayPct.toFixed(1)}%</strong>
              </div>
              <div className="ed-receipt-row">
                <span>Minimum to qualify</span>
                <strong>{entryViews.toLocaleString()} views</strong>
              </div>
            </div>

            <p style={{ fontSize: 12.5, color: "var(--ink-muted)", lineHeight: 1.55 }}>
              Estimate only, before campaign-specific creator fees. Actual payouts depend on QA-approved views, confirmed funding, and final rankings at close.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
