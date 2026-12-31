"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";

const CHAPTERS = [
  { num: "01", label: "Any Brand", note: "Consumer drops across food, tech & lifestyle", seek: 0 },
  { num: "02", label: "Reels & Shorts", note: "Creator-owned clips on IG, TikTok & YouTube", seek: 9 },
  { num: "03", label: "Payouts", note: "Meet the threshold shown on each funded brief", seek: 22 }
] as const;

/**
 * Compact, art-directed 2-column Cinema Showcase:
 * - Left: Native 16:9 bounded video frame (never swallows the whole viewport).
 * - Right: Interactive Editorial Chapter Rail + clickable scrubber + play/mute controls.
 */
export function HeroCinemaStage() {
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [activeChapter, setActiveChapter] = useState(0);
  const [timecode, setTimecode] = useState("00:00");

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.fromTo(
        frame,
        { scale: 0.97 },
        {
          scale: 1,
          ease: "none",
          immediateRender: false,
          scrollTrigger: {
            trigger: frame,
            start: "top 95%",
            end: "top 30%",
            scrub: 0.5,
          },
        },
      );
    }, frame);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onTime = () => {
      const t = video.currentTime;
      const d = video.duration || 60;
      setProgress((t / d) * 100);
      const mins = Math.floor(t / 60);
      const secs = Math.floor(t % 60);
      setTimecode(`${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`);
      if (t >= 22) setActiveChapter(2);
      else if (t >= 9) setActiveChapter(1);
      else setActiveChapter(0);
    };
    video.addEventListener("timeupdate", onTime);
    return () => video.removeEventListener("timeupdate", onTime);
  }, []);

  const seekChapter = (idx: number) => {
    const video = videoRef.current;
    setActiveChapter(idx);
    if (!video) return;
    video.currentTime = CHAPTERS[idx].seek;
    if (video.paused) {
      video.play().catch(() => {});
      setPlaying(true);
    }
  };

  const seekAtBar = (e: React.MouseEvent<HTMLDivElement>) => {
    const video = videoRef.current;
    const bar = barRef.current;
    if (!video || !bar || !video.duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    video.currentTime = ratio * video.duration;
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
      setPlaying(true);
    } else {
      video.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  const pct = Math.min(100, Math.max(2, progress));

  return (
    <div className="ed-cinema-band">
      <div className="ed-wrap">
        <div className="ed-cinema-split">
          {/* Left: Compact Native 16:9 Framed Video */}
          <div
            ref={frameRef}
            className="ed-cinema-frame"
            onClick={togglePlay}
            role="button"
            tabIndex={0}
            aria-label={playing ? "Pause reel" : "Play reel"}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                togglePlay();
              }
            }}
          >
            <video
              ref={videoRef}
              className="ed-cinema-video"
              src="/videos/hero-reel-web.mp4"
              poster="/images/paclips-creator-3d.svg"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
            />
          </div>

          {/* Right: Editorial Chapter Deck & Controls */}
          <div className="ed-cinema-deck">
            <div className="ed-cinema-deck-head">
              <span className="ed-label" style={{ color: "var(--yellow)" }}>
                PLATFORM REEL · 01:00
              </span>
              <div className="ed-cinema-actions">
                <button
                  type="button"
                  className="ed-cinema-play"
                  onClick={toggleMute}
                  aria-label={muted ? "Unmute reel" : "Mute reel"}
                  title={muted ? "Unmute" : "Mute"}
                >
                  {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                </button>
                <button
                  type="button"
                  className="ed-cinema-play"
                  onClick={togglePlay}
                  aria-label={playing ? "Pause reel" : "Play reel"}
                >
                  {playing ? <Pause size={13} /> : <Play size={13} />}
                  <span className="mono">{timecode}</span>
                </button>
              </div>
            </div>

            <div className="ed-cinema-rail" role="tablist" aria-label="Reel chapters">
              {CHAPTERS.map((ch, idx) => (
                <button
                  key={ch.num}
                  type="button"
                  role="tab"
                  aria-selected={activeChapter === idx}
                  className={`ed-rail-chapter${activeChapter === idx ? " is-active" : ""}`}
                  onClick={() => seekChapter(idx)}
                >
                  <span className="mono ed-rail-num">{ch.num}</span>
                  <div>
                    <strong>{ch.label}</strong>
                    <small>{ch.note}</small>
                  </div>
                </button>
              ))}
            </div>

            <div className="ed-cinema-scrub-wrap">
              <div
                ref={barRef}
                className="ed-cinema-scrubber"
                onClick={seekAtBar}
                role="slider"
                aria-label="Seek video timeline"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress)}
                tabIndex={0}
              >
                <span style={{ width: `${pct}%` }} />
                <i className="ed-scrubber-head" style={{ left: `${pct}%` }} aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
