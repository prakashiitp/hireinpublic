import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen, FolderGit2, ListChecks, Sparkles, UserRound } from "lucide-react";

import { Eyebrow } from "@/components/ui/eyebrow";
import { requireRole } from "@/lib/auth/authorization";
import { getCandidateDashboard } from "@/lib/dashboard/queries";
import { getInitials } from "@/lib/profile/format";

export const metadata: Metadata = {
  title: "Candidate workspace — HireInPublic",
  robots: { index: false, follow: false },
};

const statusMessages: Record<string, string> = {
  onboarded: "Setup complete. Add evidence or publish your profile when you are ready.",
  "onboarding-skipped": "Setup skipped. Finish it from your profile whenever you are ready.",
  published: "Your public profile is live. Only public evidence appears on it.",
  unpublished: "Your public profile is hidden. Recruiters can no longer find it.",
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

function ActionCard({
  href,
  icon,
  title,
  description,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-4 border border-line bg-raised p-4 transition-colors hover:border-accent"
    >
      <span className="grid size-10 shrink-0 place-items-center border border-line-strong bg-surface text-faint transition-colors group-hover:text-accent">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-ink">{title}</span>
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
          />
        </span>
        <span className="mt-1 block text-xs leading-5 text-muted">{description}</span>
      </span>
    </Link>
  );
}

export default async function CandidateDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ profile }, parameters] = await Promise.all([
    requireRole("candidate", "/candidate"),
    searchParams,
  ]);
  const { counts, meetings } = await getCandidateDashboard();

  const statusMessage = statusMessages[first(parameters.status) ?? ""];
  const checklist = [
    Boolean(profile.handle && profile.display_name),
    Boolean(profile.headline),
    Boolean(profile.bio),
    Boolean(profile.avatar_url),
    counts.publicProjects > 0,
    counts.publicSkills > 0,
    counts.publicTasks > 0,
  ];
  const completed = checklist.filter(Boolean).length;
  const progress = Math.round((completed / checklist.length) * 100);

  return (
    <section className="border-b border-line">
      <div className="shell py-10 sm:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>Candidate workspace</Eyebrow>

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
                      {getInitials(profile.display_name ?? profile.handle)}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-4 pt-12 sm:pt-14 lg:flex-row lg:items-end lg:justify-between lg:gap-5 lg:pt-0 lg:pl-28">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                      {profile.handle ? `@${profile.handle}` : "Profile setup incomplete"}
                    </p>
                    <h1 className="mt-1 font-display text-3xl leading-tight break-words text-ink sm:text-4xl">
                      {profile.display_name
                        ? `Welcome back, ${profile.display_name}`
                        : "Your work record"}
                    </h1>
                    <p className="mt-1 max-w-xl text-sm leading-6 text-muted">
                      {profile.headline ||
                        "Add a headline so recruiters know what kind of work you want to do."}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 lg:shrink-0 lg:pb-1">
                    {profile.is_public && profile.handle ? (
                      <Link
                        href={`/${profile.handle}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                      >
                        View public profile
                      </Link>
                    ) : null}
                    <Link
                      href="/candidate/profile"
                      className="inline-flex min-h-10 items-center justify-center rounded-xs bg-accent px-4 py-2 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
                    >
                      Edit profile
                    </Link>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5 text-sm">
                <span
                  className={
                    profile.is_public
                      ? "border border-verified/40 bg-verified/10 px-2.5 py-1 text-verified"
                      : "border border-warning/40 bg-warning/10 px-2.5 py-1 text-warning"
                  }
                >
                  {profile.is_public ? "Public profile live" : "Profile is a draft"}
                </span>
                <span className="text-muted">
                  {profile.is_public
                    ? "Recruiters can find and view your public work."
                    : "Publish when your profile is ready to be discovered."}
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
              label="Public profile"
              value={profile.is_public ? "Live" : "Draft"}
              hint={
                profile.is_public && profile.handle
                  ? `/${profile.handle}`
                  : "Publish from your profile page."
              }
            />
            <Metric
              label="Public projects"
              value={counts.publicProjects}
              hint={`${counts.projects} total project${counts.projects === 1 ? "" : "s"}`}
            />
            <Metric
              label="Skills"
              value={counts.skills}
              hint={`${counts.publicSkills} visible on your public profile`}
            />
            <Metric
              label="Work log"
              value={counts.tasks}
              hint={`${counts.publicTasks} public update${counts.publicTasks === 1 ? "" : "s"}`}
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            <div className="space-y-6">
              <section className="border border-line bg-surface p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                      Profile strength
                    </p>
                    <h2 className="mt-2 font-display text-2xl text-ink">
                      {completed === checklist.length
                        ? "Your profile is complete"
                        : "Keep building"}
                    </h2>
                  </div>
                  <span className="font-display text-3xl text-ink">{progress}%</span>
                </div>

                <div
                  className="mt-4 h-2 overflow-hidden bg-raised"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Profile completeness"
                >
                  <div className="h-full bg-accent" style={{ width: `${progress}%` }} />
                </div>

                <ul className="mt-5 grid gap-2 text-sm leading-6 sm:grid-cols-2">
                  {[
                    ["Name and handle", Boolean(profile.handle && profile.display_name)],
                    ["Headline", Boolean(profile.headline)],
                    ["About section", Boolean(profile.bio)],
                    ["Profile image", Boolean(profile.avatar_url)],
                    ["A public project", counts.publicProjects > 0],
                    ["A public skill", counts.publicSkills > 0],
                    ["A public work update", counts.publicTasks > 0],
                  ].map(([label, done]) => (
                    <li key={String(label)} className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={
                          done
                            ? "grid size-4 place-items-center bg-verified/15 text-[10px] text-verified"
                            : "grid size-4 place-items-center border border-line-strong text-[10px] text-faint"
                        }
                      >
                        {done ? "✓" : ""}
                      </span>
                      <span className={done ? "text-ink" : "text-muted"}>{label}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href="/candidate/profile"
                  className="mt-6 inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  Finish your profile
                </Link>
              </section>

              <section className="border border-line bg-surface p-6 sm:p-8">
                <h2 className="font-display text-2xl text-ink">Build your evidence</h2>
                <p className="mt-2 text-sm leading-7 text-muted">
                  Strong profiles connect skills to real work. Add a project, attach evidence, then
                  keep the work log current.
                </p>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <ActionCard
                    href="/candidate/projects"
                    icon={<FolderGit2 aria-hidden="true" className="size-4" />}
                    title="Projects"
                    description={`${counts.projects} saved · ${counts.publicProjects} public`}
                  />
                  <ActionCard
                    href="/candidate/evidence"
                    icon={<Sparkles aria-hidden="true" className="size-4" />}
                    title="Skills & achievements"
                    description={`${counts.skills} skills · ${counts.achievements} achievements`}
                  />
                  <ActionCard
                    href="/candidate/tasks"
                    icon={<ListChecks aria-hidden="true" className="size-4" />}
                    title="Work log"
                    description={`${counts.publicTasks} public updates`}
                  />
                  <ActionCard
                    href="/candidate/profile"
                    icon={<UserRound aria-hidden="true" className="size-4" />}
                    title="Profile details"
                    description="Headline, about, availability and links"
                  />
                </div>
              </section>
            </div>

            <aside className="space-y-6 lg:sticky lg:top-24">
              <section className="border border-line bg-surface p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-2xl text-ink">Meetings</h2>
                  <BookOpen aria-hidden="true" className="size-4 text-faint" />
                </div>
                <dl className="mt-4 divide-y divide-line text-sm">
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-muted">Awaiting your response</dt>
                    <dd className="font-medium text-ink">{meetings.awaitingResponse}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-muted">Upcoming confirmed</dt>
                    <dd className="font-medium text-ink">{meetings.acceptedUpcoming}</dd>
                  </div>
                </dl>
                <Link
                  href="/candidate/meetings"
                  className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  Manage meetings
                </Link>
              </section>

              <section className="border border-line bg-raised p-5">
                <p className="text-sm font-medium text-ink">How discovery works</p>
                <p className="mt-2 text-xs leading-5 text-muted">
                  Recruiters see only public projects, public skills, public work updates and the
                  fields you publish. Drafts and private evidence stay out of discovery.
                </p>
              </section>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}
