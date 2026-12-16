import { NextResponse } from "next/server";
import { auth } from "@/auth";

export const proxy = auth((request) => {
  const path = request.nextUrl.pathname;
  const requiredRole = path.startsWith("/admin")
    ? "ADMIN"
    : path.startsWith("/brand")
      ? "BRAND"
      : "CREATOR";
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
  matcher: ["/dashboard/:path*", "/brand/:path*", "/admin/:path*"],
};
