"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import styles from "./PexelsStockVideo.module.css";

const STOCK_VIDEO_URL = "https://videos.pexels.com/video-files/6878208/6878208-uhd_2732_1440_25fps.mp4";
const STOCK_SOURCE_URL = "https://www.pexels.com/video/a-man-talking-in-microphone-6878208/";

export function PexelsStockVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [activated, setActivated] = useState(false);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  const playStockClip = () => {
    const video = videoRef.current;
    if (!video) return;

    if (!activated) {
      video.src = STOCK_VIDEO_URL;
      video.controls = true;
      setActivated(true);
    }

    setLoading(true);
    setHasError(false);
    void video.play().catch(() => {
      setLoading(false);
      setHasError(true);
    });
  };

  return (
    <div className={styles.stockDemo}>
      <Image
        src="/images/campaigns/campus-drivers.jpg"
        alt=""
        fill
        sizes="(max-width: 800px) 100vw, 48vw"
        unoptimized
        className={styles.poster}
      />
      <video
        ref={videoRef}
        className={`${styles.video} ${ready ? styles.videoReady : ""}`}
        preload="none"
        playsInline
        controls={activated}
        aria-label="Pexels stock footage of a man speaking into a microphone"
        onCanPlay={() => setReady(true)}
        onPlaying={() => {
          setReady(true);
          setLoading(false);
          setHasError(false);
        }}
        onWaiting={() => setLoading(true)}
        onError={() => {
          setLoading(false);
          setHasError(true);
        }}
      />
      {(!activated || hasError) && (
        <button className={styles.playButton} type="button" onClick={playStockClip}>
          <span className={styles.playIcon} aria-hidden="true">▶</span>
          <span className={styles.buttonCopy}>
            <strong>{hasError ? "Try loading the clip again" : "Play real stock footage"}</strong>
            <small>{hasError ? "The Pexels video could not start" : "High-res clip · loads from Pexels only on click"}</small>
          </span>
        </button>
      )}
      {activated && loading && !hasError && (
        <span className={styles.loading} role="status">Loading stock clip…</span>
      )}
      <a className={styles.credit} href={STOCK_SOURCE_URL} target="_blank" rel="noreferrer noopener">
        Stock footage: cottonbro studio · Pexels
      </a>
    </div>
  );
}
