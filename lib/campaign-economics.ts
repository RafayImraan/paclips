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
