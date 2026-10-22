import { CalendarDays, ExternalLink, Laptop, MapPin } from "lucide-react";

import type { PublicProfile } from "@/lib/profile/queries";
import {
  formatAvailability,
  formatExperienceLevel,
  formatPublishedDate,
  formatTargetRole,
  formatTrack,
  formatWebsiteLabel,
  formatWorkModes,
} from "@/lib/profile/format";

export function ProfileHeader({ profile }: { profile: PublicProfile }) {
  const displayName = profile.display_name ?? (profile.handle ? `@${profile.handle}` : "Profile");
  const track = formatTrack(profile.primary_track);
  const availability = formatAvailability(profile.availability);
  const experienceLevel = formatExperienceLevel(profile.experience_level);
  const workModes = formatWorkModes(profile.work_modes);
  const published = formatPublishedDate(profile.published_at);
  const targetRoles = profile.target_roles ?? [];

  return (
    <header className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {profile.handle ? <p className="meta-label">@{profile.handle}</p> : null}

          <h1 className="mt-1.5 font-display text-3xl leading-tight tracking-[-0.025em] break-words text-ink sm:text-4xl">
            {displayName}
          </h1>

          {profile.headline ? (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted sm:text-base">
              {profile.headline}
            </p>
          ) : null}
        </div>

        {availability ? (
          <span className="shrink-0 border border-verified/40 bg-verified/10 px-2.5 py-1 text-xs font-medium text-verified">
            {availability}
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted sm:text-sm">
        {profile.location ? (
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden="true" className="size-3.5 text-faint" />
            {profile.location}
          </span>
        ) : null}

        {track ? (
          <span className="border border-line-strong px-2 py-0.5 font-mono text-[10px] tracking-[0.14em] uppercase">
            {track}
          </span>
        ) : null}

        {experienceLevel ? (
          <span className="border border-line-strong bg-raised px-2 py-0.5 font-mono text-[10px] tracking-[0.14em] uppercase">
            {experienceLevel}
          </span>
        ) : null}

        {workModes ? (
          <span className="inline-flex items-center gap-1.5">
            <Laptop aria-hidden="true" className="size-3.5 text-faint" />
            {workModes}
          </span>
        ) : null}
      </div>

      {targetRoles.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {targetRoles.map((role) => (
            <span
              key={role}
              className="border border-accent/40 bg-accent/5 px-2 py-0.5 text-[11px] text-ink"
            >
              {formatTargetRole(role)}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        {profile.website_url ? (
          <a
            href={profile.website_url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex max-w-full items-center gap-2 border border-line-strong px-2.5 py-1.5 text-xs break-all text-ink transition-colors hover:border-accent hover:text-accent"
          >
            <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
            {formatWebsiteLabel(profile.website_url)}
          </a>
        ) : null}

        {published ? (
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-faint uppercase">
            <CalendarDays aria-hidden="true" className="size-3.5" />
            Published {published}
          </span>
        ) : null}
      </div>
    </header>
  );
}
