import { prisma } from "@/lib/prisma";
import { syncPartnerSubmissionToGoogleSheet } from "@/lib/google-sheets";
import { platformForPublicSocialPostUrl } from "@/server/partner-campaigns/policy";

export async function syncPartnerSubmissionSnapshot(submissionId: string) {
  const submission = await prisma.partnerSubmission.findUnique({
    where: { id: submissionId },
    include: {
      user: { select: { name: true, email: true } },
      partnerCampaign: { select: { localTitle: true } },
    },
  });
  if (!submission) return false;

  try {
    await syncPartnerSubmissionToGoogleSheet({
      submissionId: submission.id,
      campaignTitle: submission.partnerCampaign.localTitle ?? "PACLIPS campaign",
      creatorName: submission.user.name,
      creatorEmail: submission.user.email,
      platform: platformForPublicSocialPostUrl(submission.url) ?? "unknown",
      clipUrl: submission.url,
      status: submission.status,
      submittedAt: submission.createdAt,
      forwardedAt: submission.forwardedAt,
      sourceSubmissionId: submission.sourceSubmissionId,
      reviewerNote: submission.reviewerNote,
    });
    await prisma.partnerSubmission.update({
      where: { id: submission.id },
      data: { googleSheetSyncedAt: new Date(), googleSheetSyncError: null },
    });
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google Sheets sync failed.";
    await prisma.partnerSubmission.update({
      where: { id: submission.id },
      data: { googleSheetSyncError: message.slice(0, 1000) },
    });
    console.error("Partner submission Google Sheets sync failed:", submission.id, message);
    return false;
  }
}
