export type CampaignMoneyFields = {
  finalPoolCents?: number | null;
  targetPrizePoolCents?: number | null;
  budgetCents?: number | null;
  fundedCents?: number | null;
};

export function campaignPoolCents(campaign: CampaignMoneyFields) {
  return Math.max(0, campaign.finalPoolCents || campaign.targetPrizePoolCents || campaign.budgetCents || 0);
}

export function campaignFundedCents(campaign: CampaignMoneyFields) {
  return Math.max(0, campaign.fundedCents || 0);
}

export type CampaignLaunchFields = CampaignMoneyFields & {
  fundingConfirmedAt?: Date | null;
  termsReviewedAt?: Date | null;
};

export function isCampaignFullyFunded(campaign: CampaignLaunchFields) {
  const requiredCents = campaignPoolCents(campaign);
  return requiredCents > 0 && Boolean(campaign.fundingConfirmedAt) && campaignFundedCents(campaign) >= requiredCents;
}

export function isCampaignReadyForCreators(campaign: CampaignLaunchFields) {
  return Boolean(campaign.termsReviewedAt) && isCampaignFullyFunded(campaign);
}
