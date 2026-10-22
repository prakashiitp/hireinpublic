import { Bookmark } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/cn";
import {
  formatExperienceLevel,
  formatTrack,
  formatWorkModes,
  getInitials,
} from "@/lib/profile/format";
import type { DiscoverableCandidate } from "@/lib/profile/queries";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[9px] tracking-[0.12em] text-faint uppercase">{label}</dt>
      <dd className="mt-0.5 font-display text-base leading-none text-ink">{value}</dd>
    </div>
  );
}

/**
 * A square discovery tile for one public candidate profile, written for
 * recruiters: the stack leads, then the role and the arrangements, then the
 * depth of public evidence. Renders as a single link so the whole block is
 * clickable.
 */
export function CandidateCard({
  candidate,
  shortlisted = false,
}: {
  candidate: DiscoverableCandidate;
  shortlisted?: boolean;
}) {
  const name = candidate.display_name ?? `@${candidate.handle}`;
  const track = formatTrack(candidate.primary_track);
  const level = formatExperienceLevel(candidate.experience_level);
  const workModes = formatWorkModes(candidate.work_modes);
  const meta = [track, level, workModes].filter(Boolean).join(" · ");
  const isOpen =
    candidate.availability === "open" || candidate.availability === "open_to_opportunities";
  const hiddenSkills = Math.max(candidate.skill_count - candidate.topSkills.length, 0);

  return (
    <Link
      href={`/${candidate.handle}`}
      className="group relative flex aspect-[5/4] min-h-[13.5rem] flex-col justify-between gap-2.5 overflow-hidden rounded-xs border border-line bg-surface p-3.5 transition-colors duration-150 hover:border-accent sm:p-4"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 size-28 rounded-full bg-accent/15 opacity-0 blur-2xl transition-opacity duration-200 group-hover:opacity-100"
      />

      <div className="flex items-start justify-between gap-3">
        {candidate.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- avatars are validated https URLs from outside Next's image domains.
          <img
            src={candidate.avatar_url}
            alt=""
            width={44}
            height={44}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="size-10 shrink-0 rounded-full border border-line object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-full border border-accent/40 bg-accent/10 font-mono text-xs text-accent"
          >
            {getInitials(candidate.display_name ?? candidate.handle)}
          </span>
        )}

        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {candidate.availability ? (
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9px] tracking-[0.1em] uppercase",
                isOpen
                  ? "border-verified/40 bg-verified/10 text-verified"
                  : "border-line-strong bg-raised text-muted",
              )}
            >
              <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full", isOpen ? "bg-verified" : "bg-faint")}
              />
              {isOpen ? "Open" : "Closed"}
            </span>
          ) : null}

          {shortlisted ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-2 py-0.5 font-mono text-[9px] tracking-[0.1em] text-accent uppercase">
              <Bookmark aria-hidden="true" className="size-2.5" />
              Saved
            </span>
          ) : null}
        </div>
      </div>

      <div className="min-w-0">
        <p className="truncate font-display text-base leading-tight text-ink sm:text-lg">{name}</p>
        <p className="mt-0.5 truncate font-mono text-[10px] tracking-[0.1em] text-faint">
          @{candidate.handle}
        </p>
        {candidate.headline ? (
          <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted">{candidate.headline}</p>
        ) : null}
      </div>

      <div className="space-y-2.5">
        {meta ? (
          <p className="truncate font-mono text-[9px] tracking-[0.1em] text-faint uppercase">
            {meta}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-1.5">
          {candidate.topSkills.map((skill) => (
            <span
              key={skill}
              className="inline-flex max-w-full truncate rounded-full border border-accent/30 bg-accent/5 px-2 py-0.5 text-[10px] text-ink"
            >
              {skill}
            </span>
          ))}

          {hiddenSkills > 0 ? (
            <span className="inline-flex rounded-full border border-line px-2 py-0.5 font-mono text-[9px] text-faint">
              +{hiddenSkills}
            </span>
          ) : null}
        </div>

        <dl className="flex items-center gap-4 border-t border-line pt-2.5">
          <Stat label="Projects" value={candidate.project_count} />
          <Stat label="Skills" value={candidate.skill_count} />
          <Stat label="Tasks" value={candidate.task_count} />
        </dl>
      </div>
    </Link>
  );
}
