"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type WorkspaceLink = {
  href: string;
  label: string;
};

function isActive(pathname: string, href: string, overviewHref: string): boolean {
  if (href === overviewHref) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function WorkspaceNav({
  links,
  label,
  overviewHref,
}: {
  links: readonly WorkspaceLink[];
  label: string;
  overviewHref: string;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-1">
      {links.map((link) => {
        const active = isActive(pathname, link.href, overviewHref);

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "rounded-xs bg-accent/10 px-3 py-2 text-sm font-medium text-accent"
                : "rounded-xs px-3 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-ink"
            }
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
