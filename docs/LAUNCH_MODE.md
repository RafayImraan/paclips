# PACLIPS launch lock

## Production behavior

When `PACLIPS_LAUNCH_MODE` is unset, production defaults to launch mode. The existing site remains rendered behind a full-screen blur and inert layer with the message `PACLIPS — A New Era Unfolds on 01.01.2027.` The overlay has no links or buttons. The proxy returns 503 for write/API requests (except the health route), and `robots.txt` disallows crawling while the sitemap is empty.

## Local development

`npm run dev` defaults to normal, usable PACLIPS so local work can continue. Set `PACLIPS_LAUNCH_MODE=true` in a local environment to preview the launch lock; set it to `false` to force normal mode. Do not add secrets to source control.

## Reopening the live site

After launch, set `PACLIPS_LAUNCH_MODE=false` in the production hosting environment and redeploy. This is an environment-controlled gate; it does not change campaign records or database status.
