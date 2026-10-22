import Link from "next/link";

import { MeetingProposalForm } from "@/components/meetings/meeting-proposal-form";
import { MeetingTime } from "@/components/meetings/meeting-time";
import { describeMeetingStatus, formatMeetingDuration } from "@/lib/meetings/format";
import type { MeetingRecord } from "@/lib/meetings/queries";

/**
 * The recruiter-facing control on a public profile. It never claims a meeting is
 * booked: an existing request is shown with its real status, and a new one is
 * explicitly described as a request the candidate has to accept.
 */
export function MeetingPanel({
  handle,
  displayName,
  signedIn,
  isOwnProfile,
  active,
}: {
  handle: string;
  displayName: string;
  signedIn: boolean;
  isOwnProfile: boolean;
  active: MeetingRecord | null;
}) {
  if (isOwnProfile) return null;

  if (!signedIn) {
    return (
      <aside className="mt-6 border border-line bg-surface p-5 sm:p-6">
        <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
          Request a meeting
        </p>
        <p className="mt-3 max-w-lg text-sm leading-7 text-muted">
          <Link
            href="/sign-in"
            className="text-ink underline-offset-4 transition-colors hover:text-accent hover:underline"
          >
            Sign in
          </Link>{" "}
          to propose a time and agenda. Nothing is booked until{" "}
          <span className="text-ink">{displayName}</span> accepts.
        </p>
      </aside>
    );
  }

  if (active) {
    const confirmed = active.status === "accepted";

    return (
      <section className="mt-6 border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
            Your meeting request
          </p>
          <span
            className={
              confirmed
                ? "font-mono text-[10px] tracking-[0.14em] text-verified uppercase"
                : "font-mono text-[10px] tracking-[0.14em] text-warning uppercase"
            }
          >
            {describeMeetingStatus(active.status, "outgoing")}
          </span>
        </div>

        <p className="mt-3 text-sm font-medium text-ink">{active.title}</p>

        <p className="mt-1 text-sm leading-6 text-muted">
          <MeetingTime iso={active.startsAt} /> · {formatMeetingDuration(active.durationMinutes)}
        </p>

        <p className="mt-3 max-w-xl text-xs leading-5 text-faint">
          {confirmed
            ? "Confirmed. The meeting is on both of your lists."
            : `Waiting for ${displayName} to respond. You can change the time or cancel while it is open.`}
        </p>

        <Link
          href="/recruiter/meetings"
          className="mt-4 inline-flex min-h-9 items-center justify-center rounded-xs border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent"
        >
          Manage this request
        </Link>
      </section>
    );
  }

  return (
    <section className="mt-6 border border-line bg-surface p-5 sm:p-6">
      <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
        Propose a meeting
      </p>
      <p className="mt-3 max-w-xl text-sm leading-7 text-muted">
        Send {displayName} a time and agenda. It stays a request until they accept, and either side
        can cancel later.
      </p>

      <MeetingProposalForm handle={handle} candidateName={displayName} />
    </section>
  );
}
