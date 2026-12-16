import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://paclips.com";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: new URL("/", baseUrl).toString(), lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: new URL("/campaigns", baseUrl).toString(), lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: new URL("/ask", baseUrl).toString(), lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: new URL("/for-creators", baseUrl).toString(), lastModified: now, changeFrequency: "monthly", priority: 0.75 },
    { url: new URL("/for-brands", baseUrl).toString(), lastModified: now, changeFrequency: "monthly", priority: 0.75 },
    { url: new URL("/contact", baseUrl).toString(), lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: new URL("/faq", baseUrl).toString(), lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: new URL("/terms", baseUrl).toString(), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: new URL("/privacy", baseUrl).toString(), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: new URL("/data-deletion", baseUrl).toString(), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: new URL("/content-guidelines", baseUrl).toString(), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  try {
    const campaigns = await prisma.campaign.findMany({
      where: {
        status: "ACTIVE",
        accessType: { not: "PRIVATE" },
        brand: { slug: { not: { startsWith: "admin-qa-" } } },
      },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 5000,
    });
    const campaignRoutes: MetadataRoute.Sitemap = campaigns.map((campaign) => ({
      url: new URL(`/campaigns/${campaign.slug}`, baseUrl).toString(),
      lastModified: campaign.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    }));
    return [...staticRoutes, ...campaignRoutes];
  } catch {
    return staticRoutes;
  }
}
