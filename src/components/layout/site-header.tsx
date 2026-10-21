import Link from "next/link";

import { MobileNav } from "@/components/layout/mobile-nav";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ButtonLink } from "@/components/ui/button-link";
import { navigation, navigationCta } from "@/content/landing";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas">
      <div className="shell flex h-16 items-center justify-between gap-6 sm:h-20">
        <Link
          href="/#main-content"
          className="group inline-flex items-center gap-2.5 text-[15px] font-semibold tracking-[-0.02em] text-ink"
        >
          <span
            aria-hidden="true"
            className="grid size-6 place-items-center border border-accent/50 bg-accent/10 transition-colors group-hover:border-accent"
          >
            <span className="size-2 bg-accent" />
          </span>
          HireInPublic
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
          {navigation.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[13px] font-medium text-muted transition-colors hover:text-ink"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden lg:block">
            <ButtonLink
              href={navigationCta.href}
              variant="secondary"
              showArrow
              className="px-4 py-2.5 text-[13px]"
            >
              {navigationCta.label}
            </ButtonLink>
          </div>

          <ThemeToggle />

          <MobileNav links={navigation} cta={navigationCta} />
        </div>
      </div>
    </header>
  );
}
