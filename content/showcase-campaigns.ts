import type { CampaignCardData } from "@/components/campaigns/CampaignCard";

export type ShowcaseCampaignDetail = CampaignCardData & {
  brief: string;
  languages: string[];
  regions: string[];
  rules: { do: string[]; dont: string[] };
  terms: string;
  leaderboard: Array<{
    rank: number;
    name: string;
    clips: number;
    eligibleViews: number;
    qualified: boolean;
    amountCents: number;
  }>;
};

/**
 * Fallback showcase catalog used when no live PostgreSQL database is connected.
 * Live Prisma records always take priority in production.
 */
export const showcaseCampaigns: ShowcaseCampaignDetail[] = [
  {
    id: "sc-karachi-roast",
    slug: "karachi-roast-iced-latte-launch",
    title: "Karachi Roast — Summer Iced Drop",
    type: "CLIPPING",
    paymentModel: "CPM",
    accessType: "OPEN",
    category: "Food & Beverage",
    platforms: ["INSTAGRAM", "TIKTOK", "YOUTUBE"],
    payPer1kCents: 180_00,
    budgetCents: 8_000_000,
    targetPrizePoolCents: 8_000_000,
    entryViewsThreshold: 20_000,
    spentCents: 2_960_000,
    thumbnail: "/images/campaigns/karachi-roast.jpg",
    endsAt: new Date("2027-01-25T23:59:59Z"),
    brand: { name: "Karachi Roast Co.", verified: true },
    _count: { members: 142 },
    languages: ["Urdu", "English"],
    regions: ["Pakistan"],
    brief:
      "Cut sharp 15–35s vertical clips from the Summer Iced Drop launch film and founder tastings. Open on the cold-pour sound design in the first 1.5 seconds and keep the limited tin visible.",
    rules: {
      do: [
        "Use approved raw footage from the source pack or pair with original reaction hooks",
        "Keep captions legible inside the 9:16 safe zone for Pakistani feeds",
        "Include the paid partnership disclosure and submit the live URL within 24 hours",
      ],
      dont: [
        "Do not use uncleared commercial audio tracks",
        "Do not invent discounts or claims absent from the brief",
        "Do not repost identical cuts across multiple accounts",
      ],
    },
    terms:
      "PKR 80,000 prize pool shared proportionally among QA-approved creators reaching 20,000+ eligible views before campaign close.",
    leaderboard: [
      { rank: 1, name: "@sana.clips", clips: 4, eligibleViews: 118_400, qualified: true, amountCents: 2_640_000 },
      { rank: 2, name: "@umer.edits", clips: 3, eligibleViews: 84_200, qualified: true, amountCents: 1_880_000 },
      { rank: 3, name: "@khi.reels", clips: 2, eligibleViews: 61_900, qualified: true, amountCents: 1_380_000 },
      { rank: 4, name: "@bilal.pov", clips: 2, eligibleViews: 37_500, qualified: true, amountCents: 840_000 },
    ],
  },
  {
    id: "sc-pulse-audio",
    slug: "pulse-anc-studio-earbuds",
    title: "Pulse ANC Pro — Desk & Commute Cuts",
    type: "UGC",
    paymentModel: "CPM",
    accessType: "OPEN",
    category: "Technology",
    platforms: ["TIKTOK", "INSTAGRAM", "YOUTUBE"],
    payPer1kCents: 160_00,
    budgetCents: 6_000_000,
    targetPrizePoolCents: 6_000_000,
    entryViewsThreshold: 20_000,
    spentCents: 1_920_000,
    thumbnail: "/images/campaigns/pulse-audio.jpg",
    endsAt: new Date("2027-02-05T23:59:59Z"),
    brand: { name: "Pulse Audio PK", verified: true },
    _count: { members: 98 },
    languages: ["Urdu", "English"],
    regions: ["Pakistan"],
    brief:
      "Shoot crisp short-form edits demonstrating active noise cancellation in real everyday spaces — university libraries, rickshaw traffic, late-night editing desks. Tight before/after audio cuts.",
    rules: {
      do: [
        "Show the ANC mute transition clearly inside the first 3 seconds",
        "State battery life (42h) and USB-C fast charge accurately from the spec sheet",
        "Export native 9:16 1080p with zero watermarks",
      ],
      dont: [
        "Do not name competitor earbud brands",
        "Do not upload low-resolution screen recordings",
        "Do not archive or delete the post before final settlement",
      ],
    },
    terms:
      "PKR 60,000 prize pool distributed proportionally across qualifying approved clips above 20,000 eligible views. QA completes in 28–48 hours.",
    leaderboard: [
      { rank: 1, name: "@hamza.vids", clips: 3, eligibleViews: 92_100, qualified: true, amountCents: 2_310_000 },
      { rank: 2, name: "@tech.lahore", clips: 2, eligibleViews: 68_400, qualified: true, amountCents: 1_710_000 },
      { rank: 3, name: "@hira.cuts", clips: 2, eligibleViews: 44_000, qualified: true, amountCents: 1_100_000 },
    ],
  },
  {
    id: "sc-campus-drivers",
    slug: "campus-drivers-podcast-season-2",
    title: "Campus Drivers — Season 2 Highlights",
    type: "CLIPPING",
    paymentModel: "CPM",
    accessType: "OPEN",
    category: "Entertainment",
    platforms: ["TIKTOK", "INSTAGRAM", "YOUTUBE"],
    payPer1kCents: 140_00,
    budgetCents: 4_500_000,
    targetPrizePoolCents: 4_500_000,
    entryViewsThreshold: 20_000,
    spentCents: 1_350_000,
    thumbnail: "/images/campaigns/campus-drivers.jpg",
    endsAt: new Date("2027-01-18T23:59:59Z"),
    brand: { name: "TriplePlay Studios", verified: true },
    _count: { members: 186 },
    languages: ["Urdu", "English"],
    regions: ["Pakistan"],
    brief:
      "Pull the sharpest 25–45 second moments and guest reactions from Episodes 1–6 of Campus Drivers Season 2. Tight jump cuts, clean captions, and B-roll punch-ins encouraged.",
    rules: {
      do: [
        "Credit @campusdrivers in caption and keep speaker context intact",
        "Time subtitles cleanly to punchlines",
        "Submit each live Reel, TikTok, or Short URL directly on PACLIPS",
      ],
      dont: [
        "Do not splice quotes out of context",
        "Do not leave dead air at the opening second",
      ],
    },
    terms:
      "PKR 45,000 prize pool split proportionally across all qualified creators (20,000+ eligible views on approved clips).",
    leaderboard: [
      { rank: 1, name: "@pk.trends", clips: 5, eligibleViews: 134_000, qualified: true, amountCents: 1_980_000 },
      { rank: 2, name: "@lhr.clips", clips: 3, eligibleViews: 78_600, qualified: true, amountCents: 1_160_000 },
    ],
  },
  {
    id: "sc-noor-skincare",
    slug: "noor-botanicals-glow-serum",
    title: "Noor Botanicals — 7-Day Glow Edit",
    type: "UGC",
    paymentModel: "CPM",
    accessType: "APPLICATION",
    category: "Beauty & Lifestyle",
    platforms: ["INSTAGRAM", "TIKTOK"],
    payPer1kCents: 200_00,
    budgetCents: 5_000_000,
    targetPrizePoolCents: 5_000_000,
    entryViewsThreshold: 20_000,
    spentCents: 950_000,
    thumbnail: "/images/campaigns/noor-botanicals.jpg",
    endsAt: new Date("2027-02-12T23:59:59Z"),
    brand: { name: "Noor Botanicals", verified: true },
    _count: { members: 64 },
    languages: ["Urdu", "English"],
    regions: ["Pakistan"],
    brief:
      "Natural daylight morning-routine reels featuring the Noor Vitamin-C Glow Serum. Honest texture close-ups, crisp pacing, and direct voiceover.",
    rules: {
      do: [
        "Shoot in bright natural daylight with clear product visibility",
        "Use only approved ingredient callouts from the brief",
      ],
      dont: [
        "Do not apply heavy skin-smoothing filters on texture shots",
        "Do not make medical claims",
      ],
    },
    terms:
      "Application-reviewed UGC campaign with PKR 50,000 prize pool. Qualifying threshold is 20,000 eligible views.",
    leaderboard: [
      { rank: 1, name: "@ayesha.daily", clips: 2, eligibleViews: 58_300, qualified: true, amountCents: 2_100_000 },
    ],
  },
  {
    id: "sc-velocity-run",
    slug: "velocity-street-runners-drop",
    title: "Velocity Footwear — Night Sprint Cut",
    type: "CLIPPING",
    paymentModel: "CPM",
    accessType: "OPEN",
    category: "Fashion & Sport",
    platforms: ["TIKTOK", "INSTAGRAM", "YOUTUBE"],
    payPer1kCents: 150_00,
    budgetCents: 7_500_000,
    targetPrizePoolCents: 7_500_000,
    entryViewsThreshold: 20_000,
    spentCents: 3_150_000,
    thumbnail: "/images/campaigns/velocity-run.jpg",
    endsAt: new Date("2027-01-30T23:59:59Z"),
    brand: { name: "Velocity Athletics", verified: true },
    _count: { members: 121 },
    languages: ["Urdu", "English"],
    regions: ["Pakistan"],
    brief:
      "Remix our Lahore & Islamabad night-run 4K source footage into rhythmic, beat-synced 12–25s vertical cuts built for replay value on Reels and TikTok.",
    rules: {
      do: [
        "Sync stride cuts tightly to beat drops",
        "Hold the Velocity end-card cleanly for 1.5 seconds",
      ],
      dont: [
        "Do not stretch or distort the 4K source aspect ratio",
      ],
    },
    terms:
      "PKR 75,000 prize pool split proportionally among approved creators crossing 20,000 eligible views.",
    leaderboard: [
      { rank: 1, name: "@zain.motion", clips: 4, eligibleViews: 146_000, qualified: true, amountCents: 3_100_000 },
      { rank: 2, name: "@isb.cuts", clips: 3, eligibleViews: 89_500, qualified: true, amountCents: 1_900_000 },
    ],
  },
  {
    id: "sc-finpay-wallet",
    slug: "finpay-instant-split-reels",
    title: "FinPay — 3-Second Bill Split Skits",
    type: "UGC",
    paymentModel: "CPM",
    accessType: "OPEN",
    category: "Fintech & Apps",
    platforms: ["INSTAGRAM", "TIKTOK", "YOUTUBE"],
    payPer1kCents: 170_00,
    budgetCents: 3_500_000,
    targetPrizePoolCents: 3_500_000,
    entryViewsThreshold: 20_000,
    spentCents: 840_000,
    thumbnail: "/images/campaigns/finpay-wallet.jpg",
    endsAt: new Date("2027-02-19T23:59:59Z"),
    brand: { name: "FinPay Pakistan", verified: true },
    _count: { members: 73 },
    languages: ["Urdu", "English"],
    regions: ["Pakistan"],
    brief:
      "Relatable chai-table and group-dinner comedy skits showing friends splitting a bill in 3 seconds with FinPay. Keep it grounded, sharp, and under 25 seconds.",
    rules: {
      do: [
        "Show the 3-second split screen cleanly",
        "Land the punchline under 25 seconds",
      ],
      dont: [
        "Do not show personal CNIC, bank numbers, or real balances on camera",
      ],
    },
    terms:
      "PKR 35,000 prize pool split proportionally among qualified creators at campaign close.",
    leaderboard: [
      { rank: 1, name: "@chai.skits", clips: 2, eligibleViews: 64_200, qualified: true, amountCents: 1_850_000 },
    ],
  },
];
