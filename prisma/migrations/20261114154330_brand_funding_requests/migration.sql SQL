/*
  Warnings:

  - A unique constraint covering the columns `[fundingRequestId]` on the table `Transaction` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "FundingRequestStatus" AS ENUM ('REQUESTED', 'RECEIVED', 'REJECTED');

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "fundingRequestId" TEXT;

-- CreateTable
CREATE TABLE "FundingRequest" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "campaignId" TEXT,
    "amountCents" INTEGER NOT NULL,
    "status" "FundingRequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "reference" TEXT,
    "adminNote" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FundingRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FundingRequest_brandId_status_requestedAt_idx" ON "FundingRequest"("brandId", "status", "requestedAt");

-- CreateIndex
CREATE INDEX "FundingRequest_campaignId_status_idx" ON "FundingRequest"("campaignId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_fundingRequestId_key" ON "Transaction"("fundingRequestId");

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_fundingRequestId_fkey" FOREIGN KEY ("fundingRequestId") REFERENCES "FundingRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingRequest" ADD CONSTRAINT "FundingRequest_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingRequest" ADD CONSTRAINT "FundingRequest_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
