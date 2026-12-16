export type CampaignEarningTerms = {
  paymentModel: "CPM" | "FLAT_PER_POST" | "RETAINER" | "POOL";
  campaignRateCents: number;
  platformRateCents?: number | null;
  flatAmountCents?: number | null;
  flatMinimumViews?: number | null;
  minimumClipCents?: number | null;
  maximumClipCents?: number | null;
  earningsWindowDays?: number;
  earningPeriodDays?: number;
  holdDays?: number;
  creatorFeeBps?: number;
};

export function calculateGrossEarning(input: {
  currentViews: number;
  baselineViews: number;
  platformRateCents?: number | null;
  submittedAt: Date;
  asOf: Date;
  terms: CampaignEarningTerms;
}) {
  const { terms } = input;
  const eligibleViews = Math.max(0, input.currentViews - input.baselineViews);
  if (terms.earningsWindowDays && input.asOf.getTime() > input.submittedAt.getTime() + terms.earningsWindowDays * 86_400_000) return { eligibleViews, grossCents: 0 };
  const rate = input.platformRateCents ?? terms.platformRateCents ?? terms.campaignRateCents;
  let grossCents = terms.paymentModel === "FLAT_PER_POST"
    ? eligibleViews >= (terms.flatMinimumViews ?? 0) ? (terms.flatAmountCents ?? 0) : 0
    : Math.floor(eligibleViews / 1000) * rate;
  if (grossCents > 0 && terms.minimumClipCents && grossCents < terms.minimumClipCents) grossCents = 0;
  if (terms.maximumClipCents !== null && terms.maximumClipCents !== undefined) grossCents = Math.min(grossCents, terms.maximumClipCents);
  return { eligibleViews, grossCents: Math.max(0, Math.trunc(grossCents)) };
}

export function settlementDate(submittedAt: Date, asOf: Date, earningPeriodDays = 0, holdDays = 0) {
  void asOf;
  const period = Math.max(0, earningPeriodDays) * 86_400_000;
  return new Date(submittedAt.getTime() + period + Math.max(0, holdDays) * 86_400_000);
}

export function earningTimeline(input: {
  paymentModel: "CPM" | "FLAT_PER_POST" | "RETAINER" | "POOL";
  submittedAt: Date;
  approvedAt: Date | null;
  asOf: Date;
  earningPeriodDays?: number;
  holdDays?: number;
  retainerCycleDays?: number;
  payoutFrozen?: boolean;
  finalizedAt?: Date | null;
}) {
  const DAY = 86_400_000;
  if (input.payoutFrozen || !input.approvedAt) return { phase: "QUEUED" as const, roundEndsAt: null, holdUntil: null, settlesAt: null };
  const basis = input.paymentModel === "FLAT_PER_POST"
    ? input.approvedAt.getTime() + 15 * 60_000
    : input.paymentModel === "RETAINER"
      ? input.approvedAt.getTime() + Math.max(1, input.retainerCycleDays ?? 30) * DAY
      : input.approvedAt.getTime() + Math.max(0, input.earningPeriodDays ?? 7) * DAY;
  const roundEndsAt = new Date(basis);
  const holdUntil = new Date(basis + Math.max(0, input.holdDays ?? 3) * DAY);
  const phase = input.finalizedAt && input.paymentModel === "POOL"
    ? "RECEIVED" as const
    : input.asOf.getTime() < basis
      ? "QUEUED" as const
      : input.asOf.getTime() < holdUntil.getTime()
        ? "ARRIVING" as const
        : "RECEIVED" as const;
  return { phase, roundEndsAt, holdUntil, settlesAt: holdUntil };
}

export function payoutFee(grossCents: number, feeBps: number) {
  const feeCents = Math.min(Math.max(0, grossCents), Math.round(Math.max(0, grossCents) * Math.max(0, feeBps) / 10_000));
  return { grossCents: Math.max(0, grossCents), feeCents, netCents: Math.max(0, grossCents) - feeCents };
}
