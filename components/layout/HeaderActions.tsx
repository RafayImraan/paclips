import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { auth } from "@/auth";
import { signOutCurrentUser } from "@/app/actions/auth";
import { MobileNavDrawer } from "@/components/layout/MobileNavDrawer";

export async function HeaderActions() {
  const session = await auth().catch(() => null);
  const role = session?.user?.role;
  const workspace =
    role === "ADMIN"
      ? { href: "/admin", label: "Admin" }
      : role === "BRAND"
        ? { href: "/brand", label: "Dashboard" }
        : { href: "/dashboard", label: "Dashboard" };

  return (
    <div className="header-actions">
      {session?.user ? (
        <>
          <Link href={workspace.href} className="header-text-link">
            {workspace.label}
          </Link>
          <form action={signOutCurrentUser}>
            <button type="submit" className="header-text-link">
              Sign out
            </button>
          </form>
        </>
      ) : (
        <>
          <Link href="/login" className="header-text-link">
            Sign in
          </Link>
          <Link
            href="/signup?role=CREATOR&next=%2Fcampaigns"
            className="ed-btn ed-btn-ink ed-btn-sm"
            data-magnetic
          >
            Start earning
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </>
      )}

      <MobileNavDrawer
        isSignedIn={Boolean(session?.user)}
        workspaceHref={workspace.href}
        workspaceLabel={workspace.label}
        signOutAction={signOutCurrentUser}
      />
    </div>
  );
}
