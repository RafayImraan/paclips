CREATE TYPE "CampaignPaymentModel" AS ENUM ('CPM', 'FLAT_PER_POST');
CREATE TYPE "CampaignAccessType" AS ENUM ('OPEN', 'APPLICATION', 'PRIVATE');
CREATE TYPE "CampaignReviewMode" AS ENUM ('ADMIN', 'BRAND');
CREATE TYPE "CampaignApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'NOT_ELIGIBLE');
CREATE TYPE "SubmissionAppealStatus" AS ENUM ('PENDING', 'UPHELD', 'OVERTURNED');

ALTER TABLE "Campaign"
  ADD COLUMN "paymentModel" "CampaignPaymentModel" NOT NULL DEFAULT 'CPM',
  ADD COLUMN "flatAmountCents" INTEGER,
  ADD COLUMN "flatMinimumViews" INTEGER,
  ADD COLUMN "minimumClipCents" INTEGER,
  ADD COLUMN "maximumClipCents" INTEGER,
  ADD COLUMN "platformRateCents" JSONB,
  ADD COLUMN "accessType" "CampaignAccessType" NOT NULL DEFAULT 'OPEN',
  ADD COLUMN "inviteToken" TEXT,
  ADD COLUMN "applicationQuestions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "reviewMode" "CampaignReviewMode" NOT NULL DEFAULT 'ADMIN',
  ADD COLUMN "trackFromSubmission" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "earningsWindowDays" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "earningPeriodDays" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "holdDays" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "creatorFeeBps" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "submissionWindowMinutes" INTEGER;

ALTER TABLE "Submission"
  ADD COLUMN "baselineViews" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "socialAccountId" TEXT,
  ADD COLUMN "appealStatus" "SubmissionAppealStatus",
  ADD COLUMN "appealReason" TEXT,
  ADD COLUMN "appealedAt" TIMESTAMP(3);

ALTER TABLE "Earning"
  ADD COLUMN "grossAmountCents" INTEGER,
  ADD COLUMN "feeAmountCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "settlesAt" TIMESTAMP(3),
  ADD COLUMN "reversedAt" TIMESTAMP(3);

ALTER TABLE "Payout"
  ADD COLUMN "feeCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "netAmountCents" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Transaction"
  ADD COLUMN "userId" TEXT,
  ADD COLUMN "earningId" TEXT;

CREATE TABLE "CampaignApplication" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "socialAccountId" TEXT NOT NULL,
  "answers" JSONB NOT NULL,
  "status" "CampaignApplicationStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CampaignApplication_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Campaign_inviteToken_key" ON "Campaign"("inviteToken");
CREATE UNIQUE INDEX "CampaignApplication_campaignId_userId_key" ON "CampaignApplication"("campaignId", "userId");
CREATE INDEX "CampaignApplication_campaignId_status_createdAt_idx" ON "CampaignApplication"("campaignId", "status", "createdAt");
CREATE INDEX "CampaignApplication_userId_status_idx" ON "CampaignApplication"("userId", "status");
CREATE INDEX "Transaction_userId_createdAt_idx" ON "Transaction"("userId", "createdAt");
CREATE INDEX "Transaction_earningId_createdAt_idx" ON "Transaction"("earningId", "createdAt");

ALTER TABLE "CampaignApplication" ADD CONSTRAINT "CampaignApplication_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignApplication" ADD CONSTRAINT "CampaignApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignApplication" ADD CONSTRAINT "CampaignApplication_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_earningId_fkey" FOREIGN KEY ("earningId") REFERENCES "Earning"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TYPE "TransactionProvider" ADD VALUE 'INTERNAL_LEDGER';
