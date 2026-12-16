export type WeightedEntry = { id: string; weight: number };

export type EligibleSubmission = {
  id: string;
  userId: string;
  views: number;
  baselineViews: number;
};

export function eligibleViews(views: number, baselineViews: number) {
  return Math.max(0, Math.trunc(views) - Math.trunc(baselineViews));
}

export function allocatePrizePool(poolCents: number, entries: WeightedEntry[]) {
  const allocations = new Map<string, number>();
  const valid = entries.filter((entry) => Number.isFinite(entry.weight) && entry.weight > 0);
  const totalWeight = valid.reduce((sum, entry) => sum + entry.weight, 0);
  if (!Number.isFinite(poolCents) || poolCents <= 0 || totalWeight <= 0) {
    for (const entry of valid) allocations.set(entry.id, 0);
    return allocations;
  }

  let assigned = 0;
  const remainders: { id: string; fraction: number }[] = [];
  for (const entry of valid) {
    const exact = (poolCents * entry.weight) / totalWeight;
    const whole = Math.floor(exact);
    allocations.set(entry.id, whole);
    assigned += whole;
    remainders.push({ id: entry.id, fraction: exact - whole });
  }

  remainders.sort((a, b) => b.fraction - a.fraction || a.id.localeCompare(b.id));
  let remainder = Math.max(0, Math.trunc(poolCents) - assigned);
  for (const entry of remainders) {
    if (remainder <= 0) break;
    allocations.set(entry.id, (allocations.get(entry.id) ?? 0) + 1);
    remainder -= 1;
  }
  return allocations;
}

export function calculatePrizePoolEarnings(input: {
  poolCents: number;
  threshold: number;
  submissions: EligibleSubmission[];
}) {
  const viewsBySubmission = new Map<string, number>();
  const byUser = new Map<string, { userId: string; eligibleViews: number; clips: string[] }>();

  for (const submission of input.submissions) {
    const views = eligibleViews(submission.views, submission.baselineViews);
    viewsBySubmission.set(submission.id, views);
    const row = byUser.get(submission.userId) ?? { userId: submission.userId, eligibleViews: 0, clips: [] };
    row.eligibleViews += views;
    row.clips.push(submission.id);
    byUser.set(submission.userId, row);
  }

  const qualifying = [...byUser.values()].filter((row) => row.eligibleViews >= input.threshold);
  const userAmounts = allocatePrizePool(input.poolCents, qualifying.map((row) => ({ id: row.userId, weight: row.eligibleViews })));
  const bySubmission = new Map<string, number>();
  for (const row of qualifying) {
    const userAmount = userAmounts.get(row.userId) ?? 0;
    const split = allocatePrizePool(userAmount, row.clips.map((id) => ({ id, weight: viewsBySubmission.get(id) ?? 0 })));
    for (const [submissionId, cents] of split) bySubmission.set(submissionId, cents);
  }

  return {
    bySubmission,
    byUser: userAmounts,
    eligibleViewsBySubmission: viewsBySubmission,
    qualifyingUserIds: new Set(qualifying.map((row) => row.userId)),
    distributedCents: [...bySubmission.values()].reduce((sum, cents) => sum + cents, 0),
  };
}

export type PricedSubmission = EligibleSubmission & {
  platform: string;
  submittedAt: Date;
  approvedAt: Date | null;
  payoutFrozen?: boolean;
};

export type ModelEarningsInput = {
  paymentModel: "CPM" | "FLAT_PER_POST" | "RETAINER" | "POOL";
  poolCents: number;
  threshold: number;
  campaignRateCents: number;
  platformRateCents?: Record<string, number> | null;
  flatAmountCents?: number | null;
  flatMinimumViews?: number | null;
  retainerAmountCents?: number | null;
  retainerCycleDays?: number | null;
  minimumClipCents?: number | null;
  maximumClipCents?: number | null;
  earningsWindowDays?: number;
  asOf: Date;
  submissions: PricedSubmission[];
};

export type ModelEarningsResult = {
  bySubmission: Map<string, number>;
  byUser: Map<string, number>;
  eligibleViewsBySubmission: Map<string, number>;
  qualifyingUserIds: Set<string>;
  distributedCents: number;
};

