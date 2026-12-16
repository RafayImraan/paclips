import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { Pool } from "pg";
import { campaignCatalog } from "./campaign-catalog";
import { curatedCampaignPostingInstructions, curatedCampaignRules, curatedCampaigns } from "./curated-campaigns";

if (process.env.CURATED_IMPORT_CONFIRM !== "yes") {
  throw new Error("Set CURATED_IMPORT_CONFIRM=yes before importing curated campaigns.");
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to import curated campaigns.");
}

const pool = new Pool({ connectionString });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const now = new Date();
  const owner = await prisma.user.upsert({
    where: { email: "curated-imports@paclips.invalid" },
    update: { name: "PACLIPS Curated Campaigns", role: "BRAND", emailVerified: now },
    create: { name: "PACLIPS Curated Campaigns", email: "curated-imports@paclips.invalid", role: "BRAND", emailVerified: now },
  });

  let imported = 0;
  let skipped = 0;

  for (const item of curatedCampaigns) {
    const existing = await prisma.campaign.findUnique({ where: { slug: item.slug }, select: { status: true } });
    if (existing && !["DRAFT", "PENDING_REVIEW"].includes(existing.status)) {
      skipped += 1;
      continue;
    }

    const brand = await prisma.brand.upsert({
      where: { slug: item.brandSlug },
      update: { name: item.brandName, verified: true, websites: [], ownerId: owner.id, reviewedAt: now },
      create: { name: item.brandName, slug: item.brandSlug, websites: [], verified: true, ownerId: owner.id, reviewedAt: now },
    });

    await prisma.campaign.upsert({
      where: { slug: item.slug },
      update: {
        title: item.title,
        type: "CLIPPING",
        brief: item.brief,
        rules: curatedCampaignRules,
        category: item.category,
        platforms: [...item.platforms],
        languages: [...item.languages],
        regions: [...item.regions],
        payPer1kCents: item.payPer1kCents,
        budgetCents: item.prizePoolCents,
        targetPrizePoolCents: item.prizePoolCents,
        fundedCents: item.prizePoolCents,
        fundingConfirmedAt: now,
        spentCents: 0,
        status: "PENDING_REVIEW",
        thumbnail: item.thumbnail,
        contentFolderUrl: null,
        entryViewsThreshold: 20_000,
        requirePostingOtp: false,
        postingInstructions: curatedCampaignPostingInstructions,
        allowResubmission: true,
        accessType: "OPEN",
        paymentModel: "CPM",
        reviewMode: "ADMIN",
        brandId: brand.id,
      },
      create: {
        slug: item.slug,
        title: item.title,
        type: "CLIPPING",
        brief: item.brief,
        rules: curatedCampaignRules,
        category: item.category,
        platforms: [...item.platforms],
        languages: [...item.languages],
        regions: [...item.regions],
        payPer1kCents: item.payPer1kCents,
        budgetCents: item.prizePoolCents,
        spentCents: 0,
        status: "PENDING_REVIEW",
        thumbnail: item.thumbnail,
        entryViewsThreshold: 20_000,
        targetPrizePoolCents: item.prizePoolCents,
        fundedCents: item.prizePoolCents,
        fundingConfirmedAt: now,
        requirePostingOtp: false,
        postingInstructions: curatedCampaignPostingInstructions,
        allowResubmission: true,
        accessType: "OPEN",
        paymentModel: "CPM",
        reviewMode: "ADMIN",
        brandId: brand.id,
      },
    });
    imported += 1;
  }

  if (process.env.DB_ENVIRONMENT !== "qa") {
    const paused = await prisma.campaign.updateMany({
      where: { status: "ACTIVE", brand: { slug: { in: campaignCatalog.map((item) => item.brandSlug) } } },
      data: { status: "PAUSED" },
    });
    console.info(`Paused ${paused.count} seeded demo campaigns.`);
  }

  console.info(`Curated campaign import complete: ${imported} imported, ${skipped} left unchanged. Publish them from the admin review queue.`);
}

main()
  .catch((error: unknown) => {
    console.error("Curated campaign import failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
