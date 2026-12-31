"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { campaignAcceptsSocialPlatform, isPartnerCampaignPublishable, isPublicSocialPostUrl, partnerPublicTermsHash, platformForPublicSocialPostUrl } from "@/server/partner-campaigns/policy";
import { syncPartnerSubmissionSnapshot } from "@/server/partner-campaigns/google-sheet-sync";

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
    redirect(`/campaigns/${id}?error=invalid`);
  }

  const campaign = await prisma.partnerCampaign.findUnique({ where: { id: parsed.data.campaignId } });
  if (!campaign || !campaign.publishedAt || !isPartnerCampaignPublishable(campaign)) redirect("/campaigns");
  const membership = await prisma.partnerCampaignMember.findUnique({
    where: { partnerCampaignId_userId: { partnerCampaignId: campaign.id, userId: user.id } },
    select: { status: true },
  });
  if (!membership || !["JOINED", "ACTIVE"].includes(membership.status)) redirect(`/campaigns/${campaign.id}?error=join-first`);
  if (campaign.submissionMode !== "PUBLIC_URL") redirect(`/campaigns/${campaign.id}?error=mode`);
  const platform = platformForPublicSocialPostUrl(parsed.data.postUrl);
  if (!platform || !campaignAcceptsSocialPlatform(campaign.sourcePlatforms, platform)) redirect(`/campaigns/${campaign.id}?error=platform`);

  let submissionId: string;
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
    submissionId = submission.id;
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
    redirect(`/campaigns/${campaign.id}?error=duplicate`);
  }

  const sheetSynced = await syncPartnerSubmissionSnapshot(submissionId);

  revalidatePath(`/partner-campaigns/${campaign.id}`);
  revalidatePath(`/campaigns/${campaign.id}`);
  revalidatePath("/admin/partner-campaigns");
  revalidatePath("/dashboard");
  redirect(`/campaigns/${campaign.id}?submitted=1&sheet=${sheetSynced ? "synced" : "pending"}`);
}

export async function joinPartnerCampaign(formData: FormData) {
  const user = await requireRole("CREATOR");
  const parsed = z.object({ campaignId: z.string().trim().min(1).max(64) }).safeParse({ campaignId: formData.get("campaignId") });
  if (!parsed.success) redirect("/campaigns");
  const campaign = await prisma.partnerCampaign.findUnique({ where: { id: parsed.data.campaignId } });
  if (!campaign || !campaign.publishedAt || !isPartnerCampaignPublishable(campaign)) redirect("/campaigns");
  await prisma.$transaction(async (tx) => {
    await tx.partnerCampaignMember.upsert({
      where: { partnerCampaignId_userId: { partnerCampaignId: campaign.id, userId: user.id } },
      create: { partnerCampaignId: campaign.id, userId: user.id, status: "JOINED" },
      update: { status: "JOINED", joinedAt: new Date() },
    });
    await tx.auditLog.create({
      data: { actorId: user.id, action: "PARTNER_CAMPAIGN_JOINED", entityType: "PARTNER_CAMPAIGN", entityId: campaign.id },
    });
  });
  revalidatePath("/campaigns");
  revalidatePath("/dashboard");
  redirect(`/campaigns/${campaign.id}?joined=1`);
}
