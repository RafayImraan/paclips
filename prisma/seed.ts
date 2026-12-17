import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { Pool } from "pg";
import { campaignCatalog } from "./campaign-catalog";

const connectionString =
  process.env.DATABASE_URL ?? "postgresql://party:party@127.0.0.1:5432/party?schema=public";
const databaseHost = new URL(connectionString).hostname;
const localDatabase = ["localhost", "127.0.0.1", "::1"].includes(databaseHost);
if (process.env.NODE_ENV === "production" || process.env.DB_ENVIRONMENT === "production" || (!localDatabase && process.env.DB_ENVIRONMENT !== "qa")) {
  throw new Error("The demo seed is disabled for production and unspecified remote databases. Use a local database or explicitly labeled QA environment.");
}

const pool = new Pool({ connectionString });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const brands = [
  ["Northstar Coffee", "northstar-coffee", "Coffee"],
  ["Morrow Audio", "morrow-audio", "Technology"],
  ["Fieldwork Supply", "fieldwork-supply", "Lifestyle"],
  ["Lumen Skin", "lumen-skin", "Beauty"],
  ["Goodland Foods", "goodland-foods", "Food"],
  ["Tidal Run Club", "tidal-run-club", "Fitness"],
  ["Common Thread", "common-thread", "Fashion"],
  ["Juniper Home", "juniper-home", "Home"],
  ["Daybreak Studio", "daybreak-studio", "Education"],
  ["Orbit Mobile", "orbit-mobile", "Technology"],
  ["Brightside Market", "brightside-market", "Retail"],
  ["Soft Focus Films", "soft-focus-films", "Entertainment"],
] as const;

const adminAccounts = [
  ["Party Admin One", "admin1@party.test"],
  ["Party Admin Two", "admin2@party.test"],
  ["Party Admin Three", "admin3@party.test"],
] as const;

