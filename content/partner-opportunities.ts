export type ExternalOpportunity = {
  id: string;
  platformName: string;
  brand: string;
  title: string;
  type: "CLIPPING" | "UGC" | "MUSIC";
  rateLabel: string;
  budgetLabel: string;
  platforms: readonly string[];
  audienceNote: string;
  /** Replace with your affiliate/referral link once approved to earn commissions */
  externalUrl: string;
  checkedDate: string;
};

export type CreatorToolPartner = {
  id: string;
  name: string;
  category: string;
  summary: string;
  perk: string;
  /** Replace with your personal affiliate tracking URL (OpusClip, Submagic, ElevenLabs, Hostinger) */
  partnerUrl: string;
};

/**
 * Transparent External Partner Opportunities (Verified December 2026).
 * Clearly labeled as EXTERNAL — payouts, QA, and eligibility are handled directly
 * by each external platform, never by PACLIPS. Edit this list anytime to add/remove drops
 * or swap in your own partner referral links.
 */
export const externalOpportunities: readonly ExternalOpportunity[] = [
  {
    id: "ext-coreboys-gentle-monster",
    platformName: "Content Rewards · Clip Farm",
    brand: "CoreBoys × Gentle Monster",
    title: "Gentle Monster Intelligent Eyewear Live Clips",
    type: "CLIPPING",
    rateLabel: "$1.25 / 1K views",
    budgetLabel: "$80,000 pool",
    platforms: ["TT", "IG", "YT", "X"],
    audienceNote: "Global views · Up to $750 cap per clip",
    externalUrl: "https://contentrewards.com/c/campaigns/a653485c-cee6-491f-92ea-9dd089eb3de9",
    checkedDate: "Dec 2026",
  },
  {
    id: "ext-dune-awakening",
    platformName: "Content Rewards · Clip Farm",
    brand: "Dune: Awakening",
    title: "Dune: Awakening Wave 2 — Best Moments",
    type: "CLIPPING",
    rateLabel: "$1.50 / 1K views",
    budgetLabel: "$22,400 pool",
    platforms: ["IG", "TT", "YT"],
    audienceNote: "Gaming & sci-fi edits · Up to $300 cap per clip",
    externalUrl: "https://contentrewards.com/c/campaigns/2f60ac08-22f0-4143-ac1d-6c63083eb2d0",
    checkedDate: "Dec 2026",
  },
  {
    id: "ext-makerai-agent",
    platformName: "Content Rewards · MakerAI",
    brand: "MakerAI & AIM Agent",
    title: "AI Builder & Agent Clipping Campaign",
    type: "CLIPPING",
    rateLabel: "$2.00 / 1K views",
    budgetLabel: "Up to $100 / clip",
    platforms: ["TT", "IG", "YT"],
    audienceNote: "Tier-1 audience (US/UK/CA/UAE) · Affiliate stackable",
    externalUrl: "https://contentrewards.com/c/campaigns/db21e3fb-bf80-472f-8eb5-281c564f48a1",
    checkedDate: "Dec 2026",
  },
  {
    id: "ext-humm-music",
    platformName: "Content Rewards · Humm",
    brand: "Cesaria Evora Remix",
    title: "Bia Lulucha Sound — TikTok Clipping",
    type: "MUSIC",
    rateLabel: "$1.20 / 1K views",
    budgetLabel: "$1,300 pool",
    platforms: ["TT"],
    audienceNote: "English & French clips · No creator fee stated",
    externalUrl: "https://contentrewards.com/c/campaigns/b56c3725-139e-4eb7-9db7-6afac534cfb5",
    checkedDate: "Dec 2026",
  },
  {
    id: "ext-vyro-hub",
    platformName: "Vyro Marketplace",
    brand: "Vyro Global Board",
    title: "MrBeast, Mark Rober & Global Creator Drops",
    type: "CLIPPING",
    rateLabel: "$1–$3 / 1K views",
    budgetLabel: "Multiple pools",
    platforms: ["TT", "IG", "YT"],
    audienceNote: "Direct platform tracking · $10 min payout",
    externalUrl: "https://vyro.com",
    checkedDate: "Dec 2026",
  },
  {
    id: "ext-ssemble-hub",
    platformName: "Ssemble Clip Rewards",
    brand: "Ssemble Board",
    title: "Podcast & Brand Clipping Campaigns",
    type: "CLIPPING",
    rateLabel: "$0.35–$4 / 1K",
    budgetLabel: "180+ live briefs",
    platforms: ["TT", "IG", "YT"],
    audienceNote: "Free first clip per campaign · $10 min payout",
    externalUrl: "https://www.ssemble.com",
    checkedDate: "Dec 2026",
  },
];

/**
 * Monetizable Editor Toolkit (Swap partnerUrl with your approved affiliate links).
 */
export const creatorToolPartners: readonly CreatorToolPartner[] = [
  {
    id: "tool-opusclip",
    name: "OpusClip",
    category: "AI Long-to-Short Clipping",
    summary: "Auto-find viral hooks from 1-hour podcasts and reframe to 9:16 in minutes.",
    perk: "Recommended for podcast clippers",
    partnerUrl: "https://www.opus.pro",
  },
  {
    id: "tool-submagic",
    name: "Submagic",
    category: "Kinetic Captions & B-Roll",
    summary: "High-retention animated subtitles, sound effects, and punch-in zooms built for Reels & Shorts.",
    perk: "Fastest 9:16 caption workflow",
    partnerUrl: "https://www.submagic.co",
  },
  {
    id: "tool-elevenlabs",
    name: "ElevenLabs",
    category: "Voiceover & Dubbing",
    summary: "Studio-grade English & Urdu/multilingual voiceovers and clean audio isolation.",
    perk: "Ideal for faceless & D2C edits",
    partnerUrl: "https://elevenlabs.io",
  },
];
