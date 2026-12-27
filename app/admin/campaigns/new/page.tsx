import Link from "next/link";
import { CampaignWizard } from "@/components/brand/CampaignWizard";
import { requireRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create PACLIPS campaign", description: "Create a native campaign for admin review." };

export default async function NewAdminCampaignPage() {
  await requireRole("ADMIN");
  const brands = await prisma.brand.findMany({
    where: { verified: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <main className="admin-page section-shell">
      <header className="admin-heading">
        <Link className="text-link" href="/admin/campaigns">← Campaign directory</Link>
        <span className="section-kicker" style={{ display: "block", marginTop: 16 }}>NATIVE PACLIPS CAMPAIGN</span>
        <h1>Create a campaign<br /><span className="blue-text">for review.</span></h1>
        <p>This creates a native PACLIPS campaign—not a campaign imported from or connected to another platform. It remains offline until terms are approved and funding is confirmed.</p>
      </header>
      {brands.length ? <CampaignWizard brands={brands} /> : <div className="admin-empty"><h2>No verified brand profiles.</h2><p>Verify or create a brand profile before creating a native campaign for it.</p></div>}
    </main>
  );
}
