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
  getInitials,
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
    <header>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
        {profile.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- avatars are validated https URLs from outside Next's image domains.
          <img
            src={profile.avatar_url}
            alt={`${displayName} profile photo`}
            width={112}
            height={112}
            referrerPolicy="no-referrer"
            className="size-24 shrink-0 border-4 border-surface object-cover shadow-[0_12px_40px_-16px_rgba(0,0,0,0.8)] sm:size-28"
          />
        ) : (
          <div
            aria-hidden="true"
            className="grid size-24 shrink-0 place-items-center border-4 border-surface bg-accent/10 font-display text-4xl text-accent shadow-[0_12px_40px_-16px_rgba(0,0,0,0.8)] sm:size-28"
          >
            {getInitials(profile.display_name ?? profile.handle)}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              {profile.handle ? (
                <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                  @{profile.handle}
                </p>
              ) : null}

              <h1 className="mt-2 font-display text-4xl leading-tight break-words text-ink sm:text-5xl">
                {displayName}
              </h1>

              {profile.headline ? (
                <p className="mt-3 max-w-2xl text-base leading-7 text-muted sm:text-lg">
                  {profile.headline}
                </p>
              ) : null}
            </div>

            {availability ? (
              <span className="shrink-0 border border-verified/40 bg-verified/10 px-3 py-1.5 text-xs font-medium text-verified">
                {availability}
              </span>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
            {profile.location ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin aria-hidden="true" className="size-4 text-faint" />
                {profile.location}
              </span>
            ) : null}

            {track ? (
              <span className="border border-line-strong px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase">
                {track}
              </span>
            ) : null}

            {experienceLevel ? (
              <span className="border border-line-strong bg-raised px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase">
                {experienceLevel}
              </span>
            ) : null}

            {workModes ? (
              <span className="inline-flex items-center gap-1.5">
                <Laptop aria-hidden="true" className="size-4 text-faint" />
                {workModes}
              </span>
            ) : null}
          </div>

          {targetRoles.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {targetRoles.map((role) => (
                <span
                  key={role}
                  className="border border-accent/40 bg-accent/5 px-2.5 py-1 text-xs text-ink"
                >
                  {formatTargetRole(role)}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {profile.website_url ? (
              <a
                href={profile.website_url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex max-w-full items-center gap-2 border border-line-strong px-3 py-2 text-xs break-all text-ink transition-colors hover:border-accent hover:text-accent"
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
        </div>
      </div>
    </header>
  );
}
