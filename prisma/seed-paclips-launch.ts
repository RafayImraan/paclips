import { config } from "dotenv";
config({ path: ".env.local" });
config();
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { Pool } from "pg";

/**
 * Clean Launch Seed for PACLIPS:
 * 1. Pauses old low-budget placeholder seed campaigns (PKR 3.5K–15K / broken .webp)
 *    so the live board matches the PKR 20K–80K brand promise cleanly.
 * 2. Upserts 3 100% legal PACLIPS House Launch Campaigns (zero external brand trademark risk,
 *    and every creator clip promotes PACLIPS itself).
 *
 * Run with: npx tsx prisma/seed-paclips-launch.ts
 */
async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");

  const pool = new Pool({ connectionString, max: 2 });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    // 1. Pause old placeholder demo campaigns (never deletes existing submission history)
    const oldSlugs = [
      "orbit-mobile-ugc", "orbit-mobile-clipping", "morrow-audio-clipping",
      "soft-focus-films-clipping", "soft-focus-films-ugc", "brightside-market-ugc",
      "brightside-market-clipping", "daybreak-studio-ugc", "daybreak-studio-clipping",
      "lumen-skin-ugc", "common-thread-ugc", "northstar-coffee-ugc", "juniper-home-ugc",
    ];
    const archived = await prisma.campaign.updateMany({
      where: { slug: { in: oldSlugs }, status: "ACTIVE" },
      data: { status: "PAUSED" },
    });
    console.log(`Paused ${archived.count} legacy placeholder seed campaigns.`);

    // 2. Ensure PACLIPS House Brand exists
    const houseBrand = await prisma.brand.upsert({
      where: { slug: "paclips-house" },
      update: { name: "PACLIPS Official", verified: true },
      create: {
        name: "PACLIPS Official",
        slug: "paclips-house",
        verified: true,
        websites: ["https://www.paclips.com"],
      },
    });

    // 3. Upsert PACLIPS House drafts. They remain pending and unpublished while launch waits for an external brand/client funding source.
    const launchCampaigns = [
      {
        slug: "paclips-official-launch-clipping",
        title: "Clip PACLIPS — Official Launch Challenge",
        type: "CLIPPING" as const,
        category: "Creator Economy",
        brief:
          "Cut a sharp 15–35 second vertical clip explaining how Pakistani editors can earn from short-form brand briefs on PACLIPS with 0% creator fee. Use fast hooks, kinetic Urdu/English captions, and show paclips.com cleanly.",
        rules: {
          do: [
            "Explain the real PACLIPS rules accurately: 20,000+ eligible views, 28–48h human QA, 0% creator fee",
            "Use clean 9:16 1080p framing with readable captions inside the safe zone",
            "Mention paclips.com clearly in the clip and caption",
          ],
          dont: [
            "Do not promise guaranteed earnings or fake instant payouts",
            "Do not use uncleared copyrighted commercial songs",
            "Do not buy views or repost the same edit across spam accounts",
          ],
        },
        platforms: ["INSTAGRAM", "TIKTOK", "YOUTUBE"] as ("INSTAGRAM" | "TIKTOK" | "YOUTUBE")[],
        payPer1kCents: 150_00,
        budgetCents: 3_000_000, // PKR 30,000
        targetPrizePoolCents: 3_000_000,
        entryViewsThreshold: 20_000,
        thumbnail: "/images/campaigns/velocity-run.jpg",
        languages: ["Urdu", "English"],
        regions: ["Pakistan"],
        draftApprovalRequired: false,
        requireVerifiedSocial: true,
        status: "PENDING_REVIEW" as const,
        paymentModel: "POOL" as const,
        creatorFeeBps: 0,
        platformFeeBps: 0,
      },
      {
        slug: "paclips-editor-desk-ugc",
        title: "PACLIPS Creator Stories — Show Your Edit Workflow",
        type: "UGC" as const,
        category: "Editing & Storytelling",
        brief:
          "Film an authentic 20–40s POV reel from your editing desk (CapCut, Premiere, After Effects) showing how you turn raw brand footage into a high-retention vertical cut and submit it on PACLIPS.",
        rules: {
          do: [
            "Show real timeline cuts, hook pacing, or before/after sound design",
            "Keep audio crisp and tailored to Pakistani editors & freelancers",
            "Include @paclips / paclips.com mention naturally",
          ],
          dont: [
            "Do not use stolen screen recordings from other editors",
            "Do not make unrealistic income claims",
          ],
        },
        platforms: ["INSTAGRAM", "TIKTOK", "YOUTUBE"] as ("INSTAGRAM" | "TIKTOK" | "YOUTUBE")[],
        payPer1kCents: 120_00,
        budgetCents: 2_500_000, // PKR 25,000
        targetPrizePoolCents: 2_500_000,
        entryViewsThreshold: 20_000,
        thumbnail: "/images/campaigns/campus-drivers.jpg",
        languages: ["Urdu", "English"],
        regions: ["Pakistan"],
        draftApprovalRequired: false,
        requireVerifiedSocial: true,
        status: "PENDING_REVIEW" as const,
        paymentModel: "POOL" as const,
        creatorFeeBps: 0,
        platformFeeBps: 0,
      },
      {
        slug: "paclips-d2c-brand-spotlight-ugc",
        title: "Pakistan D2C Hook Breakdown — UGC Showcase",
        type: "UGC" as const,
        category: "Marketing & Brands",
        brief:
          "Break down what makes a Pakistani brand reel go viral in the first 2 seconds and explain why D2C brands are shifting from static ads to creator-led short-form distribution on PACLIPS.",
        rules: {
          do: [
            "Teach one concrete short-form hook technique in under 35 seconds",
            "Keep tone sharp, educational, and grounded for local founders & creators",
          ],
          dont: [
            "Do not disparage specific named Pakistani brands",
            "Do not promise guaranteed algorithm reach",
          ],
        },
        platforms: ["INSTAGRAM", "TIKTOK", "YOUTUBE"] as ("INSTAGRAM" | "TIKTOK" | "YOUTUBE")[],
        payPer1kCents: 100_00,
        budgetCents: 2_000_000, // PKR 20,000
        targetPrizePoolCents: 2_000_000,
        entryViewsThreshold: 20_000,
        thumbnail: "/images/campaigns/karachi-roast.jpg",
        languages: ["Urdu", "English"],
        regions: ["Pakistan"],
        draftApprovalRequired: false,
        requireVerifiedSocial: true,
        status: "PENDING_REVIEW" as const,
        paymentModel: "POOL" as const,
        creatorFeeBps: 0,
        platformFeeBps: 0,
      },
    ];

    for (const c of launchCampaigns) {
      await prisma.campaign.upsert({
        where: { slug: c.slug },
        update: { ...c, brandId: houseBrand.id },
        create: { ...c, brandId: houseBrand.id },
      });
    }
    console.log(`Upserted ${launchCampaigns.length} PACLIPS Official Launch Campaigns.`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
