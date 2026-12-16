"use client";

import { useState } from "react";

export function MotionToggle() {
  const [paused, setPaused] = useState(false);

  function toggleMotion() {
    const next = !paused;
    document.documentElement.classList.toggle("motion-paused", next);
    setPaused(next);
  }

  return (
    <button
      className="motion-toggle"
      type="button"
      aria-label={paused ? "Resume brand marquee" : "Pause brand marquee"}
      title={paused ? "Resume brand marquee" : "Pause brand marquee"}
      aria-pressed={paused}
      onClick={toggleMotion}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        {paused ? (
          <path d="M8 5.7c0-.8.9-1.3 1.6-.8l9.2 6.3a1 1 0 0 1 0 1.6l-9.2 6.3c-.7.5-1.6 0-1.6-.8V5.7Z" />
        ) : (
          <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
        )}
      </svg>
    </button>
  );
}
