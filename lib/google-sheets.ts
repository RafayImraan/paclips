import { env } from "@/lib/env";

export type GoogleSheetRow = {
  submissionId: string;
  campaignId: string;
  campaignTitle: string;
  userId: string;
  userEmail: string | null;
  platform: string;
  url: string;
  status: string;
  baselineViews: number;
  botScore: number | null;
  payoutFrozen: boolean;
  submittedAt: string;
  reviewDueAt: string | null;
  createdAt: string;
};

const SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";

function getSheetConfig() {
  const sheetId = env.GOOGLE_SHEET_ID;
  const apiKey = env.GOOGLE_SHEETS_API_KEY;
  const sheetName = env.GOOGLE_SHEET_NAME || "Submissions";
  if (!sheetId || !apiKey) return null;
  return { sheetId, apiKey, sheetName };
}

export async function appendSubmissionToSheet(row: GoogleSheetRow): Promise<void> {
  const config = getSheetConfig();
  if (!config) return;

  const values = [
    [
      row.submissionId,
      row.campaignId,
      row.campaignTitle,
      row.userId,
      row.userEmail ?? "",
      row.platform,
      row.url,
      row.status,
      row.baselineViews,
      row.botScore ?? "",
      row.payoutFrozen ? "TRUE" : "FALSE",
      row.submittedAt,
      row.reviewDueAt ?? "",
      row.createdAt,
    ],
  ];

  const url = `${SHEETS_API_BASE}/${config.sheetId}/values/${encodeURIComponent(config.sheetName)}!A:M:append?valueInputOption=USER_ENTERED&key=${config.apiKey}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values }),
    });

    if (!response.ok) {
      console.error("Google Sheets append failed:", response.status, await response.text());
    }
  } catch (error) {
    console.error("Google Sheets append error:", error);
  }
}
