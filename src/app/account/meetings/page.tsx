import { CalendarClock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { MeetingActionForm } from "@/components/meetings/meeting-action-form";
import { MeetingTime } from "@/components/meetings/meeting-time";
import { Eyebrow } from "@/components/ui/eyebrow";
import { describeMeetingStatus, formatMeetingDuration } from "@/lib/meetings/format";
import { getMyMeetings, type MeetingView } from "@/lib/meetings/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Your meetings — HireInPublic",
  robots: { index: false, follow: false },
};

function statusRank(meeting: MeetingView): number {
  if (meeting.status === "proposed") return 0;
  if (meeting.status === "accepted") return 1;
  return 2;
}

/** Open requests first, then confirmed upcoming, then closed ones newest first. */
function compareMeetings(a: MeetingView, b: MeetingView): number {
  const byStatus = statusRank(a) - statusRank(b);
  if (byStatus !== 0) return byStatus;

  return statusRank(a) === 2
    ? b.startsAt.localeCompare(a.startsAt)
    : a.startsAt.localeCompare(b.startsAt);
}

function counterpartName(meeting: MeetingView): string {
  if (meeting.counterparty?.displayName) return meeting.counterparty.displayName;

  return meeting.direction === "incoming" ? "A recruiter" : `@${meeting.candidateHandle}`;
}

function statusTone(meeting: MeetingView): string {
  if (meeting.status === "accepted") return "text-verified";
  if (meeting.status === "proposed") return "text-warning";
  return "text-faint";
}

function MeetingCard({ meeting }: { meeting: MeetingView }) {
  const name = counterpartName(meeting);
  const handle = meeting.counterparty?.handle ?? null;
  const profileHref = handle ? `/${handle}` : null;

  return (
    <li className="border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-xl leading-snug text-ink">
            {profileHref ? (
              <Link
                href={profileHref}
                className="underline-offset-4 transition-colors hover:text-accent hover:underline"
              >
                {name}
              </Link>
            ) : (
              name
            )}
          </p>
          {handle ? (
            <p className="mt-0.5 font-mono text-[10px] tracking-[0.1em] text-faint">@{handle}</p>
          ) : null}
        </div>

        <span
          className={`font-mono text-[10px] tracking-[0.14em] uppercase ${statusTone(meeting)}`}
        >
          {describeMeetingStatus(meeting.status, meeting.direction)}
        </span>
      </div>

      <p className="mt-4 text-sm font-medium text-ink">{meeting.title}</p>

      <p className="mt-1 text-sm leading-6 text-muted">
        <MeetingTime iso={meeting.startsAt} /> · {formatMeetingDuration(meeting.durationMinutes)}
      </p>

      {meeting.agenda ? (
        <p className="mt-3 max-w-2xl text-sm leading-7 whitespace-pre-line text-muted">
          {meeting.agenda}
        </p>
      ) : null}

      {meeting.locationUrl ? (
        <p className="mt-3 text-sm leading-6">
          <a
            href={meeting.locationUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="text-ink underline underline-offset-4 transition-colors hover:text-accent"
          >
            Joining link
          </a>
        </p>
      ) : null}

      {!meeting.counterparty ? (
        <p className="mt-3 border border-line-strong bg-raised px-4 py-3 text-sm text-muted">
          {meeting.direction === "outgoing"
            ? "This profile is not public right now. The request is kept, but their work record is hidden."
            : "This account has not published a public profile, so only the request details are shown."}
        </p>
      ) : null}

      <MeetingActionForm
        meetingId={meeting.id}
        direction={meeting.direction}
        status={meeting.status}
        durationMinutes={meeting.durationMinutes}
      />
    </li>
  );
}

export default async function MeetingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const meetings = await getMyMeetings();

  const incoming = meetings
    .filter((meeting) => meeting.direction === "incoming")
    .sort(compareMeetings);
  const outgoing = meetings
    .filter((meeting) => meeting.direction === "outgoing")
    .sort(compareMeetings);
  const awaitingResponse = incoming.filter((meeting) => meeting.status === "proposed").length;

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-3xl">
            <Eyebrow>Meetings</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Meeting requests
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              A recruiter can propose a time, but nothing is booked until the candidate accepts. An
              accepted meeting that either side changes goes back to a request.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/candidates"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Find candidates
            </Link>
            <Link
              href="/account"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to account
            </Link>
          </div>
        </div>

        {meetings.length === 0 ? (
          <div className="mt-10 border border-line bg-surface p-8 sm:p-10">
            <div className="flex items-center gap-3">
              <CalendarClock aria-hidden="true" className="size-5 text-faint" />
              <h2 className="font-display text-2xl text-ink">No meetings yet</h2>
            </div>
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted">
              Recruiters propose a time from a candidate&apos;s public work record. Candidates see
              the request here and decide whether to accept it.
            </p>
            <Link
              href="/candidates"
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
            >
              Browse candidates
            </Link>
          </div>
        ) : (
          <div className="mt-10 space-y-12">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl font-medium text-ink">Requests for you</h2>
                <span className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                  {incoming.length} {incoming.length === 1 ? "request" : "requests"} ·{" "}
                  {awaitingResponse} awaiting your response
                </span>
              </div>

              {incoming.length === 0 ? (
                <p className="mt-4 border border-line bg-surface px-5 py-4 text-sm text-muted">
                  No one has asked for your time yet. Your public record is what recruiters search.
                </p>
              ) : (
                <ul className="mt-5 space-y-4">
                  {incoming.map((meeting) => (
                    <MeetingCard key={meeting.id} meeting={meeting} />
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl font-medium text-ink">Requests you sent</h2>
                <span className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                  {outgoing.length} sent
                </span>
              </div>

              {outgoing.length === 0 ? (
                <p className="mt-4 border border-line bg-surface px-5 py-4 text-sm text-muted">
                  You have not proposed a meeting yet. Open a candidate&apos;s work record to send
                  one.
                </p>
              ) : (
                <ul className="mt-5 space-y-4">
                  {outgoing.map((meeting) => (
                    <MeetingCard key={meeting.id} meeting={meeting} />
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <p className="mt-12 max-w-3xl border-t border-line pt-5 text-xs leading-6 text-faint">
          Meetings are private to the two people involved. They are never shown on a public profile
          and never affect discovery order or evidence scores. Times are stored as absolute
          instants; each side sees them in their own timezone.
        </p>
      </div>
    </section>
  );
}
