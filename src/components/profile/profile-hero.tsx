import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { getInitials } from "@/lib/profile/format";

type ProfileHeroVariant = "workspace" | "public";

const heroVariants = {
  workspace: {
    cover: "h-20",
    gradient:
      "bg-[linear-gradient(120deg,color-mix(in_oklab,var(--color-accent)_20%,transparent),transparent_60%,color-mix(in_oklab,var(--color-verified)_12%,transparent))]",
    avatarOffset: "-top-10 sm:-top-12",
    avatar: "size-20 sm:size-24",
    initials: "text-3xl",
    content: "pt-12 sm:pt-14",
  },
  public: {
    cover: "h-20 sm:h-28",
    gradient:
      "bg-[linear-gradient(120deg,color-mix(in_oklab,var(--color-accent)_22%,transparent),transparent_55%,color-mix(in_oklab,var(--color-verified)_14%,transparent))]",
    avatarOffset: "-top-12 sm:-top-14",
    avatar: "size-24 shadow-[0_12px_40px_-16px_rgba(0,0,0,0.8)] sm:size-28",
    initials: "text-4xl",
    content: "pt-14 sm:pt-0 sm:pl-32",
  },
} as const;

type ProfileHeroProps = {
  variant?: ProfileHeroVariant;
  avatarUrl?: string | null;
  name?: string | null;
  fallback?: string | null;
  avatarAlt?: string;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  footer?: ReactNode;
};

/**
 * Shared profile banner. The cover is a painted layer behind the content, while
 * only the avatar is allowed to overlap it. Content always starts in the body so
 * a positioned cover can never paint over names, headlines or actions.
 */
export function ProfileHero({
  variant = "workspace",
  avatarUrl,
  name,
  fallback,
  avatarAlt = "",
  children,
  className,
  contentClassName,
  footer,
}: ProfileHeroProps) {
  const styles = heroVariants[variant];

  return (
    <div className={cn("overflow-hidden border border-line bg-surface", className)}>
      <div className={cn("relative overflow-hidden border-b border-line bg-raised", styles.cover)}>
        <div aria-hidden="true" className={cn("absolute inset-0", styles.gradient)} />
        <div aria-hidden="true" className="hero-grid absolute inset-0 opacity-50" />
      </div>

      <div className="px-5 pb-6 sm:px-8 sm:pb-8">
        <div className="relative">
          <div className={cn("absolute left-0 z-10", styles.avatarOffset)}>
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- avatars are validated https URLs from outside Next's image domains.
              <img
                src={avatarUrl}
                alt={avatarAlt}
                width={112}
                height={112}
                referrerPolicy="no-referrer"
                className={cn("shrink-0 border-4 border-surface object-cover", styles.avatar)}
              />
            ) : (
              <span
                aria-hidden="true"
                className={cn(
                  "grid shrink-0 place-items-center border-4 border-surface bg-accent/10 font-display text-accent",
                  styles.avatar,
                  styles.initials,
                )}
              >
                {getInitials(name ?? fallback ?? null)}
              </span>
            )}
          </div>

          <div className={cn(styles.content, contentClassName)}>{children}</div>
        </div>

        {footer}
      </div>
    </div>
  );
}

type WorkspaceProfileHeroProps = {
  avatarUrl: string | null;
  name: string | null;
  fallback: string | null;
  eyebrow: ReactNode;
  title: ReactNode;
  description: ReactNode;
  actions: ReactNode;
  footer?: ReactNode;
  actionsBreakpoint?: "lg" | "xl";
  className?: string;
};

const actionRows = {
  lg: "lg:flex-row lg:items-end lg:justify-between lg:gap-5 lg:pt-0 lg:pl-28",
  xl: "xl:flex-row xl:items-end xl:justify-between xl:gap-5 xl:pt-0 xl:pl-28",
} as const;

const actionGroups = {
  lg: "lg:shrink-0 lg:pb-1",
  xl: "xl:shrink-0 xl:pb-1",
} as const;

/** Dashboard variant used by candidate and recruiter workspaces. */
export function WorkspaceProfileHero({
  avatarUrl,
  name,
  fallback,
  eyebrow,
  title,
  description,
  actions,
  footer,
  actionsBreakpoint = "lg",
  className,
}: WorkspaceProfileHeroProps) {
  return (
    <ProfileHero
      variant="workspace"
      avatarUrl={avatarUrl}
      name={name}
      fallback={fallback}
      className={className}
      contentClassName={cn("flex flex-col gap-4", actionRows[actionsBreakpoint])}
      footer={footer}
    >
      <div className="min-w-0">
        <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">{eyebrow}</p>
        <h1 className="mt-1 font-display text-3xl leading-tight break-words text-ink sm:text-4xl">
          {title}
        </h1>
        <p className="mt-1 max-w-xl text-sm leading-6 text-muted">{description}</p>
      </div>

      <div className={cn("flex flex-wrap gap-2", actionGroups[actionsBreakpoint])}>{actions}</div>
    </ProfileHero>
  );
}
