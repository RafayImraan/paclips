export type CampaignDeadlineExtension = {
  status: "ACTIVE" | "PAUSED" | "COMPLETED";
  endsAt: Date | null;
  finalChecksApprovedAt: Date | null;
  finalizedAt: Date | null;
  newEndsAt: Date;
  now: Date;
  fullyFunded: boolean;
  budgetPausedByOverdue: boolean;
  remainingBudget: boolean;
};

export function campaignDeadlineExtension(input: CampaignDeadlineExtension) {
  if (input.finalizedAt || input.finalChecksApprovedAt || !["ACTIVE", "PAUSED", "COMPLETED"].includes(input.status)) return null;
  if (input.newEndsAt <= input.now || input.endsAt && input.newEndsAt <= input.endsAt) return null;
  if (input.status === "COMPLETED") {
    if (!input.endsAt || input.endsAt > input.now || !input.fullyFunded || input.budgetPausedByOverdue || !input.remainingBudget) return null;
    return { status: "ACTIVE" as const, reopened: true };
  }
  return { status: input.status, reopened: false };
}
