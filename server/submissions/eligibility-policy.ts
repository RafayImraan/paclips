import { campaignPoolCents } from "@/lib/campaign-economics";

export type SubmissionEligibilityCandidate = {
  status: "PENDING" | "APPROVED" | "REJECTED";
  appealStatus: "PENDING" | "UPHELD" | "OVERTURNED" | null;
  contentReviewStatus: string;
  payoutFrozen: boolean;
  hasViewEvidence: boolean;
  campaign: {
    status: string;
    finalizedAt: Date | null;
    budgetPausedByOverdue: boolean;
    fundingConfirmedAt: Date | null;
    termsReviewedAt: Date | null;
    fundedCents: number;
    targetPrizePoolCents: number;
    finalPoolCents: number | null;
    budgetCents: number;
  };
};

export function financialCalculationSubmissionFilter(campaignId: string) {
  return {
    campaignId,
    status: "APPROVED" as const,
    OR: [
      { contentReviewStatus: "LEGACY" as const },
      { contentReviewPassedAt: { not: null }, snapshots: { some: {} } },
    ],
  };
}

export function canActivateSubmissionEligibility(candidate: SubmissionEligibilityCandidate) {
  const appealOverturned = candidate.status === "REJECTED" && candidate.appealStatus === "OVERTURNED";
  const awaitingEligibility = candidate.status === "PENDING" || appealOverturned;
  const poolCents = campaignPoolCents(candidate.campaign);
  return awaitingEligibility &&
    candidate.contentReviewStatus === "PASSED" &&
    !candidate.payoutFrozen &&
    candidate.hasViewEvidence &&
    !candidate.campaign.finalizedAt &&
    !candidate.campaign.budgetPausedByOverdue &&
    ["ACTIVE", "PAUSED", "COMPLETED"].includes(candidate.campaign.status) &&
    Boolean(candidate.campaign.fundingConfirmedAt) &&
    Boolean(candidate.campaign.termsReviewedAt) &&
    poolCents > 0 &&
    candidate.campaign.fundedCents >= poolCents;
}
