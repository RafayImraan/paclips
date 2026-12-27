CREATE TYPE "ContentReviewStatus" AS ENUM (
  'LEGACY',
  'PENDING_REVIEW',
  'NEEDS_PUBLIC_ACCESS',
  'MANUAL_REVIEW_REQUIRED',
  'PASSED',
  'CHANGES_REQUESTED',
  'REJECTED'
);

ALTER TABLE "Submission"
  ADD COLUMN "contentReviewStatus" "ContentReviewStatus",
  ADD COLUMN "contentReviewNote" TEXT,
  ADD COLUMN "contentReviewedAt" TIMESTAMP(3),
  ADD COLUMN "contentReviewPassedAt" TIMESTAMP(3),
  ADD COLUMN "contentReviewedById" TEXT,
  ADD COLUMN "accessRequestedAt" TIMESTAMP(3),
  ADD COLUMN "accessWindowExpiresAt" TIMESTAMP(3),
  ADD COLUMN "creatorReportedPublicAt" TIMESTAMP(3),
  ADD COLUMN "contentReviewIncidentAt" TIMESTAMP(3),
  ADD COLUMN "contentReviewIncidentNote" TEXT;

UPDATE "Submission"
SET "contentReviewStatus" = CASE
  WHEN "status" = 'PENDING' THEN 'PENDING_REVIEW'::"ContentReviewStatus"
  ELSE 'LEGACY'::"ContentReviewStatus"
END;

ALTER TABLE "Submission"
  ALTER COLUMN "contentReviewStatus" SET DEFAULT 'PENDING_REVIEW',
  ALTER COLUMN "contentReviewStatus" SET NOT NULL;

CREATE INDEX "Submission_contentReviewStatus_accessWindowExpiresAt_idx"
  ON "Submission"("contentReviewStatus", "accessWindowExpiresAt");

ALTER TABLE "Submission" ADD CONSTRAINT "Submission_contentReviewedById_fkey"
  FOREIGN KEY ("contentReviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
