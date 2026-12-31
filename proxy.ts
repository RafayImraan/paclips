import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isLaunchModeEnabled } from "@/lib/launch-mode";

const staticAsset = /\.(?:avif|css|gif|ico|jpe?g|js|map|mp4|png|svg|ttf|webm|webp|woff2?)$/i;

export const proxy = auth((request) => {
  const path = request.nextUrl.pathname;
  const launchLockAllowedApi = path === "/api/health" || path === "/api/webhooks/google-sheets/review";
  if (launchLockAllowedApi || path.startsWith("/_next/") || staticAsset.test(path)) return NextResponse.next();

  if (isLaunchModeEnabled()) {
    if (path.startsWith("/api/") || request.method !== "GET" && request.method !== "HEAD") {
      return NextResponse.json(
        { error: "PACLIPS is preparing for launch." },
        { status: 503, headers: { "cache-control": "no-store" } },
      );
    }
    return NextResponse.next();
  }

  const protectedArea = path.startsWith("/dashboard") || path.startsWith("/brand") || path.startsWith("/admin");
  if (!protectedArea) return NextResponse.next();

  const requiredRole = path.startsWith("/admin") ? "ADMIN" : path.startsWith("/brand") ? "BRAND" : "CREATOR";
  const user = request.auth?.user;

  if (!user) {
    const loginUrl = new URL("/login", request.nextUrl);
    loginUrl.searchParams.set("next", `${path}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (user.isSuspended) {
    return NextResponse.redirect(new URL("/login?error=AccessDenied", request.nextUrl));
  }

  if (user.role !== requiredRole && !(requiredRole === "CREATOR" && user.role === "ADMIN")) {
    return NextResponse.redirect(new URL("/", request.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|robots.txt|sitemap.xml).*)"],
};
