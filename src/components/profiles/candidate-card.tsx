import Link from "next/link";

import type { DiscoverableCandidate } from "@/lib/profile/queries";
import { formatTrack, getInitials } from "@/lib/profile/format";
import { cn } from "@/lib/cn";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[9px] tracking-[0.12em] text-faint uppercase">{label}</dt>
      <dd className="mt-0.5 font-display text-lg leading-none text-ink">{value}</dd>
    </div>
  );
}

/**
 * A square discovery tile for one public candidate profile. Renders as a
 * single link so the whole block is clickable, with the counts of the
 * candidate's public evidence shown at a glance.
 */
export function CandidateCard({ candidate }: { candidate: DiscoverableCandidate }) {
  const name = candidate.display_name ?? `@${candidate.handle}`;
  const track = formatTrack(candidate.primary_track);
  const isOpen =
    candidate.availability === "open" || candidate.availability === "open_to_opportunities";

  return (
    <Link
      href={`/${candidate.handle}`}
      className="group relative flex aspect-square flex-col justify-between overflow-hidden rounded-2xl border border-line bg-surface p-4 transition-colors duration-150 hover:border-accent sm:p-5"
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
            className="size-11 shrink-0 rounded-full border border-line object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-accent/40 bg-accent/10 font-mono text-xs text-accent"
          >
            {getInitials(candidate.display_name ?? candidate.handle)}
          </span>
        )}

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
      </div>

      <div className="min-w-0">
        <p className="truncate font-display text-lg leading-tight text-ink">{name}</p>
        <p className="mt-0.5 truncate font-mono text-[10px] tracking-[0.1em] text-faint">
          @{candidate.handle}
        </p>
        {candidate.headline ? (
          <p className="mt-2 line-clamp-3 text-xs leading-5 text-muted">{candidate.headline}</p>
        ) : null}
      </div>

      <div className="space-y-3">
        {track ? (
          <span className="inline-flex border border-line px-2 py-0.5 font-mono text-[9px] tracking-[0.1em] text-muted uppercase">
            {track}
          </span>
        ) : null}

        <dl className="flex items-center gap-4 border-t border-line pt-3">
          <Stat label="Projects" value={candidate.projectCount} />
          <Stat label="Skills" value={candidate.skillCount} />
          <Stat label="Tasks" value={candidate.taskCount} />
        </dl>
      </div>
    </Link>
  );
}
