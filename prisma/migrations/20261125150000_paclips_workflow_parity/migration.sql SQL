ALTER TYPE "CampaignPaymentModel" ADD VALUE IF NOT EXISTS 'RETAINER';
ALTER TYPE "CampaignPaymentModel" ADD VALUE IF NOT EXISTS 'POOL';
ALTER TYPE "TransactionType" ADD VALUE IF NOT EXISTS 'PLATFORM_FEE';

CREATE TYPE "DraftStatus" AS ENUM ('PENDING', 'NEEDS_CHANGES', 'APPROVED', 'POSTED', 'REJECTED');
CREATE TYPE "EarningPhase" AS ENUM ('QUEUED', 'ARRIVING', 'RECEIVED');
CREATE TYPE "WalletEntryType" AS ENUM ('CREDIT', 'RESERVE', 'RELEASE', 'DEBIT');
CREATE TYPE "BrandRole" AS ENUM ('ADMIN', 'MODERATOR');

ALTER TABLE "Campaign" ALTER COLUMN "requireVerifiedSocial" SET DEFAULT true;

ALTER TABLE "Campaign"
  ADD COLUMN "retainerAmountCents" INTEGER,
  ADD COLUMN "retainerCycleDays" INTEGER,
  ADD COLUMN "platformFeeBps" INTEGER NOT NULL DEFAULT 1000,
  ADD COLUMN "platformFeeCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "modelLockedAt" TIMESTAMP(3),
  ADD COLUMN "draftApprovalRequired" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "autoFlagThreshold" INTEGER NOT NULL DEFAULT 70,
  ADD COLUMN "reviewDeadlineHours" INTEGER NOT NULL DEFAULT 48,
  ADD COLUMN "budgetPausedByOverdue" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Campaign" ALTER COLUMN "creatorFeeBps" SET DEFAULT 1000;
ALTER TABLE "Campaign" ALTER COLUMN "submissionWindowMinutes" SET DEFAULT 30;

ALTER TABLE "Submission"
  ADD COLUMN "approvedAt" TIMESTAMP(3),
  ADD COLUMN "rejectedAt" TIMESTAMP(3),
  ADD COLUMN "botScore" INTEGER,
  ADD COLUMN "botScoredAt" TIMESTAMP(3),
  ADD COLUMN "engagementRateBps" INTEGER,
  ADD COLUMN "viewCurve" JSONB,
  ADD COLUMN "payoutFrozen" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "reviewDueAt" TIMESTAMP(3),
  ADD COLUMN "overdueAt" TIMESTAMP(3),
  ADD COLUMN "draftId" TEXT;

ALTER TABLE "Earning"
  ADD COLUMN "phase" "EarningPhase" NOT NULL DEFAULT 'QUEUED',
  ADD COLUMN "holdUntil" TIMESTAMP(3),
  ADD COLUMN "roundEndsAt" TIMESTAMP(3),
  ADD COLUMN "lockedAt" TIMESTAMP(3),
  ADD COLUMN "walletCreditedAt" TIMESTAMP(3),
  ADD COLUMN "feeBpsApplied" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Payout" ADD COLUMN "walletDebitedAt" TIMESTAMP(3);

UPDATE "Submission"
SET "approvedAt" = COALESCE("updatedAt", "submittedAt")
WHERE "status" = 'APPROVED' AND "approvedAt" IS NULL;

UPDATE "Submission"
SET "rejectedAt" = COALESCE("updatedAt", "submittedAt")
WHERE "status" = 'REJECTED' AND "rejectedAt" IS NULL;

UPDATE "Earning" e
SET "grossAmountCents" = COALESCE(e."grossAmountCents", e."amountCents"),
    "lockedAt" = COALESCE(e."lockedAt", e."calculatedAt", NOW()),
    "feeBpsApplied" = CASE WHEN e."feeAmountCents" > 0 THEN 1000 ELSE 0 END
WHERE e."finalized" = true;

UPDATE "Earning" e
SET "walletCreditedAt" = COALESCE(p."requestedAt", NOW())
FROM "PayoutAllocation" pa
JOIN "Payout" p ON p."id" = pa."payoutId"
WHERE pa."earningId" = e."id" AND p."status" IN ('REQUESTED', 'APPROVED', 'PAID') AND e."walletCreditedAt" IS NULL;

UPDATE "Earning"
SET "phase" = CASE
  WHEN "status" = 'PAID' OR "walletCreditedAt" IS NOT NULL OR ("settlesAt" IS NOT NULL AND "settlesAt" <= NOW()) THEN 'RECEIVED'::"EarningPhase"
  WHEN "status" = 'APPROVED' THEN 'ARRIVING'::"EarningPhase"
  ELSE 'QUEUED'::"EarningPhase"
END;

UPDATE "Payout"
SET "walletDebitedAt" = COALESCE("processedAt", "requestedAt")
WHERE "status" = 'PAID' AND "walletDebitedAt" IS NULL;

CREATE TABLE "DraftSubmission" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "socialAccountId" TEXT,
  "status" "DraftStatus" NOT NULL DEFAULT 'PENDING',
  "version" INTEGER NOT NULL DEFAULT 1,
  "fileName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "fileData" BYTEA NOT NULL,
  "note" TEXT,
  "reviewNote" TEXT,
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DraftSubmission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BrandMember" (
  "id" TEXT NOT NULL,
  "brandId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" "BrandRole" NOT NULL DEFAULT 'MODERATOR',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BrandMember_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BrandBan" (
  "id" TEXT NOT NULL,
  "brandId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BrandBan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CreatorWallet" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "availableCents" INTEGER NOT NULL DEFAULT 0,
  "reservedCents" INTEGER NOT NULL DEFAULT 0,
  "paidCents" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreatorWallet_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WalletEntry" (
  "id" TEXT NOT NULL,
  "walletId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" "WalletEntryType" NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "reference" TEXT,
  "earningId" TEXT,
  "payoutId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WalletEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DraftSubmission_campaignId_userId_status_idx" ON "DraftSubmission"("campaignId", "userId", "status");
