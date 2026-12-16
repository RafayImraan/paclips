import { auth } from "@/auth";
import type { BrandRole, Role } from "@/generated/prisma/enums";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function requireUser() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.isSuspended) redirect("/login?error=AccessDenied");
  return session.user;
}

export async function requireRole(...roles: Role[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/");
  return user;
}

/**
 * API-safe role guard: returns proper HTTP 401/403 JSON responses with no-store
 * instead of triggering Next.js HTML 307 redirects on API endpoints.
 */
export async function requireApiRole(...roles: Role[]) {
  const session = await auth().catch(() => null);
  if (!session?.user?.id) {
    return {
      error: NextResponse.json(
        { error: "Authentication required." },
        { status: 401, headers: { "cache-control": "no-store" } },
      ),
    } as const;
  }
  if (session.user.isSuspended) {
    return {
      error: NextResponse.json(
        { error: "This account is suspended." },
        { status: 403, headers: { "cache-control": "no-store" } },
      ),
    } as const;
  }
  if (roles.length && !roles.includes(session.user.role)) {
    return {
      error: NextResponse.json(
        { error: "Insufficient permissions." },
        { status: 403, headers: { "cache-control": "no-store" } },
      ),
    } as const;
  }
  return { user: session.user } as const;
}

export async function requireBrandAccess(brandId: string, ...roles: BrandRole[]) {
  const user = await requireUser();
  if (user.role !== "BRAND" && user.role !== "ADMIN") redirect("/");
  if (user.role === "ADMIN") return user;
  const owner = await prisma.brand.findFirst({ where: { id: brandId, ownerId: user.id }, select: { id: true } });
  if (owner) return user;
  const member = await prisma.brandMember.findFirst({
    where: { brandId, userId: user.id, role: { in: roles.length ? roles : ["ADMIN", "MODERATOR"] } },
    select: { id: true },
  });
  if (!member) redirect("/brand");
  return user;
}
