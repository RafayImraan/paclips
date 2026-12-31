import { GoogleAuth } from "google-auth-library";
import { env } from "@/lib/env";

export type PartnerSubmissionSheetRow = {
  submissionId: string;
  campaignTitle: string;
  creatorName: string | null;
  creatorEmail: string | null;
  platform: string;
  clipUrl: string;
  status: string;
  submittedAt: Date;
  forwardedAt: Date | null;
  sourceSubmissionId: string | null;
  reviewerNote: string | null;
};

const SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";
const HEADERS = [
  "PACLIPS Submission ID",
  "Submitted At",
  "PACLIPS Campaign",
  "Creator Name",
  "Creator Email",
  "Platform",
  "Public Clip URL",
  "Review Status",
  "Forwarded At",
  "Campaign Reference",
  "PACLIPS Review Note",
];

function getSheetConfig() {
  const sheetId = env.GOOGLE_SHEET_ID;
  const serviceAccountJson = env.GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON;
  if (!sheetId || !serviceAccountJson) return null;
  let credentials: Record<string, unknown>;
  try {
    credentials = JSON.parse(serviceAccountJson) as Record<string, unknown>;
  } catch {
    throw new Error("Google Sheets service-account JSON is invalid.");
  }
  if (typeof credentials.client_email !== "string" || typeof credentials.private_key !== "string") {
    throw new Error("Google Sheets service-account JSON is missing its email or private key.");
  }
  return { sheetId, sheetName: env.GOOGLE_SHEET_NAME || "PACLIPS Clip Submissions", credentials };
}

function quotedSheetName(sheetName: string) {
  return `'${sheetName.replaceAll("'", "''")}'`;
}

async function authorizedFetch(url: string, init?: RequestInit) {
  const config = getSheetConfig();
  if (!config) throw new Error("Google Sheets service-account access is not configured.");
  const auth = new GoogleAuth({
    credentials: config.credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const client = await auth.getClient();
  const token = await client.getAccessToken();
  if (!token.token) throw new Error("Google Sheets access token could not be created.");
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token.token}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.text();
    console.error("Google Sheets request failed:", response.status, body.slice(0, 500));
    throw new Error(`Google Sheets request failed (${response.status}).`);
  }
  return response;
}

function valuesUrl(sheetId: string, range: string) {
  return `${SHEETS_API_BASE}/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(range)}`;
}

async function readValues(sheetId: string, range: string) {
  const response = await authorizedFetch(`${valuesUrl(sheetId, range)}?majorDimension=ROWS`);
  const result = await response.json() as { values?: string[][] };
  return result.values ?? [];
}

async function writeValues(sheetId: string, range: string, values: string[][], method: "PUT" | "POST") {
  const suffix = method === "POST" ? ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS" : "?valueInputOption=RAW";
  await authorizedFetch(`${valuesUrl(sheetId, range)}${suffix}`, {
    method,
    body: JSON.stringify({ majorDimension: "ROWS", values }),
  });
}

function rowValues(row: PartnerSubmissionSheetRow) {
  return [
    row.submissionId,
    row.submittedAt.toISOString(),
    row.campaignTitle,
    row.creatorName ?? "",
    row.creatorEmail ?? "",
    row.platform,
    row.clipUrl,
    row.status,
    row.forwardedAt?.toISOString() ?? "",
    row.sourceSubmissionId ?? "",
    row.reviewerNote ?? "",
  ];
}

export async function syncPartnerSubmissionToGoogleSheet(row: PartnerSubmissionSheetRow) {
  const config = getSheetConfig();
  if (!config) throw new Error("Google Sheets service-account access is not configured.");
  const sheet = quotedSheetName(config.sheetName);
  const headerRange = `${sheet}!A1:K1`;
  const headers = await readValues(config.sheetId, headerRange);
  if (headers.length === 0 || headers[0]?.length === 0) {
    await writeValues(config.sheetId, headerRange, [HEADERS], "PUT");
  }

  const ids = await readValues(config.sheetId, `${sheet}!A2:A`);
  const existingIndex = ids.findIndex((values) => values[0] === row.submissionId);
  if (existingIndex >= 0) {
    const rowNumber = existingIndex + 2;
    await writeValues(config.sheetId, `${sheet}!A${rowNumber}:K${rowNumber}`, [rowValues(row)], "PUT");
    return;
  }
  await writeValues(config.sheetId, `${sheet}!A:K`, [rowValues(row)], "POST");
}