function amountFromCents(input: { cents: number; minimum: number | null | undefined; maximum: number | null | undefined }) {
  let amount = Math.max(0, Math.trunc(input.cents));
  if (input.minimum && amount > 0 && amount < input.minimum) return 0;
  if (input.maximum !== null && input.maximum !== undefined) amount = Math.min(amount, input.maximum);
  return Math.max(0, amount);
}

function aggregateCapped(poolCents: number, rows: { id: string; userId: string; amountCents: number }[]): ModelEarningsResult {
  const total = rows.reduce((sum, row) => sum + row.amountCents, 0);
  const capped = total > Math.max(0, poolCents)
    ? allocatePrizePool(poolCents, rows.map((row) => ({ id: row.id, weight: row.amountCents })))
    : new Map(rows.map((row) => [row.id, row.amountCents]));
  const bySubmission = new Map<string, number>();
  const byUser = new Map<string, number>();
  for (const row of rows) {
    const amount = capped.get(row.id) ?? 0;
    bySubmission.set(row.id, amount);
    byUser.set(row.userId, (byUser.get(row.userId) ?? 0) + amount);
  }
  return {
    bySubmission,
    byUser,
    eligibleViewsBySubmission: new Map(),
    qualifyingUserIds: new Set(rows.filter((row) => (bySubmission.get(row.id) ?? 0) > 0).map((row) => row.userId)),
    distributedCents: [...bySubmission.values()].reduce((sum, cents) => sum + cents, 0),
  };
}

export function calculateModelEarnings(input: ModelEarningsInput): ModelEarningsResult {
  const viewsBySubmission = new Map(input.submissions.map((submission) => [submission.id, eligibleViews(submission.views, submission.baselineViews)]));
  const active = input.submissions.filter((submission) => !submission.payoutFrozen);
  const withinWindow = (submission: PricedSubmission) => !input.earningsWindowDays || input.asOf.getTime() <= submission.submittedAt.getTime() + input.earningsWindowDays * 86_400_000;

  if (input.paymentModel === "POOL") {
    const result = calculatePrizePoolEarnings({ poolCents: input.poolCents, threshold: input.threshold, submissions: active });
    return { ...result, eligibleViewsBySubmission: viewsBySubmission };
  }

  if (input.paymentModel === "RETAINER") {
    const cycleDays = Math.max(1, input.retainerCycleDays ?? 30);
    const cycleMs = cycleDays * 86_400_000;
    const rows = active.flatMap((submission) => {
      if (!submission.approvedAt || !withinWindow(submission)) return [];
      const completed = Math.min(12, Math.max(0, Math.floor((input.asOf.getTime() - submission.approvedAt.getTime()) / cycleMs)));
      if (completed < 1) return [];
      const cents = (input.retainerAmountCents ?? 0) * completed;
      const amountCents = amountFromCents({ cents, minimum: input.minimumClipCents, maximum: input.maximumClipCents });
      return amountCents > 0 ? [{ id: submission.id, userId: submission.userId, amountCents }] : [];
    });
    const result = aggregateCapped(input.poolCents, rows);
    result.eligibleViewsBySubmission = viewsBySubmission;
    return result;
  }

  const rows = active.flatMap((submission) => {
    const views = viewsBySubmission.get(submission.id) ?? 0;
    if (views < (input.paymentModel === "FLAT_PER_POST" ? (input.flatMinimumViews ?? input.threshold) : input.threshold)) return [];
    if (!withinWindow(submission)) return [];
    const platformRate = input.platformRateCents?.[submission.platform] ?? input.platformRateCents?.[submission.platform.toLowerCase()] ?? null;
    const rate = platformRate ?? input.campaignRateCents;
    const cents = input.paymentModel === "FLAT_PER_POST" ? (input.flatAmountCents ?? 0) : Math.floor(views / 1000) * rate;
    const amountCents = amountFromCents({ cents, minimum: input.minimumClipCents, maximum: input.maximumClipCents });
    return amountCents > 0 ? [{ id: submission.id, userId: submission.userId, amountCents }] : [];
  });
  const result = aggregateCapped(input.poolCents, rows);
  result.eligibleViewsBySubmission = viewsBySubmission;
  return result;
}

export function feeSplit(grossCents: number, feeBps: number) {
  const gross = Math.max(0, Math.trunc(grossCents));
  const feeCents = Math.min(gross, Math.round(gross * Math.max(0, feeBps) / 10_000));
  return { grossCents: gross, feeCents, netCents: gross - feeCents };
}
