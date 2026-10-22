import { ArrowUpRight, Bookmark, CalendarClock, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { signOut } from "@/app/auth/actions";
import { MeetingTime } from "@/components/meetings/meeting-time";
import { Eyebrow } from "@/components/ui/eyebrow";
import { requireRole } from "@/lib/auth/authorization";
import { getRecruiterDashboard } from "@/lib/dashboard/queries";
import { formatExperienceLevel, formatTrack } from "@/lib/profile/format";

export const metadata: Metadata = {
  title: "Recruiter workspace — HireInPublic",
  robots: { index: false, follow: false },
};

const statusMessages: Record<string, string> = {
  onboarded: "Recruiter setup complete. Start by discovering candidates through their public work.",
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function Metric({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="border border-line bg-surface p-5">
      <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">{label}</p>
      <p className="mt-2 font-display text-3xl leading-none text-ink">{value}</p>
      {hint ? <p className="mt-2 text-xs leading-5 text-muted">{hint}</p> : null}
    </div>
  );
}

export default async function RecruiterDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ profile, email }, parameters] = await Promise.all([
    requireRole("recruiter", "/recruiter"),
    searchParams,
  ]);
  const dashboard = await getRecruiterDashboard();
  const statusMessage = statusMessages[first(parameters.status) ?? ""];
  const recent = dashboard.shortlist.slice(0, 4);

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="max-w-5xl">
          <Eyebrow>Recruiter workspace</Eyebrow>
          <div className="mt-6 flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-2xl">
              <h1 className="font-display text-4xl leading-tight text-ink sm:text-5xl">
                {profile.display_name
                  ? `Welcome back, ${profile.display_name}`
                  : "Hire from evidence"}
              </h1>
              <p className="mt-5 text-sm leading-7 text-muted sm:text-base">
                Find candidates through public projects and work logs, keep a private shortlist, and
                request meetings only when you have enough context.
              </p>
            </div>
            <Link
              href="/recruiter/discover"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
            >
              <Users aria-hidden="true" className="size-4" />
              Discover candidates
            </Link>
          </div>

          {statusMessage ? (
            <p
              role="status"
              className="mt-6 border border-verified/40 bg-verified/10 px-4 py-3 text-sm text-ink"
            >
              {statusMessage}
            </p>
          ) : null}

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric
              label="Shortlist"
              value={dashboard.shortlist.length}
              hint={`${dashboard.notes} with private notes`}
            />
            <Metric
              label="Open requests"
              value={dashboard.meetings.proposed}
              hint="Waiting for a candidate to respond"
            />
            <Metric
              label="Confirmed"
              value={dashboard.meetings.acceptedUpcoming}
              hint="Upcoming meetings"
            />
            <Metric
              label="Company"
              value={profile.company ?? "—"}
              hint={profile.headline ?? "Add a headline from your profile"}
            />
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="border border-line bg-surface p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl text-ink">Recent shortlist</h2>
                <Link
                  href="/recruiter/shortlist"
                  className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
                >
                  View all <ArrowUpRight aria-hidden="true" className="size-4" />
                </Link>
              </div>

              {recent.length === 0 ? (
                <div className="mt-5 border border-line bg-raised px-5 py-6">
                  <p className="flex items-center gap-2 text-sm font-medium text-ink">
                    <Bookmark aria-hidden="true" className="size-4 text-faint" />
                    Nothing saved yet
                  </p>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    Open a candidate&apos;s public work record and add them to your shortlist when
                    their evidence fits the role.
                  </p>
                  <Link
                    href="/recruiter/discover"
                    className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    Browse candidates
                  </Link>
                </div>
              ) : (
                <ul className="mt-5 space-y-3">
                  {recent.map((entry) => {
                    const summary = dashboard.summaries.get(entry.candidateHandle);
                    const meta = [
                      formatTrack(summary?.primary_track ?? null),
                      formatExperienceLevel(summary?.experience_level ?? null),
                      summary ? `${summary.evidence_score} public evidence items` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ");

                    return (
                      <li key={entry.id} className="border border-line bg-raised p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Link
                              href={`/${entry.candidateHandle}`}
                              className="font-medium text-ink underline-offset-4 hover:text-accent hover:underline"
                            >
                              {summary?.display_name ?? `@${entry.candidateHandle}`}
                            </Link>
                            <p className="mt-1 text-xs text-muted">{meta || "Public profile"}</p>
                          </div>
                          {entry.note ? (
                            <span className="border border-accent/30 bg-accent/10 px-2 py-1 font-mono text-[9px] tracking-[0.1em] text-accent uppercase">
                              Note
                            </span>
                          ) : null}
                        </div>
                        {entry.note ? (
                          <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted">
                            {entry.note}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="border border-line bg-surface p-6 sm:p-8">
              <h2 className="font-display text-2xl text-ink">Next meeting</h2>
              {dashboard.meetings.next ? (
                <div className="mt-5">
                  <p className="font-medium text-ink">{dashboard.meetings.next.title}</p>
                  <p className="mt-2 text-sm text-muted">
                    with @{dashboard.meetings.next.candidateHandle}
                  </p>
                  <p className="mt-3 flex items-center gap-2 text-sm text-ink">
                    <CalendarClock aria-hidden="true" className="size-4 text-faint" />
                    <MeetingTime iso={dashboard.meetings.next.startsAt} />
                  </p>
                  <Link
                    href="/recruiter/meetings"
                    className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    Manage meetings
                  </Link>
                </div>
              ) : (
                <div className="mt-5">
                  <p className="text-sm leading-6 text-muted">
                    No confirmed meetings yet. A request is only booked after the candidate accepts.
                  </p>
                  <Link
                    href="/recruiter/meetings"
                    className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    View requests
                  </Link>
                </div>
              )}

              <div className="mt-8 border-t border-line pt-6">
                <p className="text-xs text-faint">Signed in as</p>
                <p className="mt-1 text-sm break-words text-ink">{email ?? "GitHub account"}</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link
                    href="/recruiter/profile"
                    className="inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    Recruiter profile
                  </Link>
                  <Link
                    href="/recruiter/settings"
                    className="inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    Settings
                  </Link>
                </div>
                <form action={signOut} className="mt-4">
                  <button
                    type="submit"
                    className="inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong bg-raised px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    Sign out
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
