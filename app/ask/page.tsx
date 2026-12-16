import type { Metadata } from "next";
import { AskStudio } from "@/components/public/AskStudio";
import type { CampaignCardData } from "@/components/campaigns/CampaignCard";
import { showcaseCampaigns } from "@/content/showcase-campaigns";
import { ASSISTANT_KB } from "@/content/assistant-kb";
import { prisma } from "@/lib/prisma";
import { breadcrumbJsonLd, safeJsonLd } from "@/lib/seo";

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
  const askJsonLd = [
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Ask PACLIPS", path: "/ask" },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: ASSISTANT_KB.map((entry) => ({
        "@type": "Question",
        name: entry.title,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${entry.summary} ${entry.bullets.join(" ")}`,
        },
      })),
    },
  ];

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(askJsonLd) }} />
      <AskStudio campaigns={campaigns} />
    </main>
  );
}
