# Google Sheets review workflow

Clip submissions are written to the `PACLIPS Clip Submissions` tab. A reviewer changes the `Review Status` value in column H; the installed Apps Script trigger sends that decision to PACLIPS, which updates the creator's submission and dashboard notification.

## Install the trigger

Do this once in the deployed spreadsheet:

1. Open the `PACLIPS Clip Submissions` spreadsheet and choose **Extensions > Apps Script**.
2. Paste the full contents of [`google-sheets-review.gs`](./google-sheets-review.gs) into the editor and save the project.
3. In Apps Script, open **Project Settings > Script properties > Add script property** and set:

   | Property | Value |
   | --- | --- |
   | `APP_URL` | The public HTTPS origin of the deployed PACLIPS app, with no trailing slash. The current project config uses `https://paclips.com`; use that only if it is the live deployed origin. |
   | `PACLIPS_REVIEW_SECRET` | The exact value of `GOOGLE_SHEETS_REVIEW_SECRET` from the PACLIPS production environment. |

   Never put the secret in a sheet cell, commit it, or send it in chat. If you set or change the production environment variable, redeploy PACLIPS first.

4. In the function selector beside **Run**, choose `installPaclipsReviewTrigger` and click **Run**. Complete Google's authorization prompts.
5. In Apps Script, open **Triggers** (clock icon). Confirm there is one trigger with function `pushPaclipsReviewDecision`, event source **From spreadsheet**, and event type **On edit**. The setup function is safe to run again: it does not install a duplicate handler trigger.
6. Return to the sheet and confirm column H has a dropdown with `FORWARDED`, `SOURCE_APPROVED`, `SOURCE_REJECTED`, and `ON_HOLD`.

## Verify end to end

Use a real submission made by a test creator account. Do not add a made-up row: PACLIPS validates the submission ID, and final decisions cannot be undone through the sheet.

1. In that submission's row, set column J (`Campaign Reference`) and column K (`PACLIPS Review Note`) if needed.
2. Change column H from `RECEIVED` to `FORWARDED`.
3. Confirm the sheet shows a **Review synced** toast. The status should remain `FORWARDED`, and the creator's dashboard should show that the clip was forwarded.
4. For a full final-decision check, use a separate test submission, move it to `FORWARDED`, then to `SOURCE_APPROVED` or `SOURCE_REJECTED`. Confirm the **Review synced** toast and the corresponding final status/notification in that creator's dashboard. Do not use a live creator submission for this irreversible check.
5. If the sheet shows **Review not synced**, check **Apps Script > Executions** for the run and confirm the deployed app is reachable at `APP_URL`, its production `GOOGLE_SHEETS_REVIEW_SECRET` matches the script property, and the submission ID in column A belongs to PACLIPS. The script restores the old status when it can.

The trigger only processes edits to one status cell in column H on the named tab. `FORWARDED` records that PACLIPS has sent the clip for external review. `SOURCE_APPROVED` and `SOURCE_REJECTED` are the reviewer's final decisions for the creator. The status transitions are:

- `RECEIVED` -> `FORWARDED` or `ON_HOLD`
- `FORWARDED` -> `SOURCE_APPROVED`, `SOURCE_REJECTED`, or `ON_HOLD`
- `ON_HOLD` -> `FORWARDED`, `SOURCE_APPROVED`, or `SOURCE_REJECTED`

Finance staff can later record source settlement (`SOURCE_SETTLED`) and creator transfer (`PAID`) through the admin workflow. Columns J and K are included in the webhook update when the reviewer changes column H.
