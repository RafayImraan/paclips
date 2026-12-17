import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PACLIPS — Paid Short-Form Creator Campaigns",
    short_name: "PACLIPS",
    description:
      "Funded short-form clipping and UGC campaigns in Pakistan. Campaign fees and payout terms are shown on each brief.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f2ec",
    theme_color: "#0b0e14",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
