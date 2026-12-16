-- PACLIPS core rules: prize pools, OTP instructions, resubmissions, final leaderboards.

ALTER TABLE "Campaign"
  ADD COLUMN "entryViewsThreshold" INTEGER NOT NULL DEFAULT 20000,
  ADD COLUMN "targetPrizePoolCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "fundedCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "fundingConfirmedAt" TIMESTAMP(3),
  ADD COLUMN "requirePostingOtp" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "postingInstructions" TEXT,
  ADD COLUMN "allowResubmission" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "finalChecksApprovedAt" TIMESTAMP(3),
  ADD COLUMN "finalChecksApprovedById" TEXT,
  ADD COLUMN "finalizedAt" TIMESTAMP(3),
  ADD COLUMN "finalPoolCents" INTEGER,
  ADD COLUMN "distributedCents" INTEGER,
  ADD COLUMN "qualifiedCreators" INTEGER,
  ADD COLUMN "leaderboardLockedAt" TIMESTAMP(3),
  ADD COLUMN "termsReviewedAt" TIMESTAMP(3),
  ADD COLUMN "termsReviewedById" TEXT;

UPDATE "Campaign"
SET "targetPrizePoolCents" = "budgetCents",
    "fundedCents" = "budgetCents",
    "finalPoolCents" = CASE WHEN "status" = 'COMPLETED' THEN "budgetCents" ELSE NULL END,
    "distributedCents" = CASE WHEN "status" = 'COMPLETED' THEN "spentCents" ELSE NULL END
WHERE "targetPrizePoolCents" = 0;

UPDATE "Campaign" c
SET "qualifiedCreators" = (
  SELECT COUNT(DISTINCT s."userId") FROM "Submission" s
  WHERE s."campaignId" = c."id" AND s."status" = 'APPROVED'
)
WHERE c."status" = 'COMPLETED';

UPDATE "Campaign"
SET "finalChecksApprovedAt" = COALESCE("updatedAt", NOW()),
    "finalizedAt" = COALESCE("updatedAt", NOW()),
    "leaderboardLockedAt" = COALESCE("updatedAt", NOW())
WHERE "status" = 'COMPLETED' AND "finalizedAt" IS NULL;

ALTER TABLE "Submission"
  ADD COLUMN "parentSubmissionId" TEXT,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "otpReference" TEXT;

ALTER TABLE "Submission"
  ADD CONSTRAINT "Submission_parentSubmissionId_fkey"
  FOREIGN KEY ("parentSubmissionId") REFERENCES "Submission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Submission_parentSubmissionId_idx" ON "Submission"("parentSubmissionId");

ALTER TABLE "Earning"
  ADD COLUMN "eligibleViews" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "qualified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "finalized" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Earning" e
SET "eligibleViews" = GREATEST(0, (
      SELECT COALESCE(v."views", 0) FROM "ViewSnapshot" v
      WHERE v."submissionId" = e."submissionId"
      ORDER BY v."capturedAt" DESC, v."id" DESC LIMIT 1
    ) - s."baselineViews"),
    "qualified" = e."amountCents" > 0,
    "finalized" = true
FROM "Submission" s
WHERE s."id" = e."submissionId";

ALTER TABLE "Brand"
  ADD COLUMN "rejectionReason" TEXT,
  ADD COLUMN "reviewedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedById" TEXT;

ALTER TABLE "Lead"
  ADD COLUMN "convertedBrandId" TEXT,
  ADD COLUMN "convertedUserId" TEXT,
  ADD COLUMN "convertedAt" TIMESTAMP(3),
  ADD COLUMN "convertedById" TEXT;

ALTER TABLE "Lead"
  ADD CONSTRAINT "Lead_convertedBrandId_key" UNIQUE ("convertedBrandId");

WITH ranked AS (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "payoutId" ORDER BY "createdAt", "id") AS rn
  FROM "Transaction" WHERE "payoutId" IS NOT NULL
)
DELETE FROM "Transaction" WHERE "id" IN (SELECT "id" FROM ranked WHERE rn > 1);

ALTER TABLE "Transaction"
  ADD CONSTRAINT "Transaction_payoutId_key" UNIQUE ("payoutId");

CREATE TABLE "PostingInstructionOtp" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "codePreview" TEXT,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "verifiedAt" TIMESTAMP(3),

  CONSTRAINT "PostingInstructionOtp_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PostingInstructionOtp_campaignId_userId_key" ON "PostingInstructionOtp"("campaignId", "userId");
CREATE INDEX "PostingInstructionOtp_userId_expiresAt_idx" ON "PostingInstructionOtp"("userId", "expiresAt");

ALTER TABLE "PostingInstructionOtp"
  ADD CONSTRAINT "PostingInstructionOtp_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PostingInstructionOtp"
  ADD CONSTRAINT "PostingInstructionOtp_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SubmissionFeedback" (
  "id" TEXT NOT NULL,
  "submissionId" TEXT NOT NULL,
  "actorId" TEXT,
  "kind" TEXT NOT NULL,
  "note" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SubmissionFeedback_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SubmissionFeedback_submissionId_createdAt_idx" ON "SubmissionFeedback"("submissionId", "createdAt");

ALTER TABLE "SubmissionFeedback"
  ADD CONSTRAINT "SubmissionFeedback_submissionId_fkey"
  FOREIGN KEY ("submissionId") REFERENCES "Submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SubmissionFeedback"
  ADD CONSTRAINT "SubmissionFeedback_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "CampaignLeaderboardEntry" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "rank" INTEGER NOT NULL,
  "eligibleViews" INTEGER NOT NULL,
  "approvedClips" INTEGER NOT NULL,
  "qualified" BOOLEAN NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CampaignLeaderboardEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CampaignLeaderboardEntry_campaignId_userId_key" ON "CampaignLeaderboardEntry"("campaignId", "userId");
CREATE UNIQUE INDEX "CampaignLeaderboardEntry_campaignId_rank_key" ON "CampaignLeaderboardEntry"("campaignId", "rank");
CREATE INDEX "CampaignLeaderboardEntry_campaignId_rank_idx" ON "CampaignLeaderboardEntry"("campaignId", "rank");

ALTER TABLE "CampaignLeaderboardEntry"
  ADD CONSTRAINT "CampaignLeaderboardEntry_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignLeaderboardEntry"
  ADD CONSTRAINT "CampaignLeaderboardEntry_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
