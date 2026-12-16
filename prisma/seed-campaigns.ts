import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { Pool } from "pg";
import { campaignCatalog } from "./campaign-catalog";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to seed campaign data.");
}

const pool = new Pool({ connectionString });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const demoCampaignStatus = process.env.DB_ENVIRONMENT === "qa" ? "ACTIVE" : "PAUSED";

async function main() {
  let refreshed = 0;

  for (const item of campaignCatalog) {
    const brand = await prisma.brand.upsert({
      where: { slug: item.brandSlug },
      update: { name: item.brandName, verified: true },
      create: {
        name: item.brandName,
        slug: item.brandSlug,
        websites: [`https://${item.brandSlug}.example`],
        verified: true,
      },
    });

    await prisma.campaign.upsert({
      where: { slug: `${item.brandSlug}-${item.type.toLowerCase()}` },
      update: {
        title: item.title,
        type: item.type,
        brief: item.brief,
        category: item.category,
        platforms: [...item.platforms],
        languages: [...item.languages],
        regions: [...item.regions],
        payPer1kCents: item.payPer1kCents,
        budgetCents: item.budgetCents,
        spentCents: item.spentCents,
        status: demoCampaignStatus,
        thumbnail: item.thumbnail,
        brandId: brand.id,
      },
      create: {
        slug: `${item.brandSlug}-${item.type.toLowerCase()}`,
        title: item.title,
        type: item.type,
        brief: item.brief,
        rules: {
          do: ["Follow the brief and disclose sponsored content", "Use only original or approved assets"],
          dont: ["Make unsupported product claims", "Use unlicensed music or footage"],
        },
        category: item.category,
        platforms: [...item.platforms],
        languages: [...item.languages],
        regions: [...item.regions],
        payPer1kCents: item.payPer1kCents,
        budgetCents: item.budgetCents,
        spentCents: item.spentCents,
        status: demoCampaignStatus,
        startsAt: new Date("2026-01-01T00:00:00.000Z"),
        endsAt: new Date("2027-01-01T00:00:00.000Z"),
        thumbnail: item.thumbnail,
        brandId: brand.id,
      },
    });
    refreshed += 1;
  }

  console.info(`Campaign refresh complete: ${refreshed} fictional PACLIPS campaigns upserted.`);
  console.info("Approved sample submissions and their view snapshots, seeded by db:seed, power the discovery page's Top clips row.");
}

main()
  .catch((error: unknown) => {
    console.error("Campaign refresh failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
