"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import LaunchOverlay from "./LaunchOverlay";

const LAUNCH_DATE = new Date("2027-01-01T00:00:00").getTime();

const OPEN_ROUTES = [
  "/auth",
  "/admin",
  "/brand",
  "/dashboard",
  "/login",
  "/signup",
  "/api",
];

function isOpenRoute(pathname: string) {
  return OPEN_ROUTES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export default function LaunchGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const openRoute = isOpenRoute(pathname);

  // Date-based block only. App routes short-circuit below and never read this as active.
  const [blocked, setBlocked] = useState(true);

  useEffect(() => {
    if (openRoute) return;
    const update = () => setBlocked(Date.now() < LAUNCH_DATE);
    const initial = setTimeout(update, 0);
    const id = setInterval(update, 60_000);
    return () => {
      clearTimeout(initial);
      clearInterval(id);
    };
  }, [openRoute]);

  if (openRoute || !blocked) return <>{children}</>;

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none select-none"
        style={{ filter: "blur(6px)", opacity: 0.7 }}
      >
        {children}
      </div>
      <LaunchOverlay />
    </>
  );
}
