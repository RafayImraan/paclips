"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";

const LAUNCH_DATE = new Date("2027-01-01T00:00:00").getTime();

type Countdown = { days: number; hours: number; minutes: number; seconds: number };

const ZERO: Countdown = { days: 0, hours: 0, minutes: 0, seconds: 0 };

function countdown(): Countdown {
  const diff = LAUNCH_DATE - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) return ZERO;
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

export default function LaunchOverlay() {
  const [time, setTime] = useState<Countdown>(ZERO);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const tick = () => {
      setTime(countdown());
      setStarted(true);
    };
    const initial = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(initial);
      clearInterval(id);
    };
  }, []);

  const { days, hours, minutes, seconds } = time;
  const launched = started && days === 0 && hours === 0 && minutes === 0 && seconds === 0;

  return (
    <div
      className="fixed inset-0 z-[9999] bg-[#f4f2ec] flex flex-col items-center justify-center overflow-y-auto"
      aria-label="PACLIPS launch countdown"
    >
      <div className="relative w-full max-w-[900px] min-h-[min(600px,100dvh)] flex flex-col items-center justify-center overflow-hidden px-6 py-16">

        {/* Background glow blobs */}
        <div className="absolute top-0 left-1/4 w-[400px] h-[400px] bg-yellow-200/40 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-cyan-100/30 rounded-full blur-[140px] animate-pulse" style={{ animationDelay: "2s" }} />
        <div className="absolute top-1/3 right-0 w-[300px] h-[300px] bg-pink-100/20 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: "4s" }} />

        {/* Faint floating particles */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {[...Array(12)].map((_, i) => (
            <div
              key={i}
              className="absolute rounded-full bg-white/40 blur-sm"
              style={{
                left: `${10 + (i * 73) % 90}%`,
                top: `${10 + (i * 51) % 90}%`,
                width: `${4 + (i % 3)}px`,
                height: `${4 + (i % 3)}px`,
                animation: `launch-float ${6 + (i % 4)}s ease-in-out infinite alternate`,
                animationDelay: `${i * 0.8}s`,
              }}
            />
          ))}
        </div>

        {/* Main heading */}
        <div className="relative z-10 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-yellow-400/40 bg-yellow-50 text-yellow-800 text-xs font-semibold tracking-wider uppercase animate-bounce">
            Launching Soon
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-black tracking-tighter text-[#1a1a1a] leading-tight drop-shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
            PACLIPS — A New Era Unfolds<span className="text-yellow-500"> on 01.01.2027.</span>
          </h1>

          <div className="relative flex items-center justify-center gap-3 sm:gap-4 text-3xl sm:text-4xl md:text-5xl font-mono text-[#1a1a1a] tabular-nums mt-8">
            <TimeUnit value={days} label="DAYS" />
            <div className="text-yellow-500 animate-pulse">:</div>
            <TimeUnit value={hours} label="HRS" />
            <div className="text-yellow-500 animate-pulse">:</div>
            <TimeUnit value={minutes} label="MIN" />
            <div className="text-yellow-500 animate-pulse">:</div>
            <TimeUnit value={seconds} label="SEC" />
          </div>

          <p className="mt-6 text-base sm:text-lg text-[#4a4a4a] max-w-xs mx-auto launch-fade-up">
            The creator clipping marketplace arrives January 1st, 2027.
          </p>

          {!launched && (
            <button className="mt-10 inline-flex items-center gap-2 px-8 py-3 bg-[#1a1a1a] text-white rounded-full font-bold hover:bg-yellow-500 hover:text-[#1a1a1a] transition-all transform hover:scale-[1.02] shadow-[0_10px_30px_rgba(0,0,0,0.12)]">
              Get Ready <ArrowRight size={18} strokeWidth={2.5} />
            </button>
          )}
        </div>

        {/* Decorative lines */}
        <div className="hidden sm:block absolute left-10 top-1/2 w-[60px] h-[1px] bg-[#1a1a1a]/30" />
        <div className="hidden sm:block absolute right-10 top-1/2 w-[60px] h-[1px] bg-[#1a1a1a]/30" />
      </div>

      {/* Bottom hint */}
      <div className="absolute bottom-8 sm:bottom-10 text-[#666] text-xs sm:text-sm tracking-widest uppercase animate-pulse text-center px-4">
        PACLIPS • Clip it. Post it. Get Paid.
      </div>
    </div>
  );
}

function TimeUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center space-y-1">
      <span
        suppressHydrationWarning
        className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#1a1a1a]"
      >
        {String(value).padStart(2, "0")}
      </span>
      <span className="text-xs font-medium text-[#666] tracking-wider">{label}</span>
    </div>
  );
}
