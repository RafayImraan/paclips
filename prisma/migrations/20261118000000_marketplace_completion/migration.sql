CREATE TYPE "CampaignMilestoneType" AS ENUM ('LOW_BUDGET', 'EXHAUSTED', 'ENDED');
CREATE TYPE "SocialVerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

ALTER TABLE "User" ADD COLUMN "suspendedAt" TIMESTAMP(3);
ALTER TABLE "Campaign" ADD COLUMN "requireVerifiedSocial" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Payout" ADD COLUMN "payoutMethodId" TEXT;

CREATE TABLE "PayoutMethod" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "encryptedDetails" TEXT NOT NULL,
    "maskedDetails" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PayoutMethod_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PayoutAllocation" (
    "id" TEXT NOT NULL,
    "payoutId" TEXT NOT NULL,
    "earningId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PayoutAllocation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SocialVerificationRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "handle" TEXT NOT NULL,
    "verificationCode" TEXT NOT NULL,
    "status" "SocialVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    CONSTRAINT "SocialVerificationRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CampaignMilestone" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "type" "CampaignMilestoneType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CampaignMilestone_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InboundEmailReceipt" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InboundEmailReceipt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LeadRateLimitBucket" (
    "keyHash" TEXT NOT NULL,
    "windowStartedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestsInWindow" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "LeadRateLimitBucket_pkey" PRIMARY KEY ("keyHash")
);

CREATE UNIQUE INDEX "PayoutAllocation_payoutId_earningId_key" ON "PayoutAllocation"("payoutId", "earningId");
CREATE INDEX "PayoutMethod_userId_createdAt_idx" ON "PayoutMethod"("userId", "createdAt");
CREATE INDEX "PayoutAllocation_earningId_createdAt_idx" ON "PayoutAllocation"("earningId", "createdAt");
CREATE UNIQUE INDEX "SocialVerificationRequest_verificationCode_key" ON "SocialVerificationRequest"("verificationCode");
CREATE INDEX "SocialVerificationRequest_userId_status_createdAt_idx" ON "SocialVerificationRequest"("userId", "status", "createdAt");
CREATE UNIQUE INDEX "CampaignMilestone_campaignId_type_key" ON "CampaignMilestone"("campaignId", "type");
CREATE INDEX "CampaignMilestone_type_createdAt_idx" ON "CampaignMilestone"("type", "createdAt");
CREATE INDEX "InboundEmailReceipt_createdAt_idx" ON "InboundEmailReceipt"("createdAt");
CREATE INDEX "LeadRateLimitBucket_windowStartedAt_idx" ON "LeadRateLimitBucket"("windowStartedAt");

ALTER TABLE "PayoutMethod" ADD CONSTRAINT "PayoutMethod_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayoutAllocation" ADD CONSTRAINT "PayoutAllocation_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "Payout"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayoutAllocation" ADD CONSTRAINT "PayoutAllocation_earningId_fkey" FOREIGN KEY ("earningId") REFERENCES "Earning"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SocialVerificationRequest" ADD CONSTRAINT "SocialVerificationRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignMilestone" ADD CONSTRAINT "CampaignMilestone_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Payout" ADD CONSTRAINT "Payout_payoutMethodId_fkey" FOREIGN KEY ("payoutMethodId") REFERENCES "PayoutMethod"("id") ON DELETE SET NULL ON UPDATE CASCADE;
