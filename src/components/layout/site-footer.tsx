import Link from "next/link";

import { footer } from "@/content/landing";

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="shell grid gap-8 py-10 lg:grid-cols-[1.2fr_2fr] lg:py-12">
        <div>
          <Link
            href="/#main-content"
            className="inline-flex items-center gap-2.5 text-[15px] font-semibold tracking-[-0.02em] text-ink"
          >
            <span
              aria-hidden="true"
              className="grid size-6 place-items-center border border-accent/50 bg-accent/10"
            >
              <span className="size-2 bg-accent" />
            </span>
            HireInPublic
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-6 text-muted">{footer.tagline}</p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {footer.groups.map((group) => (
            <div key={group.title}>
              <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                {group.title}
              </p>
              <ul className="mt-3 space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className="text-sm text-muted transition-colors hover:text-ink"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-line">
        <div className="shell flex flex-col gap-2 py-5 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
          <p>{footer.copyright}</p>
          <p>{footer.disclaimer}</p>
        </div>
      </div>
    </footer>
  );
}
