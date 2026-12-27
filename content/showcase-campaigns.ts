import type { CampaignCardData } from "@/components/campaigns/CampaignCard";

export type ShowcaseCampaignDetail = CampaignCardData & {
  brief: string;
  languages: string[];
  regions: string[];
  rules: { do: string[]; dont: string[] };
  terms: string;
  leaderboard: Array<{
    rank: number;
    name: string;
    clips: number;
    eligibleViews: number;
    qualified: boolean;
    amountCents: number;
  }>;
};

// No demo campaign cards are shown when the database is unavailable. New public
// campaign cards must come from the native PACLIPS campaign database.
export const showcaseCampaigns: ShowcaseCampaignDetail[] = [];
