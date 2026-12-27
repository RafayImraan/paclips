import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { isLaunchModeEnabled } from "@/lib/launch-mode";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  if (isLaunchModeEnabled()) {
    return { rules: [{ userAgent: "*", disallow: "/" }], sitemap: `${SITE_URL}/sitemap.xml`, host: SITE_URL };
  }
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/admin/",
          "/dashboard",
          "/dashboard/",
          "/brand",
          "/brand/",
          "/api/",
          "/login",
          "/signup",
          "/register",
          "/partner-campaigns/submissions",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
