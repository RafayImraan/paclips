export type CreatorTierId = "PRO_EDITOR" | "VERIFIED_CLIPPER" | "STARTER";

export type CreatorTierSummary = {
  id: CreatorTierId;
  label: string;
  badgeColor: "gold" | "cobalt" | "neutral";
  trustScore: number;
  approvalRatePct: number;
  nextMilestone: string;
};

/**
 * Deterministic Creator Tier & Trust Score computed strictly from verified
 * PACLIPS submission & view records (rewards quality over spam volume).
 */
export function computeCreatorTier(input: {
  approvedClips: number;
  rejectedClips: number;
  flaggedClips: number;
  totalEligibleViews: number;
  verifiedSocialCount: number;
}): CreatorTierSummary {
  const decided = input.approvedClips + input.rejectedClips;
  const approvalRatePct = decided > 0 ? Math.round((input.approvedClips / decided) * 100) : 100;

  let score = 55;
  score += Math.min(20, input.approvedClips * 4);
  score += Math.min(15, Math.floor(input.totalEligibleViews / 20_000) * 3);
  score += input.verifiedSocialCount > 0 ? 10 : 0;
  score -= input.rejectedClips * 5;
  score -= input.flaggedClips * 15;
  const trustScore = Math.max(10, Math.min(100, score));

  if (input.approvedClips >= 5 && input.totalEligibleViews >= 100_000 && approvalRatePct >= 85 && input.flaggedClips === 0) {
    return {
      id: "PRO_EDITOR",
      label: "Pro Editor",
      badgeColor: "gold",
      trustScore,
      approvalRatePct,
      nextMilestone: "Priority access unlocked for PKR 80K+ & private retainer drops.",
    };
  }

  if (input.approvedClips >= 3 && approvalRatePct >= 80 && input.flaggedClips === 0) {
    const viewsNeeded = Math.max(0, 100_000 - input.totalEligibleViews);
    return {
      id: "VERIFIED_CLIPPER",
      label: "Verified Clipper",
      badgeColor: "cobalt",
      trustScore,
      approvalRatePct,
      nextMilestone:
        viewsNeeded > 0
          ? `${viewsNeeded.toLocaleString()} more eligible views to reach Pro Editor.`
          : "Reach 5 approved clips with 85%+ QA pass rate for Pro Editor.",
    };
  }

  const clipsNeeded = Math.max(0, 3 - input.approvedClips);
  return {
    id: "STARTER",
    label: "Starter",
    badgeColor: "neutral",
    trustScore,
    approvalRatePct,
    nextMilestone:
      clipsNeeded > 0
        ? `Get ${clipsNeeded} more QA-approved ${clipsNeeded === 1 ? "clip" : "clips"} to unlock Verified Clipper.`
        : "Keep QA pass rate above 80% with zero flags to unlock Verified Clipper.",
  };
}
