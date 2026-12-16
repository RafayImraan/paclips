import Link from "next/link";

type WorkspaceNavItem = { label: string; href: string };

export function WorkspaceNav({ label, items }: { label: string; items: WorkspaceNavItem[] }) {
  return (
    <nav className="workspace-nav" aria-label={`${label} workspace sections`}>
      {items.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}
    </nav>
  );
}
