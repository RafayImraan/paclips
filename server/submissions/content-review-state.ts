export const CONTENT_REVIEW_ACCESS_WINDOW_MS = 48 * 60 * 60 * 1000;

export type ContentReviewStatus =
  | "LEGACY"
  | "PENDING_REVIEW"
  | "NEEDS_PUBLIC_ACCESS"
  | "MANUAL_REVIEW_REQUIRED"
  | "PASSED"
  | "CHANGES_REQUESTED"
  | "REJECTED";

export type ContentReviewDecision = "PASSED" | "CHANGES_REQUESTED" | "REJECTED" | "NEEDS_PUBLIC_ACCESS" | "MANUAL_REVIEW_REQUIRED";

const reviewerQueueStates = new Set<ContentReviewStatus>([
  "PENDING_REVIEW",
  "NEEDS_PUBLIC_ACCESS",
  "MANUAL_REVIEW_REQUIRED",
  "CHANGES_REQUESTED",
]);

export function canReviewContent(status: ContentReviewStatus) {
  return reviewerQueueStates.has(status);
}

export function contentReviewDecisionStatus(
  current: ContentReviewStatus,
  decision: ContentReviewDecision,
): ContentReviewStatus | null {
  if (current === "PASSED" && ["NEEDS_PUBLIC_ACCESS", "MANUAL_REVIEW_REQUIRED"].includes(decision)) return decision;
  if (!canReviewContent(current)) return null;
  return decision;
}

export function accessWindowExpired(status: ContentReviewStatus, expiresAt: Date | null, now: Date) {
  return status === "NEEDS_PUBLIC_ACCESS" && Boolean(expiresAt && expiresAt <= now);
}

export function accessWindowExpiryStatus(status: ContentReviewStatus, expiresAt: Date | null, now: Date): ContentReviewStatus | null {
  return accessWindowExpired(status, expiresAt, now) ? "MANUAL_REVIEW_REQUIRED" : null;
}

export function creatorPublicReportStatus(status: ContentReviewStatus): ContentReviewStatus | null {
  return status === "NEEDS_PUBLIC_ACCESS" ? "MANUAL_REVIEW_REQUIRED" : null;
}

export function contentIncidentStatus(status: ContentReviewStatus): ContentReviewStatus | null {
  return status === "PASSED" ? "MANUAL_REVIEW_REQUIRED" : null;
}
