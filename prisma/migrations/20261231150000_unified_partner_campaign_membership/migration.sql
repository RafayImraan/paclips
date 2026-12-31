CREATE TABLE "PartnerCampaignMember" (
  "id" TEXT NOT NULL,
  "partnerCampaignId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "status" "MemberStatus" NOT NULL DEFAULT 'JOINED',
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PartnerCampaignMember_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PartnerCampaignMember_partnerCampaignId_userId_key"
  ON "PartnerCampaignMember"("partnerCampaignId", "userId");
CREATE INDEX "PartnerCampaignMember_userId_status_idx"
  ON "PartnerCampaignMember"("userId", "status");

ALTER TABLE "PartnerCampaignMember"
  ADD CONSTRAINT "PartnerCampaignMember_partnerCampaignId_fkey"
  FOREIGN KEY ("partnerCampaignId") REFERENCES "PartnerCampaign"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PartnerCampaignMember"
  ADD CONSTRAINT "PartnerCampaignMember_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
