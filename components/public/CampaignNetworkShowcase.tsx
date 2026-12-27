import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PexelsStockVideo } from "./PexelsStockVideo";
import styles from "./CampaignNetworkShowcase.module.css";

// Outline simplified from Natural Earth 1:110m country boundaries (CC0); markers are illustrative, not live creator locations.
const PAKISTAN_OUTLINE = "M 28.1 172.2 L 58.1 182.8 L 76 179.7 L 86.7 182.3 L 90.4 177.8 L 102.8 179.6 L 126.1 170.9 L 126.7 153.2 L 136.7 141.4 L 150 141.4 L 152 135.6 L 165.7 132.9 L 172.3 134.8 L 179.3 129 L 178.3 116.5 L 185.9 103.9 L 197.3 98.6 L 190.3 84.8 L 207.3 85.5 L 212.3 78 L 211.5 70 L 220.4 61.2 L 218.4 50.9 L 214.1 42.1 L 224.6 33 L 243.8 28.6 L 264.4 26.2 L 273.5 22.3 L 283.9 20 L 297.1 29.7 L 302.4 45.7 L 331.9 54.1 L 314.6 71.7 L 294.6 74.7 L 267.5 69.7 L 258.7 78.6 L 265 96.9 L 271.3 111 L 285.7 121.3 L 270.4 133.3 L 270.7 148.2 L 253.3 169.1 L 242.1 190.2 L 223.4 212.1 L 202.6 210.5 L 182.8 232.3 L 194.6 241.7 L 196.6 257.7 L 206.7 268.3 L 210.2 286.2 L 170.8 286.1 L 158.9 300 L 145.8 294.7 L 140.4 279.8 L 126.6 263.9 L 93.6 267.8 L 64.5 268.2 L 39.3 271.1 L 46 246.9 L 71.8 236.2 L 70.4 226.6 L 61.8 223.2 L 61.3 204.8 L 44.2 195.7 L 37 183.1 Z";

const CLIPPERS = [
  { id: "01", platform: "TIKTOK", page: "Independent clipper" },
  { id: "02", platform: "REELS", page: "Independent clipper" },
  { id: "03", platform: "SHORTS", page: "Independent clipper" },
];

const OUTPUT_POSITIONS = ["35% center", "55% center", "72% center"];

