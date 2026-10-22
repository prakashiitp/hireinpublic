import type { Metadata } from "next";
import Link from "next/link";

import { signOut } from "@/app/auth/actions";
import { Eyebrow } from "@/components/ui/eyebrow";
import { requireRole } from "@/lib/auth/authorization";
import { getCandidateDashboard } from "@/lib/dashboard/queries";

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

export default async function CandidateDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ profile, email }, parameters] = await Promise.all([
    requireRole("candidate", "/candidate"),
    searchParams,
  ]);
  const { counts, meetings } = await getCandidateDashboard();

  const statusMessage = statusMessages[first(parameters.status) ?? ""];

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="max-w-5xl">
          <Eyebrow>Candidate workspace</Eyebrow>
          <div className="mt-6 flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-2xl">
              <h1 className="font-display text-4xl leading-tight text-ink sm:text-5xl">
                {profile.display_name
                  ? `Welcome back, ${profile.display_name}`
                  : "Your work record"}
              </h1>
              <p className="mt-5 text-sm leading-7 text-muted sm:text-base">
                Keep your profile, projects, skills and work activity current. Public evidence is
                what recruiters discover; everything else stays private.
              </p>
            </div>
            <Link
              href="/candidate/profile"
              className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
            >
              Edit profile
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
              label="Public profile"
              value={profile.is_public ? "Live" : "Draft"}
              hint={
                profile.is_public && profile.handle
                  ? `hireinpublic.com/${profile.handle}`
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

          <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="border border-line bg-surface p-6 sm:p-8">
              <h2 className="font-display text-2xl text-ink">Build your evidence</h2>
              <p className="mt-3 text-sm leading-7 text-muted">
                Strong profiles connect skills to real work. Add a project, attach evidence, then
                keep the work log current.
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <Link
                  href="/candidate/projects"
                  className="border border-line-strong bg-raised px-4 py-4 transition-colors hover:border-accent"
                >
                  <p className="text-sm font-medium text-ink">Projects</p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {counts.projects} saved · {counts.publicProjects} public
                  </p>
                </Link>
                <Link
                  href="/candidate/evidence"
                  className="border border-line-strong bg-raised px-4 py-4 transition-colors hover:border-accent"
                >
                  <p className="text-sm font-medium text-ink">Skills &amp; achievements</p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {counts.skills} skills · {counts.achievements} achievements
                  </p>
                </Link>
                <Link
                  href="/candidate/tasks"
                  className="border border-line-strong bg-raised px-4 py-4 transition-colors hover:border-accent"
                >
                  <p className="text-sm font-medium text-ink">Work log</p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {counts.publicTasks} public updates
                  </p>
                </Link>
                <Link
                  href="/candidate/meetings"
                  className="border border-line-strong bg-raised px-4 py-4 transition-colors hover:border-accent"
                >
                  <p className="text-sm font-medium text-ink">Meetings</p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {meetings.awaitingResponse} awaiting your response · {meetings.acceptedUpcoming}{" "}
                    upcoming
                  </p>
                </Link>
              </div>
            </div>

            <div className="border border-line bg-surface p-6 sm:p-8">
              <h2 className="font-display text-2xl text-ink">Account</h2>
              <dl className="mt-5 space-y-3 text-sm">
                <div>
                  <dt className="text-faint">Signed in as</dt>
                  <dd className="mt-0.5 break-words text-ink">{email ?? "GitHub account"}</dd>
                </div>
                <div>
                  <dt className="text-faint">Handle</dt>
                  <dd className="mt-0.5 text-ink">
                    {profile.handle ? `@${profile.handle}` : "Not set"}
                  </dd>
                </div>
                <div>
                  <dt className="text-faint">Account type</dt>
                  <dd className="mt-0.5 text-ink">Candidate (locked)</dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/candidate/settings"
                  className="inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  Settings
                </Link>
                {profile.handle ? (
                  <Link
                    href={`/${profile.handle}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    Public profile
                  </Link>
                ) : null}
              </div>

              <form action={signOut} className="mt-6 border-t border-line pt-6">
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
    </section>
  );
}
