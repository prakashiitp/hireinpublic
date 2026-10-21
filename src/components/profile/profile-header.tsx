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
  const interests = profile.interests ?? [];

  return (
    <header>
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-5">
          {profile.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- avatars are validated https URLs from outside Next's image domains.
            <img
              src={profile.avatar_url}
              alt={`${displayName} profile photo`}
              width={64}
              height={64}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="size-16 shrink-0 border border-line-strong object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="grid size-16 shrink-0 place-items-center border border-accent/50 bg-accent/10 font-display text-2xl text-accent"
            >
              {getInitials(profile.display_name ?? profile.handle)}
            </div>
          )}

          <div>
            {profile.handle ? (
              <p className="font-mono text-[11px] tracking-[0.16em] text-faint uppercase">
                @{profile.handle}
              </p>
            ) : null}

            <h1 className="mt-3 font-display text-4xl leading-tight text-ink sm:text-5xl">
              {displayName}
            </h1>

            {profile.headline ? (
              <p className="mt-4 max-w-2xl text-lg leading-8 text-muted">{profile.headline}</p>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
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

              {targetRoles.map((role) => (
                <span
                  key={role}
                  className="border border-accent/40 bg-accent/5 px-2.5 py-1 text-xs text-ink"
                >
                  {formatTargetRole(role)}
                </span>
              ))}

              {availability ? (
                <span className="border border-verified/30 bg-verified/10 px-2.5 py-1 text-verified">
                  {availability}
                </span>
              ) : null}

              {profile.location ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin aria-hidden="true" className="size-4 text-faint" />
                  {profile.location}
                </span>
              ) : null}
            </div>

            {interests.length > 0 ? (
              <p className="mt-3 text-sm leading-6 text-muted">
                <span className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                  Interests
                </span>{" "}
                {interests.join(" · ")}
              </p>
            ) : null}
          </div>
        </div>

        {profile.website_url ? (
          <a
            href={profile.website_url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex max-w-full items-center gap-2 border border-line-strong px-4 py-2.5 text-sm break-all text-ink transition-colors hover:border-accent hover:text-accent"
          >
            <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
            {formatWebsiteLabel(profile.website_url)}
          </a>
        ) : null}
      </div>

      {published ? (
        <p className="mt-8 flex items-center gap-2 border-t border-line pt-5 font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
          <CalendarDays aria-hidden="true" className="size-4" />
          Published {published}
        </p>
      ) : null}
    </header>
  );
}
