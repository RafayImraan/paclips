export function campaignRejectReasonOptions(brief: string, rules: unknown) {
  const configured = typeof rules === "object" && rules !== null && "dont" in rules ? (rules as { dont?: unknown }).dont : null;
  const explicitRules = Array.isArray(configured) ? configured.filter((value): value is string => typeof value === "string") : [];
  const briefPhrases = brief.split(/[.!?\n]+/).map((value) => value.trim()).filter((value) => value.length >= 8 && value.length <= 160);
  return [...new Set([...explicitRules, ...briefPhrases].map((value) => value.trim()).filter(Boolean))].slice(0, 30);
}

export function rejectionReasonMatchesBrief(brief: string, rules: unknown, reason: string) {
  const normalized = reason.trim().toLocaleLowerCase();
  if (normalized.length < 8) return false;
  const configured = typeof rules === "object" && rules !== null && "dont" in rules ? (rules as { dont?: unknown }).dont : null;
  const explicitRules = Array.isArray(configured) ? configured.filter((value): value is string => typeof value === "string") : [];
  const normalizedBrief = brief.toLocaleLowerCase().replace(/\s+/g, " ");
  const compactReason = normalized.replace(/\s+/g, " ");
  return explicitRules.some((rule) => rule.trim().toLocaleLowerCase().replace(/\s+/g, " ") === compactReason) || normalizedBrief.includes(compactReason);
}
