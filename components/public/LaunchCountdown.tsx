"use client";

import { useEffect, useState } from "react";

// Midnight at the start of January 1, 2027 in Pakistan Standard Time (UTC+5).
const LAUNCH_AT = Date.UTC(2026, 11, 31, 19, 0, 0);
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function twoDigits(value: number) {
  return String(value).padStart(2, "0");
}

export function LaunchCountdown() {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const interval = window.setInterval(update, SECOND);
    return () => window.clearInterval(interval);
  }, []);

  const remaining = now === null ? null : Math.max(0, LAUNCH_AT - now);
  const units = [
    { label: "Days", value: remaining === null ? "--" : twoDigits(Math.floor(remaining / DAY)) },
    { label: "Hours", value: remaining === null ? "--" : twoDigits(Math.floor((remaining % DAY) / HOUR)) },
    { label: "Minutes", value: remaining === null ? "--" : twoDigits(Math.floor((remaining % HOUR) / MINUTE)) },
    { label: "Seconds", value: remaining === null ? "--" : twoDigits(Math.floor((remaining % MINUTE) / SECOND)) },
  ];

  return (
    <div className="launch-countdown" role="timer" aria-live="off" aria-label="Countdown to January 1, 2027 at midnight Pakistan Standard Time">
      <span className="launch-countdown-kicker">THE COUNTDOWN · PKT</span>
      <div className="launch-countdown-grid">
        {units.map((unit) => (
          <div className="launch-countdown-unit" key={unit.label}>
            <span className="launch-countdown-value" key={`${unit.label}-${unit.value}`}>{unit.value}</span>
            <small>{unit.label}</small>
          </div>
        ))}
      </div>
      <span className="launch-countdown-note">01 JANUARY 2027 · 00:00 PKT</span>
    </div>
  );
}
