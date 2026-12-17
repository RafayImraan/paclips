import type { Metadata } from "next";
import { AskStudio } from "@/components/public/AskStudio";
import type { CampaignCardData } from "@/components/campaigns/CampaignCard";
import { showcaseCampaigns } from "@/content/showcase-campaigns";
import { ASSISTANT_KB } from "@/content/assistant-kb";
import { prisma } from "@/lib/prisma";
import { isCampaignReadyForCreators } from "@/lib/campaign-economics";
import { breadcrumbJsonLd, safeJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ask PACLIPS",
  description:
    "Verified guidance on PACLIPS campaign-specific fees, thresholds, review modes, payouts, and brand workflows.",
  alternates: { canonical: "/ask" },
};

async function getLiveCampaigns(): Promise<CampaignCardData[]> {
  try {
    const rows = await prisma.campaign.findMany({
      where: {
        status: "ACTIVE",
        fundingConfirmedAt: { not: null },
        termsReviewedAt: { not: null },
        accessType: { not: "PRIVATE" },
        brand: { slug: { not: { startsWith: "admin-qa-" } } },
        NOT: { brand: { slug: "paclips-house" } },
      },
      orderBy: [{ targetPrizePoolCents: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        brand: { select: { name: true, verified: true } },
        _count: { select: { members: true } },
      },
    });
    return rows.filter(isCampaignReadyForCreators).slice(0, 3) as CampaignCardData[];
  } catch {
    return process.env.NODE_ENV === "production" ? [] : showcaseCampaigns.slice(0, 3);
  }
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