export function CampaignNetworkShowcase() {
  return (
    <section className={styles.section} aria-labelledby="campaign-network-title">
      <div className="ed-wrap">
        <div className={styles.sectionHeader}>
          <div>
            <span className="ed-label">CREATOR NETWORK · ILLUSTRATIVE</span>
            <h2 id="campaign-network-title" className={styles.title}>One brief.<br /><span className="serif-italic">Many creator-made edits.</span></h2>
          </div>
          <p className={styles.intro}>A campaign can bring independent creators into the same brief. Each person edits locally, posts from their own account, and submits a public URL for human review.</p>
        </div>

        <div className={styles.networkGrid}>
          <article className={styles.mapCard}>
            <div className={styles.cardHeader}><span>PAKISTAN · NETWORK MAP</span><span>ILLUSTRATIVE</span></div>
            <svg className={styles.mapSvg} viewBox="0 0 360 320" role="img" aria-labelledby="network-map-title network-map-desc">
              <title id="network-map-title">Illustrative Pakistan creator-network map</title>
              <desc id="network-map-desc">A decorative country outline with abstract network paths. Markers do not represent live creator locations or counts.</desc>
              <defs>
                <linearGradient id="paclips-map-fill" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#223a8d" />
                  <stop offset="1" stopColor="#1546ff" />
                </linearGradient>
                <clipPath id="paclips-map-clip"><path d={PAKISTAN_OUTLINE} /></clipPath>
              </defs>
              <path d={PAKISTAN_OUTLINE} fill="url(#paclips-map-fill)" stroke="rgba(165,190,255,.9)" strokeWidth="2" />
              <g className={styles.mapNetwork} clipPath="url(#paclips-map-clip)" aria-hidden="true">
                <path d="M104 245 C133 221 143 200 177 189 S220 152 254 123" />
                <path d="M104 245 C142 224 182 226 221 193 S252 148 290 126" />
                <path d="M104 245 C143 215 154 170 190 155 S231 109 266 80" />
                <path d="M144 202 C176 209 196 186 221 193" />
                <path d="M177 189 C190 168 207 156 231 151" />
                <circle className={styles.nodeHalo} cx="104" cy="245" r="6" />
                <circle className={styles.nodeHalo} cx="144" cy="202" r="6" />
                <circle className={styles.nodeHalo} cx="177" cy="189" r="6" />
                <circle className={styles.nodeHalo} cx="221" cy="193" r="6" />
                <circle className={styles.nodeHalo} cx="231" cy="151" r="6" />
                <circle className={styles.nodeHalo} cx="254" cy="123" r="6" />
                <circle className={styles.nodeHalo} cx="266" cy="80" r="6" />
                <circle cx="104" cy="245" r="5" />
                <circle cx="144" cy="202" r="4" />
                <circle cx="177" cy="189" r="4" />
                <circle cx="221" cy="193" r="4" />
                <circle cx="231" cy="151" r="4" />
                <circle cx="254" cy="123" r="4" />
                <circle cx="266" cy="80" r="4" />
              </g>
            </svg>
            <p className={styles.mapFootnote}>Illustrative geography only—not live creator locations or coverage counts.</p>
          </article>

          <article className={styles.flowCard}>
            <div className={styles.cardHeader}><span>ONE AUTHORIZED BRIEF</span><span>INDEPENDENT CREATORS</span></div>
            <div className={styles.flowLayout}>
              <div className={styles.sourceCard}>
                <span className={styles.sourceIcon} aria-hidden="true">▶</span>
                <small>CAMPAIGN SOURCE</small>
                <strong>Approved brief<br />&amp; assets</strong>
                <span className={styles.sourceCaption}>Use only material cleared for the campaign.</span>
              </div>
              <svg className={styles.flowLines} viewBox="0 0 180 270" aria-hidden="true">
                <path d="M4 135 C68 135 76 44 174 44" />
                <path d="M4 135 C66 135 88 135 174 135" />
                <path d="M4 135 C68 135 76 226 174 226" />
                <circle cx="4" cy="135" r="4" />
                <circle cx="174" cy="44" r="4" />
                <circle cx="174" cy="135" r="4" />
                <circle cx="174" cy="226" r="4" />
              </svg>
              <div className={styles.clipperList}>
                {CLIPPERS.map((clipper) => (
                  <div className={styles.clipperCard} key={clipper.id}>
                    <span className={styles.clipperNumber}>{clipper.id}</span>
                    <span className={styles.clipperCopy}><strong>{clipper.page}</strong><small>Edits and posts independently</small></span>
                    <span className={styles.platformTag}>{clipper.platform}</span>
                  </div>
                ))}
              </div>
            </div>
            <p className={styles.flowFootnote}>PACLIPS does not auto-post. Creators publish natively and submit their public URLs.</p>
          </article>
        </div>

        <article className={styles.editDemo} aria-labelledby="clip-demo-title">
          <div className={styles.demoHeader}>
            <div><span className="ed-label">STOCK CLIP · ILLUSTRATIVE CROPPING</span><h3 id="clip-demo-title">Landscape footage.<br /><span className="serif-italic">Vertical framing.</span></h3></div>
            <Link href="/studio" className="ed-text-link">Explore PACLIPS Studio <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
          <div className={styles.demoGrid}>
            <figure className={styles.sourceFrame}>
              <PexelsStockVideo />
              <span className={styles.sourceFrameLabel}>PEXELS STOCK FOOTAGE · DEMO</span>
              <span className={styles.cropWindow} aria-hidden="true" />
            </figure>
            <div className={styles.demoArrow} aria-hidden="true"><span>REFRAME</span><ArrowRight /></div>
            <div className={styles.outputClips}>
              {CLIPPERS.map((clipper, index) => (
                <figure className={styles.outputClip} key={clipper.id}>
                  <div className={styles.outputImage}>
                    <Image src="/images/campaigns/campus-drivers.jpg" alt="" fill sizes="(max-width: 800px) 29vw, 18vw" style={{ objectPosition: OUTPUT_POSITIONS[index] }} unoptimized />
                  </div>
                  <figcaption><strong>{clipper.platform}</strong><small>Example crop · creator-made edit</small></figcaption>
                </figure>
              ))}
            </div>
          </div>
          <p className={styles.demoFootnote}>The Pexels stock clip is illustrative, not a PACLIPS campaign asset. The vertical cards are still-image crop examples—not frames from this clip or Studio exports. Creators make edits locally.</p>
        </article>
      </div>
    </section>
  );
}
