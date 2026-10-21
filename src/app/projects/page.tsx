import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";

import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { Eyebrow } from "@/components/ui/eyebrow";
import { careerTrackLabels, formatTrack, formatWebsiteLabel } from "@/lib/profile/format";
import { projectStatusLabels } from "@/lib/projects/format";
import { DISCOVERY_PAGE_SIZE, getDiscoverableProjects } from "@/lib/projects/queries";
import { PROJECT_SEARCH_MAX_LENGTH, normalizeProjectSearch } from "@/lib/projects/search";
import type { CareerTrack, ProjectStatus } from "@/lib/supabase/database.types";
import { CAREER_TRACKS } from "@/lib/validation/profile";
import { PROJECT_STATUSES } from "@/lib/validation/project";

export const metadata: Metadata = {
  title: "Browse projects — HireInPublic",
  description:
    "Explore public projects from students and early-career candidates. Search by project title or summary, then inspect the work and the person behind it.",
  alternates: { canonical: "/projects" },
  openGraph: {
    title: "Browse projects — HireInPublic",
    description:
      "Explore public projects from students and early-career candidates. Search by project title or summary, then inspect the work and the person behind it.",
    type: "website",
    url: "/projects",
  },
  robots: { index: true, follow: true },
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseStatus(value: string | undefined): ProjectStatus | null {
  return value && (PROJECT_STATUSES as readonly string[]).includes(value)
    ? (value as ProjectStatus)
    : null;
}

function parseTrack(value: string | undefined): CareerTrack | null {
  return value && (CAREER_TRACKS as readonly string[]).includes(value)
    ? (value as CareerTrack)
    : null;
}

function parsePage(value: string | undefined): number {
  const parsed = Number(value);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function buildProjectPageHref(
  page: number,
  query: string,
  status: ProjectStatus | null,
  track: CareerTrack | null,
): string {
  const parameters = new URLSearchParams();

  if (query) parameters.set("q", query);
  if (status) parameters.set("status", status);
  if (track) parameters.set("track", track);
  if (page > 1) parameters.set("page", String(page));

  const search = parameters.toString();

  return search ? `/projects?${search}` : "/projects";
}

export default async function ProjectsDiscoveryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parameters = await searchParams;
  const query = normalizeProjectSearch(first(parameters.q) ?? "");
  const status = parseStatus(first(parameters.status));
  const track = parseTrack(first(parameters.track));
  const page = parsePage(first(parameters.page));
  const { projects, hasMore } = await getDiscoverableProjects(query, status, track, page);
  const hasFilters = Boolean(query || status || track);
  const previousHref = page > 1 ? buildProjectPageHref(page - 1, query, status, track) : null;
  const nextHref = hasMore ? buildProjectPageHref(page + 1, query, status, track) : null;
  const firstResult = (page - 1) * DISCOVERY_PAGE_SIZE + 1;
  const lastResult = firstResult + projects.length - 1;

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-3xl">
            <Eyebrow>Discover public work</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Browse projects
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              See what students and early-career candidates are building. Search the work itself,
              then open a profile to inspect the full record.
            </p>
          </div>

          <Link
            href="/sign-in"
            className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
          >
            Start your profile
          </Link>
        </div>

        <form
          action="/projects"
          method="get"
          className="mt-10 border border-line bg-surface p-5 sm:p-6"
        >
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_11rem_13rem_auto] lg:items-end">
            <div>
              <label
                htmlFor="project-search"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Search
              </label>
              <input
                id="project-search"
                name="q"
                type="search"
                defaultValue={query}
                maxLength={PROJECT_SEARCH_MAX_LENGTH}
                placeholder="Project title or summary"
                className="mt-2 min-h-11 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent"
              />
            </div>

            <div>
              <label
                htmlFor="project-status"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Status
              </label>
              <select
                id="project-status"
                name="status"
                defaultValue={status ?? ""}
                className="mt-2 min-h-11 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink focus:border-accent"
              >
                <option value="">All statuses</option>
                {PROJECT_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {projectStatusLabels[value]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="project-track"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Career track
              </label>
              <select
                id="project-track"
                name="track"
                defaultValue={track ?? ""}
                className="mt-2 min-h-11 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink focus:border-accent"
              >
                <option value="">All tracks</option>
                {CAREER_TRACKS.map((value) => (
                  <option key={value} value={value}>
                    {careerTrackLabels[value]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
              >
                Search
              </button>
              {hasFilters ? (
                <Link
                  href="/projects"
                  className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  Clear
                </Link>
              ) : null}
            </div>
          </div>
        </form>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-sm text-muted">
            {projects.length === 0
              ? "No projects on this page"
              : projects.length === 1
                ? `Showing ${firstResult}`
                : `Showing ${firstResult}–${lastResult}`}
          </p>
          <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
            Page {page} · Newest first
          </p>
        </div>

        {projects.length === 0 ? (
          <div className="mt-6 border border-line bg-surface p-8 sm:p-10">
            <h2 className="font-display text-2xl text-ink">
              {page > 1 ? "No more projects here" : "No public projects found"}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted">
              {page > 1
                ? "You may have reached the end of the results."
                : hasFilters
                  ? "Try a broader search or remove a filter."
                  : "Published projects will appear here as candidates share their work."}
            </p>
            {previousHref ? (
              <Link
                href={previousHref}
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                Previous page
              </Link>
            ) : hasFilters ? (
              <Link
                href="/projects"
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                Clear filters
              </Link>
            ) : null}
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {projects.map((project) => {
              const profileName =
                project.display_name ?? (project.handle ? `@${project.handle}` : "Candidate");
              const trackLabel = formatTrack(project.primary_track);

              return (
                <article
                  key={project.id}
                  className="flex flex-col border border-line bg-surface p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                        {profileName}
                      </p>
                      <h2 className="mt-2 font-display text-2xl leading-snug text-ink">
                        {project.title}
                      </h2>
                    </div>
                    <ProjectStatusBadge status={project.status} />
                  </div>

                  {project.headline ? (
                    <p className="mt-3 text-sm leading-6 text-muted">{project.headline}</p>
                  ) : null}

                  <p className="mt-4 line-clamp-4 text-sm leading-7 whitespace-pre-line text-muted">
                    {project.summary}
                  </p>

                  <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-5 text-xs">
                    {project.handle ? (
                      <Link
                        href={`/${project.handle}`}
                        className="font-medium text-ink underline-offset-4 transition-colors hover:text-accent hover:underline"
                      >
                        View profile
                      </Link>
                    ) : null}

                    {trackLabel ? <span className="text-faint">{trackLabel}</span> : null}

                    {project.repository_url ? (
                      <a
                        href={project.repository_url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex max-w-full items-center gap-1.5 break-all text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
                      >
                        <ExternalLink aria-hidden="true" className="size-3 shrink-0" />
                        Repo: {formatWebsiteLabel(project.repository_url)}
                      </a>
                    ) : null}

                    {project.demo_url ? (
                      <a
                        href={project.demo_url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex max-w-full items-center gap-1.5 break-all text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
                      >
                        <ExternalLink aria-hidden="true" className="size-3 shrink-0" />
                        Demo: {formatWebsiteLabel(project.demo_url)}
                      </a>
                    ) : null}

                    {project.video_url ? (
                      <a
                        href={project.video_url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex max-w-full items-center gap-1.5 break-all text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
                      >
                        <ExternalLink aria-hidden="true" className="size-3 shrink-0" />
                        Video: {formatWebsiteLabel(project.video_url)}
                      </a>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {projects.length > 0 ? (
          <nav
            aria-label="Project pages"
            className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6"
          >
            {previousHref ? (
              <Link
                href={previousHref}
                className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                Previous
              </Link>
            ) : (
              <span className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line px-4 py-2 text-sm font-medium text-faint">
                Previous
              </span>
            )}

            <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
              Page {page}
            </p>

            {nextHref ? (
              <Link
                href={nextHref}
                className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                Next
              </Link>
            ) : (
              <span className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line px-4 py-2 text-sm font-medium text-faint">
                Next
              </span>
            )}
          </nav>
        ) : null}
      </div>
    </section>
  );
}