CREATE INDEX "DraftSubmission_status_createdAt_idx" ON "DraftSubmission"("status", "createdAt");
CREATE UNIQUE INDEX "BrandMember_brandId_userId_key" ON "BrandMember"("brandId", "userId");
CREATE INDEX "BrandMember_userId_role_idx" ON "BrandMember"("userId", "role");
CREATE UNIQUE INDEX "BrandBan_brandId_userId_key" ON "BrandBan"("brandId", "userId");
CREATE INDEX "BrandBan_brandId_active_idx" ON "BrandBan"("brandId", "active");
CREATE UNIQUE INDEX "CreatorWallet_userId_key" ON "CreatorWallet"("userId");
CREATE INDEX "WalletEntry_walletId_createdAt_idx" ON "WalletEntry"("walletId", "createdAt");
CREATE INDEX "WalletEntry_earningId_idx" ON "WalletEntry"("earningId");
CREATE INDEX "WalletEntry_payoutId_idx" ON "WalletEntry"("payoutId");
CREATE INDEX "Submission_draftId_idx" ON "Submission"("draftId");

ALTER TABLE "Submission" ADD CONSTRAINT "Submission_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "DraftSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DraftSubmission" ADD CONSTRAINT "DraftSubmission_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DraftSubmission" ADD CONSTRAINT "DraftSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DraftSubmission" ADD CONSTRAINT "DraftSubmission_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DraftSubmission" ADD CONSTRAINT "DraftSubmission_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BrandMember" ADD CONSTRAINT "BrandMember_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BrandMember" ADD CONSTRAINT "BrandMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BrandBan" ADD CONSTRAINT "BrandBan_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BrandBan" ADD CONSTRAINT "BrandBan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BrandBan" ADD CONSTRAINT "BrandBan_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CreatorWallet" ADD CONSTRAINT "CreatorWallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WalletEntry" ADD CONSTRAINT "WalletEntry_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "CreatorWallet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WalletEntry" ADD CONSTRAINT "WalletEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WalletEntry" ADD CONSTRAINT "WalletEntry_earningId_fkey" FOREIGN KEY ("earningId") REFERENCES "Earning"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WalletEntry" ADD CONSTRAINT "WalletEntry_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "Payout"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "CreatorWallet" ("id", "userId")
SELECT CONCAT('wallet_', "id"), "id" FROM "User"
ON CONFLICT ("userId") DO NOTHING;

INSERT INTO "WalletEntry" ("id", "walletId", "userId", "type", "amountCents", "reference", "earningId")
SELECT CONCAT('wallet_credit_', e."id"), w."id", e."submissionUserId", 'CREDIT'::"WalletEntryType", GREATEST(0, e."amountCents" - e."feeAmountCents"), e."id", e."id"
FROM (
  SELECT e."id", e."amountCents", e."feeAmountCents", s."userId" AS "submissionUserId"
  FROM "Earning" e
  JOIN "Submission" s ON s."id" = e."submissionId"
  WHERE e."walletCreditedAt" IS NOT NULL AND e."status" <> 'PAID'
) e
JOIN "CreatorWallet" w ON w."userId" = e."submissionUserId"
ON CONFLICT ("id") DO NOTHING;

UPDATE "CreatorWallet" w
SET "reservedCents" = COALESCE((
  SELECT SUM(CASE WHEN p."netAmountCents" > 0 THEN p."netAmountCents" ELSE GREATEST(0, p."amountCents" - p."feeCents") END)
  FROM "Payout" p
  WHERE p."userId" = w."userId" AND p."status" IN ('REQUESTED', 'APPROVED')
), 0);

UPDATE "CreatorWallet" w
SET "paidCents" = COALESCE((
  SELECT SUM(CASE WHEN p."netAmountCents" > 0 THEN p."netAmountCents" ELSE GREATEST(0, p."amountCents" - p."feeCents") END)
  FROM "Payout" p
  WHERE p."userId" = w."userId" AND p."status" = 'PAID'
), 0);

INSERT INTO "WalletEntry" ("id", "walletId", "userId", "type", "amountCents", "reference", "payoutId")
SELECT CONCAT('wallet_reserve_', p."id"), w."id", p."userId", 'RESERVE'::"WalletEntryType",
       CASE WHEN p."netAmountCents" > 0 THEN p."netAmountCents" ELSE GREATEST(0, p."amountCents" - p."feeCents") END,
       p."id", p."id"
FROM "Payout" p
JOIN "CreatorWallet" w ON w."userId" = p."userId"
WHERE p."status" IN ('REQUESTED', 'APPROVED')
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "WalletEntry" ("id", "walletId", "userId", "type", "amountCents", "reference", "payoutId")
SELECT CONCAT('wallet_debit_', p."id"), w."id", p."userId", 'DEBIT'::"WalletEntryType",
       CASE WHEN p."netAmountCents" > 0 THEN p."netAmountCents" ELSE GREATEST(0, p."amountCents" - p."feeCents") END,
       p."id", p."id"
FROM "Payout" p
JOIN "CreatorWallet" w ON w."userId" = p."userId"
WHERE p."status" = 'PAID'
ON CONFLICT ("id") DO NOTHING;
