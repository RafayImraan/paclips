export type CuratedCampaignEntry = {
  brandName: string;
  brandSlug: string;
  slug: string;
  title: string;
  category: string;
  platforms: ("TIKTOK" | "INSTAGRAM" | "YOUTUBE")[];
  languages: string[];
  regions: string[];
  payPer1kCents: number;
  prizePoolCents: number;
  thumbnail: string;
  brief: string;
};

const doRules = [
  "Use original footage and approved campaign assets",
  "Disclose the paid partnership clearly",
  "Keep names, titles, and claims accurate",
];

const dontRules = [
  "Make unsupported product or earnings claims",
  "Use copyrighted music or footage without permission",
  "Submit the same clip from more than one account",
];

export const curatedCampaignRules = { do: doRules, dont: dontRules };

export const curatedCampaignPostingInstructions = "Publish the approved clip on a listed platform, then submit its public URL. Views are counted from submission time, and 20,000 eligible views are required to qualify for the final leaderboard.";

export const curatedCampaigns = [
  {
    brandName: "ClipLaunch",
    brandSlug: "cliplaunch",
    slug: "cliplaunch-chainsfr-clipping",
    title: "ChainsFR: Como Se Dice Clipping",
    category: "Music",
    platforms: ["TIKTOK", "INSTAGRAM", "YOUTUBE"],
    languages: ["French", "English"],
    regions: ["Global"],
    payPer1kCents: 50,
    prizePoolCents: 2_000_000,
    thumbnail: "/images/campaign-2.svg",
    brief: "Create original short-form clips from the approved ChainsFR reference material. Add your own hook, keep the artist and track names accurate, and disclose the paid partnership.",
  },
  {
    brandName: "Artist Influence",
    brandSlug: "artist-influence",
    slug: "artist-influence-samsung-sea-clipping",
    title: "SAMSUNG - SEA (PH/TH/VN/ID/SG/MY)",
    category: "Technology",
    platforms: ["TIKTOK", "YOUTUBE"],
    languages: ["English"],
    regions: ["Philippines", "Thailand", "Vietnam", "Indonesia", "Singapore", "Malaysia"],
    payPer1kCents: 100,
    prizePoolCents: 3_000_000,
    thumbnail: "/images/campaign-10.svg",
    brief: "Create original short-form clips for the approved Samsung SEA campaign assets. Keep device claims factual, show the product naturally, and disclose the paid partnership.",
  },
  {
    brandName: "TriplePlay",
    brandSlug: "tripleplay",
    slug: "tripleplay-campus-drivers-clipping",
    title: "Campus Drivers",
    category: "Entertainment",
    platforms: ["TIKTOK", "INSTAGRAM", "YOUTUBE"],
    languages: ["English"],
    regions: ["Global"],
    payPer1kCents: 75,
    prizePoolCents: 4_000_000,
    thumbnail: "/images/campaign-12.svg",
    brief: "Create original short-form clips around the approved Campus Drivers campaign theme. Use approved assets only, keep the story authentic, and disclose the paid partnership.",
  },
  {
    brandName: "Reach",
    brandSlug: "reach",
    slug: "reach-tjr-clipping",
    title: "TJR Clipping Campaign",
    category: "Streamer",
    platforms: ["TIKTOK", "INSTAGRAM", "YOUTUBE"],
    languages: ["English"],
    regions: ["Global"],
    payPer1kCents: 75,
    prizePoolCents: 6_000_000,
    thumbnail: "/images/campaign-3.svg",
    brief: "Create original short-form clips from the approved TJR campaign assets. Add a clear hook, keep claims accurate, and disclose the paid partnership.",
  },
  {
    brandName: "Yomi Denzel Clipping",
    brandSlug: "yomi-denzel-clipping",
    slug: "yomi-denzel-clipping-campagne-principale",
    title: "FR Yomi Denzel Campagne Principale",
    category: "Personal Brand",
    platforms: ["TIKTOK", "INSTAGRAM", "YOUTUBE"],
    languages: ["French"],
    regions: ["Global"],
    payPer1kCents: 70,
    prizePoolCents: 8_000_000,
    thumbnail: "/images/campaign-6.svg",
    brief: "Create original short-form clips for the approved Yomi Denzel campaign. Follow the French-language brief, use approved assets, and disclose the paid partnership.",
  },
] as const satisfies readonly CuratedCampaignEntry[];
