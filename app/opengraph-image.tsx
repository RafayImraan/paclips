import { ImageResponse } from "next/og";

export const alt = "PACLIPS — Paid short-form creator campaigns";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#0b0e14",
          color: "#ffffff",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid rgba(255,255,255,0.14)",
            paddingBottom: 24,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", fontSize: 34, fontWeight: 900, letterSpacing: -1.5 }}>
            <span
              style={{
                display: "flex",
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
                marginRight: 14,
                borderRadius: 13,
                background: "linear-gradient(145deg, #4e77ff, #1546ff 65%, #0b32c4)",
                color: "#f7c600",
                fontSize: 22,
                boxShadow: "5px 5px 0 rgba(9,46,199,.5)",
              }}
            >
              ▶
            </span>
            <span>pa</span>
            <span style={{ color: "#1546ff" }}>clips</span>
          </div>
          <span
            style={{
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: 3,
              color: "#f7c600",
              textTransform: "uppercase",
            }}
          >
            PAKISTAN CREATOR CAMPAIGNS
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 88,
              fontWeight: 900,
              letterSpacing: -4,
              lineHeight: 0.92,
              textTransform: "uppercase",
            }}
          >
            <span>CLIP IT. POST IT.</span>
            <span style={{ color: "#f7c600" }}>GET PAID.</span>
          </div>
          <p style={{ fontSize: 24, color: "rgba(255,255,255,0.74)", maxWidth: 820, marginTop: 18 }}>
            Campaigns, clear review stages, and creator rewards built for Pakistan.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.14)",
            paddingTop: 22,
            fontSize: 18,
            color: "rgba(255,255,255,0.68)",
          }}
        >
          <span>CAMPAIGN-SPECIFIC TERMS · HUMAN REVIEW</span>
          <span style={{ color: "#f7c600", fontWeight: 800 }}>IG · TIKTOK · YOUTUBE</span>
        </div>
      </div>
    ),
    size,
  );
}
