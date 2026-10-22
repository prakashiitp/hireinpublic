import {
  ArrowUpRight,
  Bookmark,
  CalendarClock,
  Search,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { MeetingTime } from "@/components/meetings/meeting-time";
import { Eyebrow } from "@/components/ui/eyebrow";
import { requireRole } from "@/lib/auth/authorization";
import { getRecruiterDashboard } from "@/lib/dashboard/queries";
import { formatExperienceLevel, formatTrack, getInitials } from "@/lib/profile/format";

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
      <p className="mt-2 truncate font-display text-3xl leading-none text-ink">{value}</p>
      {hint ? <p className="mt-2 text-xs leading-5 text-muted">{hint}</p> : null}
    </div>
  );
}

export default async function RecruiterDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ profile }, parameters] = await Promise.all([
    requireRole("recruiter", "/recruiter"),
    searchParams,
  ]);
  const dashboard = await getRecruiterDashboard();
  const statusMessage = statusMessages[first(parameters.status) ?? ""];
  const recent = dashboard.shortlist.slice(0, 4);
  const displayName = profile.display_name ?? "Your hiring workspace";

  return (
    <section className="border-b border-line">
      <div className="shell py-10 sm:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>Recruiter workspace</Eyebrow>

          <div className="mt-5 overflow-hidden border border-line bg-surface">
            <div className="relative h-20 overflow-hidden border-b border-line bg-raised">
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[linear-gradient(120deg,color-mix(in_oklab,var(--color-accent)_20%,transparent),transparent_60%,color-mix(in_oklab,var(--color-verified)_12%,transparent))]"
              />
              <div aria-hidden="true" className="hero-grid absolute inset-0 opacity-50" />
            </div>

            <div className="px-5 pb-6 sm:px-8 sm:pb-8">
              <div className="relative">
                <div className="absolute -top-10 left-0 z-10 sm:-top-12">
                  {profile.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={profile.avatar_url}
                      alt=""
                      width={80}
                      height={80}
                      referrerPolicy="no-referrer"
                      className="size-20 shrink-0 border-4 border-surface object-cover sm:size-24"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="grid size-20 shrink-0 place-items-center border-4 border-surface bg-accent/10 font-display text-3xl text-accent sm:size-24"
                    >
                      {getInitials(profile.display_name ?? profile.company)}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-4 pt-12 sm:pt-14 xl:flex-row xl:items-end xl:justify-between xl:gap-5 xl:pt-0 xl:pl-28">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                      {profile.company ?? "Hiring team"}
                    </p>
                    <h1 className="mt-1 font-display text-3xl leading-tight break-words text-ink sm:text-4xl">
                      Welcome back, {displayName}
                    </h1>
                    <p className="mt-1 max-w-xl text-sm leading-6 text-muted">
                      {profile.headline ??
                        "Find candidates through public projects and work logs, not just keywords."}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 xl:shrink-0 xl:pb-1">
                    <Link
                      href="/recruiter/profile"
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                    >
                      <UserRound aria-hidden="true" className="size-4" />
                      Recruiter profile
                    </Link>
                    <Link
                      href="/recruiter/discover"
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xs bg-accent px-4 py-2 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
                    >
                      <Users aria-hidden="true" className="size-4" />
                      Discover candidates
                    </Link>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5 text-sm">
                <span className="border border-line-strong bg-raised px-2.5 py-1 text-muted">
                  Private workspace
                </span>
                <span className="text-muted">
                  Recruiter profiles, shortlist notes and meeting requests never appear in candidate
                  discovery.
                </span>
              </div>
            </div>
          </div>

          {statusMessage ? (
            <p
              role="status"
              className="mt-6 border border-verified/40 bg-verified/10 px-4 py-3 text-sm text-ink"
            >
              {statusMessage}
            </p>
          ) : null}

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            <div className="space-y-6">
              <section className="border border-line bg-surface p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                      Hiring pipeline
                    </p>
                    <h2 className="mt-2 font-display text-2xl text-ink">Recent shortlist</h2>
                  </div>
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
                            <div className="flex min-w-0 items-start gap-3">
                              {summary?.avatar_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={summary.avatar_url}
                                  alt=""
                                  width={40}
                                  height={40}
                                  className="size-10 shrink-0 border border-line object-cover"
                                />
                              ) : (
                                <span
                                  aria-hidden="true"
                                  className="grid size-10 shrink-0 place-items-center border border-line bg-surface font-display text-sm text-muted"
                                >
                                  {getInitials(summary?.display_name ?? entry.candidateHandle)}
                                </span>
                              )}
                              <div className="min-w-0">
                                <Link
                                  href={`/${entry.candidateHandle}`}
                                  className="font-medium text-ink underline-offset-4 hover:text-accent hover:underline"
                                >
                                  {summary?.display_name ?? `@${entry.candidateHandle}`}
                                </Link>
                                <p className="mt-1 text-xs text-muted">
                                  {meta || "Public profile"}
                                </p>
                              </div>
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
              </section>

              <section className="border border-line bg-surface p-6 sm:p-8">
                <h2 className="font-display text-2xl text-ink">Hiring tools</h2>
                <p className="mt-2 text-sm leading-7 text-muted">
                  Keep the pipeline moving without losing the evidence behind each decision.
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <Link
                    href="/recruiter/discover"
                    className="group flex items-start gap-4 border border-line bg-raised p-4 transition-colors hover:border-accent"
                  >
                    <span className="grid size-10 shrink-0 place-items-center border border-line-strong bg-surface text-faint group-hover:text-accent">
                      <Search aria-hidden="true" className="size-4" />
                    </span>
                    <span>
                      <span className="flex items-center gap-2 text-sm font-medium text-ink">
                        Discover candidates
                        <ArrowUpRight aria-hidden="true" className="size-4 text-faint" />
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-muted">
                        Filter by track, skills, availability and evidence depth.
                      </span>
                    </span>
                  </Link>
                  <Link
                    href="/recruiter/shortlist"
                    className="group flex items-start gap-4 border border-line bg-raised p-4 transition-colors hover:border-accent"
                  >
                    <span className="grid size-10 shrink-0 place-items-center border border-line-strong bg-surface text-faint group-hover:text-accent">
                      <Bookmark aria-hidden="true" className="size-4" />
                    </span>
                    <span>
                      <span className="flex items-center gap-2 text-sm font-medium text-ink">
                        Private shortlist
                        <ArrowUpRight aria-hidden="true" className="size-4 text-faint" />
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-muted">
                        Keep notes only your account can read.
                      </span>
                    </span>
                  </Link>
                  <Link
                    href="/recruiter/meetings"
                    className="group flex items-start gap-4 border border-line bg-raised p-4 transition-colors hover:border-accent"
                  >
                    <span className="grid size-10 shrink-0 place-items-center border border-line-strong bg-surface text-faint group-hover:text-accent">
                      <CalendarClock aria-hidden="true" className="size-4" />
                    </span>
                    <span>
                      <span className="flex items-center gap-2 text-sm font-medium text-ink">
                        Meetings
                        <ArrowUpRight aria-hidden="true" className="size-4 text-faint" />
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-muted">
                        Track requests until a candidate accepts.
                      </span>
                    </span>
                  </Link>
                  <Link
                    href="/recruiter/profile"
                    className="group flex items-start gap-4 border border-line bg-raised p-4 transition-colors hover:border-accent"
                  >
                    <span className="grid size-10 shrink-0 place-items-center border border-line-strong bg-surface text-faint group-hover:text-accent">
                      <Settings aria-hidden="true" className="size-4" />
                    </span>
                    <span>
                      <span className="flex items-center gap-2 text-sm font-medium text-ink">
                        Team profile
                        <ArrowUpRight aria-hidden="true" className="size-4 text-faint" />
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-muted">
                        What candidates see when you request a meeting.
                      </span>
                    </span>
                  </Link>
                </div>
              </section>
            </div>

            <aside className="space-y-6 lg:sticky lg:top-24">
              <section className="border border-line bg-surface p-6">
                <h2 className="font-display text-2xl text-ink">Next meeting</h2>
                {dashboard.meetings.next ? (
                  <div className="mt-4">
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
                  <div className="mt-4">
                    <p className="text-sm leading-6 text-muted">
                      No confirmed meetings yet. A request is only booked after the candidate
                      accepts.
                    </p>
                    <Link
                      href="/recruiter/meetings"
                      className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                    >
                      View requests
                    </Link>
                  </div>
                )}
              </section>

              <section className="border border-line bg-raised p-5">
                <p className="text-sm font-medium text-ink">Candidate privacy</p>
                <p className="mt-2 text-xs leading-5 text-muted">
                  Shortlist notes are never shown to candidates. Meeting requests stay pending until
                  the candidate accepts, and recruiters never appear in discovery.
                </p>
              </section>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}
