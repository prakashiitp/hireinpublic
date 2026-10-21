"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Menu, X } from "lucide-react";

import { ButtonLink } from "@/components/ui/button-link";

type NavItem = {
  label: string;
  href: string;
};

export function MobileNav({ links, cta }: { links: readonly NavItem[]; cta: Readonly<NavItem> }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = [
        ...(buttonRef.current ? [buttonRef.current] : []),
        ...(panelRef.current
          ? Array.from(
              panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
            )
          : []),
      ];

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex size-11 items-center justify-center border border-line-strong text-ink transition-colors hover:border-accent hover:text-accent"
      >
        {open ? (
          <X aria-hidden="true" className="size-5" />
        ) : (
          <Menu aria-hidden="true" className="size-5" />
        )}
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
      </button>

      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          className="fixed inset-x-0 top-16 bottom-0 z-50 border-t border-line bg-canvas px-5 py-6 sm:top-20"
        >
          <nav aria-label="Mobile primary" className="flex flex-col">
            {links.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={close}
                className="border-b border-line py-4 text-lg text-ink transition-colors hover:text-accent"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <ButtonLink href={cta.href} onClick={close} className="mt-8 w-full" showArrow>
            {cta.label}
          </ButtonLink>
        </div>
      ) : null}
    </div>
  );
}