const brandAccountNames = ["Brand Partner One", "Brand Partner Two", "Brand Partner Three"] as const;
const configuredAdminEmails = (process.env.SEED_ADMIN_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
const configuredBrandEmails = (process.env.SEED_BRAND_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
const brandAccounts = brandAccountNames.map((name, index) => [name, configuredBrandEmails[index] ?? `brand${index + 1}@party.test`] as const);
const demoCampaignStatus = process.env.DB_ENVIRONMENT === "qa" ? "ACTIVE" : "PAUSED";

if (configuredAdminEmails.length > 3) {
  throw new Error("SEED_ADMIN_EMAILS accepts at most three comma-separated email addresses.");
}
if (configuredAdminEmails.some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
  throw new Error("SEED_ADMIN_EMAILS contains an invalid email address.");
}
if (new Set(configuredAdminEmails).size !== configuredAdminEmails.length) {
  throw new Error("SEED_ADMIN_EMAILS must not contain duplicate addresses.");
}
if (configuredAdminEmails.some((email) => configuredBrandEmails.includes(email) || /^(?:brand[1-3]|creator\d{3})@party\.test$/i.test(email))) {
  throw new Error("SEED_ADMIN_EMAILS must not overlap with brand or creator seed accounts.");
}

async function upsertUser(name: string, email: string, role: "ADMIN" | "BRAND" | "CREATOR") {
  return prisma.user.upsert({
    where: { email },
    update: { name, role, emailVerified: new Date("2026-01-01T00:00:00.000Z") },
    create: { name, email, role, emailVerified: new Date("2026-01-01T00:00:00.000Z") },
  });
}

async function main() {
  for (const [name, email] of adminAccounts) await upsertUser(name, email, "ADMIN");
  for (const [index, email] of configuredAdminEmails.entries()) {
    await upsertUser(`Configured Admin ${index + 1}`, email, "ADMIN");
  }

  const brandOwners = [];
  for (const [name, email] of brandAccounts) brandOwners.push(await upsertUser(name, email, "BRAND"));

  const brandRows = [];
  for (let index = 0; index < brands.length; index += 1) {
    const [name, slug] = brands[index];
    const row = await prisma.brand.upsert({
      where: { slug },
      update: { name, verified: true, ownerId: brandOwners[index % brandOwners.length].id },
      create: {
        name,
        slug,
        verified: true,
        websites: [`https://${slug}.example`],
        ownerId: brandOwners[index % brandOwners.length].id,
      },
    });
    brandRows.push(row);
  }

  const creators = [];
  for (let index = 0; index < 60; index += 1) {
    const serial = String(index + 1).padStart(3, "0");
    const user = await upsertUser(`Sample Creator ${serial}`, `creator${serial}@party.test`, "CREATOR");
    const profile = await prisma.creatorProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, bio: "Fictional sample creator profile." },
    });
    creators.push({ user, profile });

    if (index < 12) {
      await prisma.socialAccount.upsert({
        where: { platform_handle: { platform: "TIKTOK", handle: `sample_creator_${serial}` } },
        update: {},
        create: {
          creatorProfileId: profile.id,
          platform: "TIKTOK",
          handle: `sample_creator_${serial}`,
          verified: true,
        },
      });
    }
  }

  const campaigns = [];
  for (let brandIndex = 0; brandIndex < brandRows.length; brandIndex += 1) {
    for (const type of ["CLIPPING", "UGC"] as const) {
      const brand = brandRows[brandIndex];
      const slug = `${brand.slug}-${type.toLowerCase()}`;
      const catalogEntry = campaignCatalog.find((entry) => entry.brandSlug === brand.slug && entry.type === type);
      const title = catalogEntry?.title ?? (type === "CLIPPING"
        ? `A fresh take on ${brand.name}`
        : `Make a day with ${brand.name}`);
      const campaign = await prisma.campaign.upsert({
        where: { slug },
        update: {
          title,
          type,
          ...(catalogEntry ? {
            brief: catalogEntry.brief,
            category: catalogEntry.category,
            platforms: [...catalogEntry.platforms],
            languages: [...catalogEntry.languages],
            regions: [...catalogEntry.regions],
            payPer1kCents: catalogEntry.payPer1kCents,
            budgetCents: catalogEntry.budgetCents,
            spentCents: catalogEntry.spentCents,
            thumbnail: catalogEntry.thumbnail,
          } : {}),
          status: demoCampaignStatus,
        },
        create: {
          slug,
          title,
          type,
          brief: catalogEntry?.brief ?? `SAMPLE DATA: Create an original ${type === "CLIPPING" ? "short clip" : "UGC story"} for fictional brand ${brand.name}.`,
          rules: {
            do: ["Keep the message clear", "Use original footage or approved campaign assets"],
            dont: ["Make unverified product claims", "Use copyrighted music without permission"],
          },
          category: catalogEntry?.category ?? brands[brandIndex][2],
          platforms: catalogEntry ? [...catalogEntry.platforms] : type === "CLIPPING" ? ["TIKTOK", "INSTAGRAM", "YOUTUBE"] : ["TIKTOK", "INSTAGRAM"],
          languages: catalogEntry ? [...catalogEntry.languages] : ["English"],
          regions: catalogEntry ? [...catalogEntry.regions] : ["Global"],
          payPer1kCents: catalogEntry?.payPer1kCents ?? 100,
          budgetCents: catalogEntry?.budgetCents ?? 500_000,
          spentCents: catalogEntry?.spentCents ?? 0,
          status: demoCampaignStatus,
          startsAt: new Date("2026-01-01T00:00:00.000Z"),
          endsAt: new Date("2027-01-01T00:00:00.000Z"),
          thumbnail: catalogEntry?.thumbnail ?? `/images/campaign-${(brandIndex % 12) + 1}.svg`,
          brandId: brand.id,
        },
      });
      campaigns.push(campaign);
    }
  }

  const platforms = ["TIKTOK", "INSTAGRAM", "YOUTUBE"] as const;
  const statuses = ["APPROVED", "APPROVED", "PENDING", "REJECTED"] as const;
  const sampleDates = [
    new Date("2026-11-01T12:00:00.000Z"),
    new Date("2026-11-08T12:00:00.000Z"),
    new Date("2026-11-14T12:00:00.000Z"),
  ];

  for (let index = 0; index < 300; index += 1) {
    const campaign = campaigns[index % campaigns.length];
    const creator = creators[index % creators.length];
    const serial = String(index + 1).padStart(4, "0");
    const platform = platforms[index % platforms.length];
    const status = statuses[index % statuses.length];

    await prisma.campaignMember.upsert({
      where: { campaignId_userId: { campaignId: campaign.id, userId: creator.user.id } },
      update: {},
      create: { campaignId: campaign.id, userId: creator.user.id, status: "ACTIVE" },
    });

    const submission = await prisma.submission.upsert({
      where: { url: `https://sample.example/posts/party-${serial}` },
      update: { status },
      create: {
        campaignId: campaign.id,
        userId: creator.user.id,
        platform,
        url: `https://sample.example/posts/party-${serial}`,
        externalId: `sample-post-${serial}`,
        status,
        rejectionReason: status === "REJECTED" ? "Sample rejection: caption needs to follow the campaign brief." : null,
        flags: index % 37 === 0 ? ["SAMPLE_REVIEW_FLAG"] : [],
        submittedAt: new Date(Date.UTC(2026, 10, 1 + (index % 13), 10, 0, 0)),
      },
    });

    const baseViews = 1_250 + (index % 19) * 740;
    const snapshots = [baseViews, baseViews + 880, baseViews + 2_350];
    for (let snapshotIndex = 0; snapshotIndex < sampleDates.length; snapshotIndex += 1) {
      const capturedAt = sampleDates[snapshotIndex];
      await prisma.viewSnapshot.upsert({
        where: { submissionId_capturedAt: { submissionId: submission.id, capturedAt } },
        update: { views: snapshots[snapshotIndex] },
        create: {
          submissionId: submission.id,
          views: snapshots[snapshotIndex],
          capturedAt,
          source: "SAMPLE_SEED",
        },
      });
    }

    if (status !== "REJECTED") {
      await prisma.earning.upsert({
        where: { submissionId: submission.id },
        update: { status: status === "APPROVED" ? "APPROVED" : "PENDING" },
        create: {
          submissionId: submission.id,
          amountCents: Math.floor(snapshots[2] / 1_000) * campaign.payPer1kCents,
          status: status === "APPROVED" ? "APPROVED" : "PENDING",
        },
      });
    }
  }

  console.info("Seed complete: 12 fictional brands, 24 campaigns, 60 creators, 300 submissions, and sample view histories.");
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
