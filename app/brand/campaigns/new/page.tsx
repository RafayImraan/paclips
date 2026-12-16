import { requireRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { CampaignWizard } from "@/components/brand/CampaignWizard";

export const metadata = { title: "Create a campaign", description: "Build a creator campaign brief for PACLIPS review." };
export const dynamic = "force-dynamic";

export default async function NewBrandCampaignPage() {
  const user = await requireRole("BRAND");
  const brands = await prisma.brand.findMany({ where: { ownerId: user.id }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  return <main className="brand-campaign-create section-shell"><div className="brand-campaign-create-heading"><span className="section-kicker">CREATE A CAMPAIGN</span><h1>Build a brief<br />creators can <span className="blue-text">use.</span></h1><p>Share clear goals, creator terms, and approved assets. PACLIPS reviews every campaign before it goes live.</p></div><CampaignWizard brands={brands} /></main>;
}
