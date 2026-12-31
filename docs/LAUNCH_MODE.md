# PACLIPS launch mode

The date-based countdown and website launch lock have been retired. The site now serves its normal pages, APIs, campaign sitemap, and crawler rules regardless of any old `PACLIPS_LAUNCH_MODE` value in the hosting environment.

Remove `PACLIPS_LAUNCH_MODE` from the production environment variables when convenient. It no longer controls site availability.
