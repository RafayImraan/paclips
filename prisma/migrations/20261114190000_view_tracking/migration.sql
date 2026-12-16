ALTER TABLE "Submission"
  ADD COLUMN "lastViewSyncAt" TIMESTAMP(3),
  ADD COLUMN "nextViewSyncAt" TIMESTAMP(3),
  ADD COLUMN "viewSyncFailures" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "ViewSnapshot"
  ADD COLUMN "evidenceUrl" TEXT;

CREATE INDEX "Submission_status_nextViewSyncAt_idx"
  ON "Submission"("status", "nextViewSyncAt");
