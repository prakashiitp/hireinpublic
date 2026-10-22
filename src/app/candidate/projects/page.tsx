import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ProjectForm } from "@/app/candidate/projects/project-form";
import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { Eyebrow } from "@/components/ui/eyebrow";
import { formatWebsiteLabel } from "@/lib/profile/format";
import { getOwnProfile } from "@/lib/profile/queries";
import { getOwnProjects } from "@/lib/projects/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Projects — HireInPublic",
  robots: { index: false, follow: false },
};

const statusMessages: Record<string, string> = {
  created: "Project created.",
  updated: "Project updated.",
  deleted: "Project deleted.",
};

const errorMessages: Record<string, string> = {
  invalid: "That project could not be identified. Go back to your projects and try again.",
  delete: "The project could not be deleted. Please try again.",
  "not-found": "That project could not be found, or you do not have permission to change it.",
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const [profile, projects, parameters] = await Promise.all([
    getOwnProfile(),
    getOwnProjects(),
    searchParams,
  ]);

  const status = first(parameters.status);
  const error = first(parameters.error);
  const statusMessage = status ? statusMessages[status] : undefined;
  const errorMessage = error ? errorMessages[error] : undefined;

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <Eyebrow>Work record</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Projects
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              Add the work you want recruiters to inspect. A project can stay private while you
              draft it, then appear on your public profile when you are ready.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {profile?.is_public && profile.handle ? (
              <Link
                href={`/${profile.handle}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                View public profile
              </Link>
            ) : null}

            <Link
              href="/candidate"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to account
            </Link>
          </div>
        </div>

        {statusMessage ? (
          <p
            role="status"
            className="mt-8 max-w-3xl border border-verified/40 bg-verified/10 px-4 py-3 text-sm text-ink"
          >
            {statusMessage}
          </p>
        ) : null}

        {errorMessage ? (
          <p
            role="alert"
            className="mt-8 max-w-3xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-ink"
          >
            {errorMessage}
          </p>
        ) : null}

        {!profile?.is_public ? (
          <p className="mt-8 max-w-3xl border border-line-strong bg-raised px-4 py-3 text-sm text-muted">
            Your profile is still a draft. Projects marked public will stay hidden until you publish
            the profile.
          </p>
        ) : null}

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
          <section
            aria-labelledby="new-project-heading"
            className="border border-line bg-surface p-6"
          >
            <h2 id="new-project-heading" className="text-xl font-medium text-ink">
              New project
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Start with the work you can explain best. You can edit it later.
            </p>

            <div className="mt-6">
              {profile ? (
                <ProjectForm />
              ) : (
                <p className="text-sm leading-6 text-muted">
                  Your profile row is not available yet. Sign out and back in, or open{" "}
                  <Link
                    href="/candidate/profile"
                    className="text-ink underline underline-offset-4 hover:text-accent"
                  >
                    your profile editor
                  </Link>{" "}
                  before adding projects.
                </p>
              )}
            </div>
          </section>

          <section aria-labelledby="project-list-heading">
            <div className="flex items-center justify-between gap-4">
              <h2 id="project-list-heading" className="text-xl font-medium text-ink">
                Your projects
              </h2>
              <span className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                {projects.length} {projects.length === 1 ? "project" : "projects"}
              </span>
            </div>

            {projects.length === 0 ? (
              <p className="mt-6 border border-line bg-surface p-5 text-sm leading-6 text-muted">
                No projects yet. Add one to start building your work record.
              </p>
            ) : (
              <div className="mt-6 space-y-4">
                {projects.map((project) => (
                  <article key={project.id} className="border border-line bg-surface p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <h3 className="font-display text-xl leading-snug text-ink">
                        {project.title}
                      </h3>
                      <ProjectStatusBadge status={project.status} />
                    </div>

                    <p className="mt-3 text-sm leading-6 whitespace-pre-line text-muted">
                      {project.summary}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                      <span className={project.is_public ? "text-verified" : "text-faint"}>
                        {project.is_public ? "Public" : "Private"}
                      </span>

                      {project.repository_url ? (
                        <a
                          href={project.repository_url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="max-w-full break-all text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
                        >
                          {formatWebsiteLabel(project.repository_url)}
                        </a>
                      ) : null}

                      {project.demo_url ? (
                        <a
                          href={project.demo_url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="max-w-full break-all text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
                        >
                          {formatWebsiteLabel(project.demo_url)}
                        </a>
                      ) : null}

                      {project.video_url ? (
                        <a
                          href={project.video_url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="max-w-full break-all text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
                        >
                          Video: {formatWebsiteLabel(project.video_url)}
                        </a>
                      ) : null}

                      <Link
                        href={`/candidate/projects/${project.id}`}
                        className="ml-auto inline-flex min-h-9 items-center justify-center rounded-xs border border-line-strong px-3 py-1.5 font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                      >
                        Edit
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}
