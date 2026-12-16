export type EarningsCandidate = {
  id: string;
  views: number;
  earning: { amountCents: number; status: string } | null;
  reservedCents?: number;
  targetCents?: number;
};

/** Reserves already-paid amounts first, then allocates the remaining campaign budget in order. */
export function allocateCampaignEarnings(
  candidates: EarningsCandidate[],
  budgetCents: number,
  payPer1kCents: number,
) {
  const allocations = new Map<string, number>();
  let allocatedCents = 0;
  let remaining = budgetCents;

  for (const candidate of candidates) {
    if (candidate.earning?.status !== "PAID") continue;
    allocations.set(candidate.id, candidate.earning.amountCents);
    allocatedCents += candidate.earning.amountCents;
    remaining = Math.max(0, remaining - candidate.earning.amountCents);
  }

  for (const candidate of candidates) {
    if (candidate.earning?.status === "PAID") continue;
    if ((candidate.reservedCents ?? 0) <= 0) continue;
    const raw = candidate.targetCents ?? Math.floor(Math.max(0, candidate.views) / 1000) * payPer1kCents;
    const amountCents = Math.max(candidate.reservedCents ?? 0, Math.min(raw, remaining));
    allocations.set(candidate.id, amountCents);
    remaining = Math.max(0, remaining - amountCents);
    allocatedCents += amountCents;
  }

  for (const candidate of candidates) {
    if (candidate.earning?.status === "PAID" || (candidate.reservedCents ?? 0) > 0) continue;
    const raw = candidate.targetCents ?? Math.floor(Math.max(0, candidate.views) / 1000) * payPer1kCents;
    const amountCents = Math.min(raw, remaining);
    allocations.set(candidate.id, amountCents);
    remaining -= amountCents;
    allocatedCents += amountCents;
  }

  return { allocations, allocatedCents };
}
