UPDATE "PartnerCampaign"
SET
  "submissionMode" = 'PUBLIC_URL',
  "localRulesText" = 'Eligibility: clippers must be based in Pakistan, and their social accounts must have default reach in Pakistan. Platforms: YouTube, TikTok, and Instagram. Create a clip from Clipclops content, publish it on an accepted platform, and submit its public post URL through this PACLIPS campaign. Clip submissions and campaign review are handled through PACLIPS under the offer and terms shown here.',
  "approvedTermsHash" = 'a6bf596060d8a3fb0a696a623fec0c3c5956a07547967e1a6402a3454de07a83',
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'manual-clipclops-pakistan-2026-12-30'
  AND "sourceOrganizationId" = 'clipclops';
