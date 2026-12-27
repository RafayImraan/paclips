export function canAcceptCampaignResubmission(input: {
  allowResubmission: boolean;
  campaignStatus: string;
  endsAt: Date | null;
  finalizedAt: Date | null;
  now: Date;
}) {
  return input.allowResubmission &&
    input.campaignStatus === "ACTIVE" &&
    !input.finalizedAt &&
    (!input.endsAt || input.endsAt > input.now);
}
