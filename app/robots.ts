import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://paclips.example.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/campaigns", "/for-creators", "/for-brands"], disallow: ["/admin", "/dashboard", "/brand", "/api/", "/login", "/register", "/signup"] }],
    sitemap: new URL("/sitemap.xml", baseUrl).toString(),
  };
}
