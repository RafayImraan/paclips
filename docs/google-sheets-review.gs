/**
 * PACLIPS Sheet review bridge.
 * Configure Script Properties before installing the trigger:
 *   APP_URL = the deployed PACLIPS origin, without a trailing slash
 *   PACLIPS_REVIEW_SECRET = the matching GOOGLE_SHEETS_REVIEW_SECRET
 */
const PACLIPS_REVIEW_TAB = "PACLIPS Clip Submissions";
const PACLIPS_REVIEW_STATUS_COLUMN = 8;
const PACLIPS_REVIEW_DECISIONS = [
  "FORWARDED",
  "SOURCE_APPROVED",
  "SOURCE_REJECTED",
  "ON_HOLD",
];

function installPaclipsReviewTrigger() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheetByName(PACLIPS_REVIEW_TAB);
  if (!sheet) throw new Error("PACLIPS review tab was not found.");

  const properties = PropertiesService.getScriptProperties();
  if (!properties.getProperty("APP_URL") || !properties.getProperty("PACLIPS_REVIEW_SECRET")) {
    throw new Error("Set APP_URL and PACLIPS_REVIEW_SECRET in Project Settings > Script properties first.");
  }

  const existing = ScriptApp.getProjectTriggers().some((trigger) => trigger.getHandlerFunction() === "pushPaclipsReviewDecision");
  if (!existing) {
    ScriptApp.newTrigger("pushPaclipsReviewDecision").forSpreadsheet(spreadsheet).onEdit().create();
  }

  const rows = Math.max(sheet.getMaxRows() - 1, 1);
  const validation = SpreadsheetApp.newDataValidation()
    .requireValueInList(PACLIPS_REVIEW_DECISIONS, true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(2, PACLIPS_REVIEW_STATUS_COLUMN, rows, 1).setDataValidation(validation);
}

function pushPaclipsReviewDecision(event) {
  if (!event || !event.range) return;
  const range = event.range;
  const sheet = range.getSheet();
  if (sheet.getName() !== PACLIPS_REVIEW_TAB || range.getRow() < 2 || range.getColumn() !== PACLIPS_REVIEW_STATUS_COLUMN) return;

  const submissionId = String(sheet.getRange(range.getRow(), 1).getDisplayValue()).trim();
  const status = String(range.getDisplayValue()).trim().toUpperCase();
  if (!submissionId || !PACLIPS_REVIEW_DECISIONS.includes(status)) return;

  const row = sheet.getRange(range.getRow(), 1, 1, 11).getDisplayValues()[0];
  const properties = PropertiesService.getScriptProperties();
  const appUrl = String(properties.getProperty("APP_URL") || "").replace(/\/$/, "");
  const secret = properties.getProperty("PACLIPS_REVIEW_SECRET");
  let response;
  try {
    response = UrlFetchApp.fetch(appUrl + "/api/webhooks/google-sheets/review", {
      method: "post",
      contentType: "application/json",
      headers: { "x-paclips-review-secret": secret },
      payload: JSON.stringify({
        submissionId: submissionId,
        status: status,
        sourceSubmissionId: row[9] || "",
        reviewerNote: row[10] || "",
      }),
      muteHttpExceptions: true,
    });
  } catch (error) {
    if (event.oldValue !== undefined) range.setValue(event.oldValue);
    sheet.getParent().toast("Could not reach PACLIPS. The previous status was restored.", "Review not synced", 8);
    return;
  }

  const code = response.getResponseCode();
  if (code >= 200 && code < 300) {
    sheet.getParent().toast("PACLIPS saved " + status.toLowerCase().replace(/_/g, " ") + ".", "Review synced", 4);
    return;
  }

  if (event.oldValue !== undefined) range.setValue(event.oldValue);
  const message = response.getContentText().slice(0, 250);
  sheet.getParent().toast("PACLIPS could not save this change: " + message, "Review not synced", 8);
}
