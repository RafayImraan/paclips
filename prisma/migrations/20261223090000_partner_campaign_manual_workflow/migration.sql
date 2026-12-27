CREATE TYPE "PartnerCreatorEligibility" AS ENUM ('REVIEW_REQUIRED', 'PK_ALLOWED', 'PK_EXCLUDED');
CREATE TYPE "PartnerCampaignReviewStatus" AS ENUM ('REVIEW_REQUIRED', 'APPROVED', 'REJECTED');
CREATE TYPE "PartnerSubmissionMode" AS ENUM ('PUBLIC_URL', 'CONTENT_REWARDS_DIRECT', 'DRAFT_FILE', 'PUBLIC_URL_AND_DRAFT_FILE');
CREATE TYPE "PartnerCampaignSourceCheckState" AS ENUM ('CHECK_REQUIRED', 'MANUALLY_CHECKED', 'SOURCE_UNAVAILABLE');
CREATE TYPE "PartnerSubmissionStatus" AS ENUM ('RECEIVED', 'FORWARDED', 'SOURCE_APPROVED', 'SOURCE_REJECTED', 'ON_HOLD', 'SOURCE_SETTLED', 'PAID');

CREATE TABLE "PartnerCampaign" (
  "id" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'content_rewards',
  "sourceCampaignId" TEXT NOT NULL,
  "sourceOrganizationId" TEXT NOT NULL,
  "sourceName" TEXT NOT NULL,
  "sourceDescription" TEXT,
  "sourceStatus" TEXT NOT NULL,
  "sourceVisibility" TEXT NOT NULL,
  "sourceAccess" TEXT NOT NULL,
  "sourceType" TEXT NOT NULL,
  "sourcePlatforms" JSONB NOT NULL,
  "sourceResources" JSONB,
  "sourceBudget" JSONB,
  "sourceBudgetState" TEXT,
  "sourceRemainingMinor" INTEGER,
  "sourceSnapshot" JSONB NOT NULL,
  "sourceTermsHash" TEXT NOT NULL,
  "approvedTermsHash" TEXT,
  "sourceUrl" TEXT NOT NULL,
  "displayBrand" TEXT,
  "contentRecipientName" TEXT,
  "localTitle" TEXT,
  "localBrief" TEXT,
  "localRules" JSONB,
  "localRulesText" TEXT,
  "creatorEligibility" "PartnerCreatorEligibility" NOT NULL DEFAULT 'REVIEW_REQUIRED',
  "reviewStatus" "PartnerCampaignReviewStatus" NOT NULL DEFAULT 'REVIEW_REQUIRED',
  "submissionMode" "PartnerSubmissionMode" NOT NULL DEFAULT 'PUBLIC_URL',
  "creatorOfferLabel" TEXT,
  "creatorOfferText" TEXT,
  "publishedAt" TIMESTAMP(3),
  "lastSourceCheckedAt" TIMESTAMP(3),
  "sourceCheckState" "PartnerCampaignSourceCheckState" NOT NULL DEFAULT 'CHECK_REQUIRED',
  "sourceCheckNote" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PartnerCampaign_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PartnerSubmission" (
  "id" TEXT NOT NULL,
  "partnerCampaignId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "sourceCreatorId" TEXT,
  "sourceSubmissionId" TEXT,
  "consentedAt" TIMESTAMP(3) NOT NULL,
  "consentTermsHash" TEXT NOT NULL,
  "status" "PartnerSubmissionStatus" NOT NULL DEFAULT 'RECEIVED',
  "reviewerNote" TEXT,
  "forwardedAt" TIMESTAMP(3),
  "sourceReceiptMinor" INTEGER,
  "sourceReceiptCurrency" TEXT,
  "creatorShareBps" INTEGER,
  "creatorPayoutMinor" INTEGER,
  "creatorPayoutCurrency" TEXT,
  "sourceReceiptReference" TEXT,
  "paymentReference" TEXT,
  "receiptRecordedAt" TIMESTAMP(3),
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PartnerSubmission_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PartnerSubmission_partnerCampaignId_fkey" FOREIGN KEY ("partnerCampaignId") REFERENCES "PartnerCampaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "PartnerSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "PartnerCampaign_sourceCampaignId_key" ON "PartnerCampaign"("provider", "sourceOrganizationId", "sourceCampaignId");
CREATE INDEX "PartnerCampaign_publishedAt_sourceStatus_creatorEligibility_idx" ON "PartnerCampaign"("publishedAt", "sourceStatus", "creatorEligibility");
CREATE INDEX "PartnerCampaign_reviewStatus_updatedAt_idx" ON "PartnerCampaign"("reviewStatus", "updatedAt");
CREATE INDEX "PartnerCampaign_sourceOrganizationId_sourceStatus_idx" ON "PartnerCampaign"("sourceOrganizationId", "sourceStatus");
CREATE UNIQUE INDEX "PartnerSubmission_url_key" ON "PartnerSubmission"("url");
CREATE INDEX "PartnerSubmission_partnerCampaignId_status_createdAt_idx" ON "PartnerSubmission"("partnerCampaignId", "status", "createdAt");
CREATE INDEX "PartnerSubmission_userId_status_createdAt_idx" ON "PartnerSubmission"("userId", "status", "createdAt");

-- User requested this source-direct listing after a manual check of the public Content Rewards campaign page. It showed Accepting clips on 2026-12-25; the PDF's older end date was not shown as updated, so the public brief directs creators to the official source page for current availability and deadline. Asset links remain unpublished.
INSERT INTO "PartnerCampaign" (
  "id", "provider", "sourceCampaignId", "sourceOrganizationId", "sourceName", "sourceDescription",
  "sourceStatus", "sourceVisibility", "sourceAccess", "sourceType", "sourcePlatforms", "sourceResources",
  "sourceBudget", "sourceBudgetState", "sourceRemainingMinor", "sourceSnapshot", "sourceTermsHash", "approvedTermsHash",
  "sourceUrl", "displayBrand", "contentRecipientName", "localTitle", "localBrief", "localRules", "localRulesText",
  "creatorEligibility", "reviewStatus", "submissionMode", "creatorOfferLabel", "creatorOfferText",
  "publishedAt", "lastSourceCheckedAt", "sourceCheckState", "sourceCheckNote", "reviewedAt", "reviewedById", "createdAt", "updatedAt"
)
VALUES (
  'manual-samsung-galaxy-foldable-2026-12-25',
  'content_rewards',
  '491167cf-de51-4f1a-aa8a-e2d5dd1b3dad',
  'manual-clippedin',
  'Samsung Galaxy Foldable Phone Clipping Campaign',
  $source_description$Manual source-page check at 2026-12-25 09:34 UTC: the official Content Rewards page reports “Accepting clips”, $853.30 of the $15,000 budget left, $2.00 per 1,000 views, a $2 minimum payout, a $500 maximum per clip, TikTok/Instagram/YouTube, and 415 creators earning. The live page does not show a closing date. The supplied PDF lists December 2–23, 2026 and reported $1,512.95 remaining / 410 creators; it also noted that the page was accepting on December 25. The client says the date is expected to extend in a few days, but no revised deadline is shown yet. All campaign metrics belong to ClippedIn; Samsung is not a PACLIPS client. This brief uses source-direct submission. Reference materials and full rules on the source page are locked until joining; the PDF asset links remain admin-only for verification and are not shown on PACLIPS.$source_description$,
  'active',
  'public',
  'open',
  'cpm',
  '[{"platform":"tiktok"},{"platform":"instagram"},{"platform":"youtube"}]'::jsonb,
  $resources$[
    {"id":"manual-1","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"asset library","name":"Asset library source link (verify before use)","position":0,"url":"https://drive.google.com/file/d/1CJ5pFhHdClnzAQHN6fZ8se4Cse7Bss_0/view"},
    {"id":"manual-2","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"analytics form","name":"Analytics form (verify before use)","position":1,"url":"https://docs.google.com/forms/d/e/1FAIpQLScnsIYXXIZKO0IuLzPq0F48jptNzaOS5mTm9PW_fle3Kbhc1g/viewform"},
    {"id":"manual-3","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"creator video","name":"Creator 1 · Galaxy Z Fold8 · @weareforeal (verify match)","position":2,"url":"https://f.io/1J2USicV"},
    {"id":"manual-4","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"creator video","name":"Creator 2 · Galaxy Z Fold8 · @kristheorin (verify match)","position":3,"url":"https://f.io/GCO_u0tn"},
    {"id":"manual-5","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"creator video","name":"Creator 3 · Galaxy Z Fold8 · @thepacman82 (verify match)","position":4,"url":"https://f.io/x08NNR-2"},
    {"id":"manual-6","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"creator video","name":"Creator 4 · Galaxy Z Fold8 · @maxgoodrich (verify match)","position":5,"url":"https://f.io/b6BNCfXV"},
    {"id":"manual-7","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"creator video","name":"Creator 5 · Galaxy Z Fold8 · @gregorreynolds (verify match)","position":6,"url":"https://f.io/ES1j2g2e"},
    {"id":"manual-8","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"creator video","name":"Creator 6 · Galaxy Z Fold8 Ultra · @daniel.schiffer (verify match)","position":7,"url":"https://f.io/ECgty5w0"},
    {"id":"manual-9","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"creator video","name":"Creator 7 · Galaxy Z Fold8 · @pvlkrknv (verify match)","position":8,"url":"https://f.io/PPMRlyxa"},
    {"id":"manual-10","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"brand asset","name":"Brand 1 · Galaxy Z Fold8 Ultra (verify match)","position":9,"url":"https://drive.google.com/file/d/162XA0i8q3fVkuRZ6E0xp_iDfLjo5IOyy/view"},
    {"id":"manual-11","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"brand asset","name":"Brand 2 · Galaxy Z Fold8 Ultra (verify match)","position":10,"url":"https://drive.google.com/file/d/1s6UpK_l4dwA_m_GTQ8viyAWFnSktJj3_/view"},
    {"id":"manual-12","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"brand asset","name":"Brand 3 · Galaxy Z Fold8 (verify match)","position":11,"url":"https://drive.google.com/file/d/1sHyyp0vYVMaiXqkXkocGnnA-iPUk2H2d/view"},
    {"id":"manual-13","campaign":"491167cf-de51-4f1a-aa8a-e2d5dd1b3dad","kind":"link","type":"brand asset","name":"Brand 4 · Galaxy Z Fold8 (verify match)","position":12,"url":"https://drive.google.com/file/d/1C-kBD1hLnp2jTaOqrxPh-drbttyqXifj/view"}
  ]$resources$::jsonb,
  $budget${"state":"funded","budget":{"value":1500000,"currency":"usd"},"remaining":{"value":85330,"currency":"usd"},"asOf":"2026-12-25","observedAt":"2026-12-25T09:34:09Z","verified":true}$budget$::jsonb,
  'funded',
  85330,
  $snapshot${"manualImport":true,"manualSourceCheckAt":"2026-12-25T09:34:09Z","currentSourcePageStatus":"Accepting clips","currentBudgetRemainingMinor":85330,"currentBudgetTotalMinor":1500000,"currentCreatorsEarning":415,"currentRateMinorPer1000":200,"minimumPayoutMinor":200,"maximumPerClipMinor":50000,"currentClosingDateDisplayed":null,"pdfHistoricalSnapshot":{"referenceDate":"2026-12-25","campaignDates":{"start":"2026-12-02","end":"2026-12-23"},"views":6700000,"budgetUsedMinor":1348700,"budgetRemainingMinor":151295,"creatorsEarning":410},"clientExpectation":"Date expected to extend in a few days; no revised date visible at manual check.","audienceRequirement":"At least 20% combined audience from the US, UK and Australia","submissionRoute":"Content Rewards only","assetLinksVerified":false,"assetsShownOnPaclips":false,"pakistanCreatorEligibility":"No creator-country exclusion visible in reviewed terms; 20% US/UK/AU audience requirement applies."}$snapshot$::jsonb,
  '07c45706917c46dd3c54ab309fee5e4cd32dca1917844500e5b94c06255a6dc4',
  'dbc0c78d4e9fef883edd7d54396daaa3054bf297a8f292f04238eba59122913c',
  'https://contentrewards.com/c/campaigns/491167cf-de51-4f1a-aa8a-e2d5dd1b3dad',
  'ClippedIn campaign · Samsung Galaxy',
  'ClippedIn campaign review; Samsung and We Are Social may repost approved clips.',
  'Samsung Galaxy Foldable Phone Clipping Campaign',
  $brief$Create English-language 15-second-plus vertical comparison clips from the approved Galaxy Z Fold8 and Galaxy Z Fold8 Ultra campaign material. At least 20% of your audience must be from the US, UK and Australia combined. Join and submit directly on Content Rewards; check the official page for the current deadline, available assets and full participation terms before starting.$brief$,
  '[]'::jsonb,
  $rules$Audience and language: make English-language clips; at least 20% of your audience must be from the US, UK and Australia combined.

Editing: use only campaign assets available after joining on Content Rewards. Produce a vertical, full-frame clip of at least 15 seconds with clear text. Add your own hook in the first 2 seconds; do not reuse the same hook on the same source video. Any one source video may be used at most twice, with different hooks. Suggested formats: side-by-side, reaction, skit, beginner vs advanced, POV, or stitch.

Audio: original creator audio or licensed commercial library music on TikTok and Instagram; YouTube Shorts keeps original audio.

Caption: exact model name, #Ad and #ExploreGalaxy; include the handle of each creator used for the platform posted (brand videos need no handle). Keep likes visible.

Do not use outside footage, other phone brands, unsupported claims, hidden likes, recycled/copied clips, story boosting, NSFW or violent text.

Submission: join and submit each clip on the official Content Rewards campaign page immediately after posting. At 1,000 views, send an analytics screen recording through the listed form that shows watch time, view graphs and locations.

Usage: submission grants Samsung and We Are Social permission to repost the clip; remove it if asked.

The Content Rewards page reported “Accepting clips” on December 25, 2026. The supplied PDF lists December 2–23; the current page did not display a revised closing date. Check the official campaign page before joining for the latest date, budget, assets and full terms. PACLIPS does not collect the post URL or record payment for this source-direct brief.$rules$,
  'PK_ALLOWED',
  'APPROVED',
  'CONTENT_REWARDS_DIRECT',
  '$2 / 1K verified views · max $500/clip',
  $offer$Content Rewards currently lists $2.00 per 1,000 views on TikTok, Instagram and YouTube, a $2.00 minimum payout and a $500 maximum per clip. Earnings depend on eligible views, approval and remaining campaign budget; final eligibility, fees and settlement follow the source campaign terms. Its public page showed $853.30 remaining on December 25, 2026. Check the official campaign page for current budget, deadline and availability before joining. PACLIPS does not accept the post URL or process payout for this source-direct campaign.$offer$,
  TIMESTAMP '2026-12-25 09:34:09.000',
  TIMESTAMP '2026-12-25 09:34:09.000',
  'MANUALLY_CHECKED',
  $check$Manual source page check 2026-12-25 09:34 UTC: official Content Rewards page says “Accepting clips”; $853.30 remaining, $2 CPM, $2 minimum payout, $500 cap, and 415 creators earning. The PDF lists December 2–23, but the live page shows no revised deadline; the client expects an extension. Check the current source date and budget before joining. Asset links remain admin-only and are not displayed publicly.$check$,
  TIMESTAMP '2026-12-25 09:34:09.000',
  NULL,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
);
