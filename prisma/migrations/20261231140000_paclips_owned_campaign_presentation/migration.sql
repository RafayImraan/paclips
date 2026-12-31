UPDATE "PartnerCampaign"
SET
  "localTitle" = 'Finance Clips Campaign (Pakistan Only)',
  "localBrief" = 'Create short finance clips using the approved materials provided for this campaign. Publish your clip on YouTube, TikTok, or Instagram. Target audiences in Pakistan. Eligible creators must be based in Pakistan and use social accounts with default reach in Pakistan. Earnings are based on campaign performance.',
  "localRulesText" = 'Eligibility: clippers must be based in Pakistan, and their social accounts must have default reach in Pakistan. Platforms: YouTube, TikTok, and Instagram. Create a short finance clip using approved campaign materials, publish it on an accepted platform, and submit its public post URL through the PACLIPS campaign page. PACLIPS reviews every submission, forwards eligible clips for campaign review, and records the final approval. Creator earnings and payout are subject to the campaign terms shown here.',
  "approvedTermsHash" = '0226fe5e791bf8ce608b9ce9ce0f28d7ebda2b5e11c5c62eebb79e580d2be014',
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'manual-clipclops-pakistan-2026-12-30'
  AND "sourceOrganizationId" = 'clipclops';
