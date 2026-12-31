# PACLIPS launch lock

## Production behavior

When `PACLIPS_LAUNCH_MODE` is unset, the website is open in every environment. The launch countdown only appears when the value is explicitly set to `true`. This prevents a stale countdown from accidentally hiding the live website after launch.

While the launch lock is active, the health check and the Google Sheets review webhook remain reachable. The review webhook requires the configured `GOOGLE_SHEETS_REVIEW_SECRET`; other API routes stay behind the launch lock.

## Local development

`npm run dev` defaults to normal, usable PACLIPS so local work can continue. Set `PACLIPS_LAUNCH_MODE=true` in a local environment to preview the launch lock; set it to `false` to force normal mode. Do not add secrets to source control.

## Reopening the live site

To intentionally show the launch countdown, set `PACLIPS_LAUNCH_MODE=true` in the production hosting environment. Set it to `false` (or remove it) to show the website. This is an environment-controlled gate; it does not change campaign records or database status.
