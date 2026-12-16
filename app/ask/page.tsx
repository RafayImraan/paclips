import type { Metadata } from "next";
import { AskStudio } from "@/components/public/AskStudio";
import type { CampaignCardData } from "@/components/campaigns/CampaignCard";
import { showcaseCampaigns } from "@/content/showcase-campaigns";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ask PACLIPS",
  description:
    "Instant verified answers on PACLIPS creator briefs, 20,000-view prize pools, QA reviews, payouts, and brand campaigns.",
  alternates: { canonical: "/ask" },
};

async function getLiveCampaigns(): Promise<CampaignCardData[]> {
  try {
    const rows = await prisma.campaign.findMany({
      where: {
        status: "ACTIVE",
        accessType: { not: "PRIVATE" },
        brand: { slug: { not: { startsWith: "admin-qa-" } } },
      },
      orderBy: [{ targetPrizePoolCents: "desc" }, { createdAt: "desc" }],
      take: 3,
      include: {
        brand: { select: { name: true, verified: true } },
        _count: { select: { members: true } },
      },
    });
    if (rows.length > 0) return rows as CampaignCardData[];
  } catch {
    // Showcase fallback when previewing without live DB
  }
  return showcaseCampaigns.slice(0, 3);
}

export default async function AskPage() {
  const campaigns = await getLiveCampaigns();
  return (
    <main>
      <AskStudio campaigns={campaigns} />
    </main>
  );
}
