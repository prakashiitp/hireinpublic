"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, LogOut, Menu, Settings, UserRound, X } from "lucide-react";

import { signOut } from "@/app/auth/actions";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { navigation } from "@/content/landing";
import { isNavigationItemActive, workspaceNavigation } from "@/lib/navigation";
import { dashboardPath, roleLabels } from "@/lib/roles";
import type { UserRole } from "@/lib/supabase/database.types";

export type HeaderViewer = {
  displayName: string | null;
  email: string | null;
  avatarUrl: string | null;
  handle: string | null;
  role: UserRole | null;
  roleReady: boolean;
  isPublic: boolean;
} | null;

function initials(name: string | null): string {
  const words = name?.trim().split(/\s+/).filter(Boolean) ?? [];

  if (words.length === 0) return "H";
  if (words.length === 1) return (Array.from(words[0])[0] ?? "H").toUpperCase();

  const first = Array.from(words[0])[0] ?? "";
  const last = Array.from(words[words.length - 1])[0] ?? "";

  return `${first}${last}`.toUpperCase();
}

function Avatar({
  viewer,
  name,
  size = "size-8",
}: {
  viewer: HeaderViewer;
  name: string | null;
  size?: string;
}) {
  if (viewer?.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- validated external https URL.
      <img
        src={viewer.avatarUrl}
        alt=""
        width={40}
        height={40}
        referrerPolicy="no-referrer"
        className={`${size} shrink-0 border border-line-strong object-cover`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${size} grid shrink-0 place-items-center border border-accent/40 bg-accent/10 font-mono text-[10px] tracking-[0.08em] text-accent`}
    >
      {initials(name)}
    </span>
  );
}

export function AppHeader({ viewer }: { viewer: HeaderViewer }) {
  const pathname = usePathname();
  const accountId = useId();
  const mobileId = useId();
  const accountRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const mobilePanelRef = useRef<HTMLDivElement>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = viewer?.role ?? null;
  const roleReady = Boolean(viewer?.roleReady);
  const nav = viewer
    ? roleReady
      ? workspaceNavigation(role, roleReady)
      : [{ href: "/onboarding", label: "Finish setup" }]
    : [];
  const homeHref = viewer && role && roleReady ? dashboardPath(role) : "/";
  const settingsHref = !roleReady
    ? null
    : role === "recruiter"
      ? "/recruiter/settings"
      : role === "candidate"
        ? "/candidate/settings"
        : null;
  const profileHref = !roleReady
    ? null
    : role === "recruiter"
      ? "/recruiter/profile"
      : role === "candidate"
        ? "/candidate/profile"
        : null;
  const publicProfileHref =
    roleReady && viewer?.role === "candidate" && viewer.isPublic && viewer.handle
      ? `/${viewer.handle}`
      : null;
  const displayName = viewer?.displayName ?? viewer?.email ?? "Your account";
  const roleLabel = role && roleReady ? roleLabels[role] : "Account setup";

  useEffect(() => {
    if (!accountOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountOpen(false);
        accountButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountOpen]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false);
    };

    desktop.addEventListener("change", handleChange);

    return () => desktop.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        return;
      }

      if (event.key !== "Tab" || !mobilePanelRef.current) return;

      const focusable = Array.from(
        mobilePanelRef.current.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), input:not([disabled])",
        ),
      ).filter((element) => element.offsetParent !== null);

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur">
      <div className="shell flex h-16 items-center justify-between gap-4 lg:h-[72px]">
        <Link
          href={homeHref}
          className="group inline-flex shrink-0 items-center gap-2.5 text-[15px] font-semibold tracking-[-0.02em] text-ink"
        >
          <span
            aria-hidden="true"
            className="grid size-6 place-items-center border border-accent/50 bg-accent/10 transition-colors group-hover:border-accent"
          >
            <span className="size-2 bg-accent" />
          </span>
          HireInPublic
        </Link>

        {viewer ? (
          <nav aria-label="Workspace" className="hidden min-w-0 flex-1 items-center gap-1 lg:flex">
            {nav.map((item) => {
              const active = isNavigationItemActive(
                pathname,
                item.href,
                role && roleReady ? dashboardPath(role) : item.href,
              );

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "rounded-xs bg-accent/10 px-3 py-2 text-[13px] font-medium whitespace-nowrap text-accent"
                      : "rounded-xs px-3 py-2 text-[13px] font-medium whitespace-nowrap text-muted transition-colors hover:bg-raised hover:text-ink"
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        ) : (
          <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex">
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-[13px] font-medium text-muted transition-colors hover:text-ink"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-2">
          {!viewer ? (
            <>
              <Link
                href="/sign-in"
                className="hidden px-2 py-2 text-[13px] font-medium text-muted transition-colors hover:text-ink sm:inline-flex"
              >
                Sign in
              </Link>
              <Link
                href="/sign-up"
                className="hidden min-h-9 items-center justify-center rounded-xs bg-accent px-4 py-2 text-[13px] font-medium text-canvas transition-colors hover:bg-accent-soft sm:inline-flex"
              >
                Create account
              </Link>
            </>
          ) : null}

          <div className="hidden sm:block">
            <ThemeToggle />
          </div>

          {viewer ? (
            <div ref={accountRef} className="relative hidden lg:block">
              <button
                ref={accountButtonRef}
                type="button"
                aria-expanded={accountOpen}
                aria-controls={accountId}
                onClick={() => setAccountOpen((open) => !open)}
                className="inline-flex min-h-10 items-center gap-2.5 rounded-xs border border-line-strong bg-raised px-2 py-1.5 text-left transition-colors hover:border-accent"
              >
                <Avatar viewer={viewer} name={displayName} />
                <span className="hidden max-w-28 truncate text-[13px] font-medium text-ink xl:block">
                  {displayName}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={`size-3.5 text-faint transition-transform ${accountOpen ? "rotate-180" : ""}`}
                />
              </button>

              {accountOpen ? (
                <div
                  id={accountId}
                  onClickCapture={(event) => {
                    if ((event.target as HTMLElement).closest("a[href]")) setAccountOpen(false);
                  }}
                  className="absolute top-full right-0 z-50 mt-2 w-72 border border-line bg-surface shadow-[0_24px_80px_-32px_rgba(0,0,0,0.7)]"
                >
                  <div className="flex items-start gap-3 border-b border-line p-4">
                    <Avatar viewer={viewer} name={displayName} size="size-10" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{displayName}</p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {viewer.email ?? "Signed in"}
                      </p>
                      <p className="mt-2 font-mono text-[9px] tracking-[0.14em] text-accent uppercase">
                        {roleLabel}
                        {roleReady ? " workspace" : ""}
                      </p>
                    </div>
                  </div>

                  <div className="p-2">
                    {role && roleReady ? (
                      <Link
                        href={dashboardPath(role)}
                        className="flex items-center gap-2 rounded-xs px-3 py-2 text-sm text-ink transition-colors hover:bg-raised"
                      >
                        <UserRound aria-hidden="true" className="size-4 text-faint" />
                        Your workspace
                      </Link>
                    ) : (
                      <Link
                        href="/onboarding"
                        className="flex items-center gap-2 rounded-xs px-3 py-2 text-sm text-ink transition-colors hover:bg-raised"
                      >
                        <UserRound aria-hidden="true" className="size-4 text-faint" />
                        Finish setup
                      </Link>
                    )}

                    {publicProfileHref ? (
                      <Link
                        href={publicProfileHref}
                        className="flex items-center gap-2 rounded-xs px-3 py-2 text-sm text-ink transition-colors hover:bg-raised"
                      >
                        <span aria-hidden="true" className="size-4 text-center text-faint">
                          ↗
                        </span>
                        View public profile
                      </Link>
                    ) : null}

                    {profileHref ? (
                      <Link
                        href={profileHref}
                        className="flex items-center gap-2 rounded-xs px-3 py-2 text-sm text-ink transition-colors hover:bg-raised"
                      >
                        <UserRound aria-hidden="true" className="size-4 text-faint" />
                        Edit profile
                      </Link>
                    ) : null}

                    {settingsHref ? (
                      <Link
                        href={settingsHref}
                        className="flex items-center gap-2 rounded-xs px-3 py-2 text-sm text-ink transition-colors hover:bg-raised"
                      >
                        <Settings aria-hidden="true" className="size-4 text-faint" />
                        Account settings
                      </Link>
                    ) : null}
                  </div>

                  <form action={signOut} className="border-t border-line p-2">
                    <button
                      type="submit"
                      className="flex w-full items-center gap-2 rounded-xs px-3 py-2 text-sm text-muted transition-colors hover:bg-raised hover:text-ink"
                    >
                      <LogOut aria-hidden="true" className="size-4" />
                      Sign out
                    </button>
                  </form>
                </div>
              ) : null}
            </div>
          ) : null}

          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls={mobileId}
            onClick={() => setMobileOpen((open) => !open)}
            className="inline-flex size-10 items-center justify-center border border-line-strong text-ink transition-colors hover:border-accent hover:text-accent lg:hidden"
          >
            {mobileOpen ? (
              <X aria-hidden="true" className="size-5" />
            ) : (
              <Menu aria-hidden="true" className="size-5" />
            )}
            <span className="sr-only">{mobileOpen ? "Close menu" : "Open menu"}</span>
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div
          ref={mobilePanelRef}
          id={mobileId}
          onClickCapture={(event) => {
            if ((event.target as HTMLElement).closest("a[href]")) setMobileOpen(false);
          }}
          className="fixed inset-x-0 top-16 bottom-0 z-50 overflow-y-auto border-t border-line bg-canvas px-5 py-6 lg:hidden"
        >
          {viewer ? (
            <>
              <div className="flex items-start gap-3 border border-line bg-surface p-4">
                <Avatar viewer={viewer} name={displayName} size="size-11" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{displayName}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {viewer.email ?? "Signed in"}
                  </p>
                  <p className="mt-2 font-mono text-[9px] tracking-[0.14em] text-accent uppercase">
                    {roleLabel}
                    {roleReady ? " workspace" : ""}
                  </p>
                </div>
                <div className="sm:hidden">
                  <ThemeToggle />
                </div>
              </div>

              <nav aria-label="Mobile workspace" className="mt-6 flex flex-col">
                {nav.map((item) => {
                  const active = isNavigationItemActive(
                    pathname,
                    item.href,
                    role && roleReady ? dashboardPath(role) : item.href,
                  );

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={
                        active
                          ? "border-b border-line py-4 text-lg text-accent"
                          : "border-b border-line py-4 text-lg text-ink transition-colors hover:text-accent"
                      }
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-6 space-y-1">
                {publicProfileHref ? (
                  <Link
                    href={publicProfileHref}
                    className="block px-1 py-2 text-sm text-muted transition-colors hover:text-ink"
                  >
                    View public profile
                  </Link>
                ) : null}
                {profileHref ? (
                  <Link
                    href={profileHref}
                    className="block px-1 py-2 text-sm text-muted transition-colors hover:text-ink"
                  >
                    Edit profile
                  </Link>
                ) : null}
                {settingsHref ? (
                  <Link
                    href={settingsHref}
                    className="block px-1 py-2 text-sm text-muted transition-colors hover:text-ink"
                  >
                    Account settings
                  </Link>
                ) : null}
              </div>

              <form action={signOut} className="mt-6 border-t border-line pt-5">
                <button
                  type="submit"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xs border border-line-strong bg-raised px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  <LogOut aria-hidden="true" className="size-4" />
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <>
              <nav aria-label="Mobile primary" className="flex flex-col">
                {navigation.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="border-b border-line py-4 text-lg text-ink transition-colors hover:text-accent"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>

              <div className="mt-6 grid gap-3">
                <Link
                  href="/sign-up"
                  className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
                >
                  Create account
                </Link>
                <Link
                  href="/sign-in"
                  className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  Sign in
                </Link>
              </div>

              <div className="mt-6 sm:hidden">
                <ThemeToggle />
              </div>
            </>
          )}
        </div>
      ) : null}
    </header>
  );
}
