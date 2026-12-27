"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { campaignAcceptsSocialPlatform, isPartnerCampaignPublishable, isPublicSocialPostUrl, partnerPublicTermsHash, platformForPublicSocialPostUrl } from "@/server/partner-campaigns/policy";

export async function submitPartnerPost(formData: FormData) {
  const user = await requireRole("CREATOR");
  const parsed = z.object({
    campaignId: z.string().trim().min(1).max(64),
    postUrl: z.string().trim().url().max(2048),
    consent: z.literal("yes"),
  }).safeParse({
    campaignId: formData.get("campaignId"),
    postUrl: formData.get("postUrl"),
    consent: formData.get("consent"),
  });
  if (!parsed.success || !isPublicSocialPostUrl(parsed.data.postUrl)) {
    const id = typeof formData.get("campaignId") === "string" ? encodeURIComponent(String(formData.get("campaignId"))) : "";
    redirect(`/partner-campaigns/${id}?error=invalid`);
  }

  const campaign = await prisma.partnerCampaign.findUnique({ where: { id: parsed.data.campaignId } });
  if (!campaign || !campaign.publishedAt || !isPartnerCampaignPublishable(campaign)) redirect("/campaigns");
  if (campaign.submissionMode !== "PUBLIC_URL") redirect(`/partner-campaigns/${campaign.id}?error=mode`);
  const platform = platformForPublicSocialPostUrl(parsed.data.postUrl);
  if (!platform || !campaignAcceptsSocialPlatform(campaign.sourcePlatforms, platform)) redirect(`/partner-campaigns/${campaign.id}?error=platform`);

  try {
    const submission = await prisma.partnerSubmission.create({
      data: {
        partnerCampaignId: campaign.id,
        userId: user.id,
        url: parsed.data.postUrl,
        consentedAt: new Date(),
        consentTermsHash: partnerPublicTermsHash(campaign),
        status: "RECEIVED",
      },
      select: { id: true },
    });
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "CREATOR_PARTNER_CAMPAIGN_URL_SUBMITTED",
        entityType: "PARTNER_SUBMISSION",
        entityId: submission.id,
        details: { partnerCampaignId: campaign.id, consented: true },
      },
    });
  } catch {
    redirect(`/partner-campaigns/${campaign.id}?error=duplicate`);
  }

  revalidatePath(`/partner-campaigns/${campaign.id}`);
  revalidatePath("/admin/partner-campaigns");
  redirect(`/partner-campaigns/${campaign.id}?submitted=1`);
}
