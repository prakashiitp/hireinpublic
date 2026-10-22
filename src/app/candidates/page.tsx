import type { Metadata } from "next";
import Link from "next/link";

import { CandidateCard } from "@/components/profiles/candidate-card";
import { Eyebrow } from "@/components/ui/eyebrow";
import { getSessionProfile } from "@/lib/auth/authorization";
import {
  availabilityLabels,
  careerTrackLabels,
  experienceLevelLabels,
  targetRoleLabels,
  workModeLabels,
} from "@/lib/profile/format";
import {
  CANDIDATE_DISCOVERY_PAGE_SIZE,
  CANDIDATE_SORTS,
  candidateSortLabels,
  getDiscoverableCandidates,
  getShortlistedHandles,
  type CandidateFilters,
  type CandidateSort,
} from "@/lib/profile/queries";
import { normalizeLocationFilter, parseSkillTerms } from "@/lib/profile/search";
import type {
  AvailabilityStatus,
  CareerTrack,
  ExperienceLevel,
  WorkMode,
} from "@/lib/supabase/database.types";
import {
  AVAILABILITY_STATUSES,
  CAREER_TRACKS,
  EXPERIENCE_LEVELS,
  TARGET_ROLES,
  WORK_MODES,
} from "@/lib/validation/profile";

export const metadata: Metadata = {
  title: "Find candidates — HireInPublic",
  description:
    "Search public work records by stack, hiring role, career track, experience level, work arrangement, availability and location. Inspect the projects and evidence behind every skill before you reach out.",
  alternates: { canonical: "/candidates" },
  openGraph: {
    title: "Find candidates — HireInPublic",
    description:
      "Search public work records by stack, hiring role, career track, experience level, work arrangement, availability and location. Inspect the projects and evidence behind every skill before you reach out.",
    type: "website",
    url: "/candidates",
  },
  robots: { index: true, follow: true },
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseTrack(value: string | undefined): CareerTrack | null {
  return value && (CAREER_TRACKS as readonly string[]).includes(value)
    ? (value as CareerTrack)
    : null;
}

function parseAvailability(value: string | undefined): AvailabilityStatus | null {
  return value && (AVAILABILITY_STATUSES as readonly string[]).includes(value)
    ? (value as AvailabilityStatus)
    : null;
}

function parseExperienceLevel(value: string | undefined): ExperienceLevel | null {
  return value && (EXPERIENCE_LEVELS as readonly string[]).includes(value)
    ? (value as ExperienceLevel)
    : null;
}

function parseWorkMode(value: string | undefined): WorkMode | null {
  return value && (WORK_MODES as readonly string[]).includes(value) ? (value as WorkMode) : null;
}

function parseRole(value: string | undefined): string | null {
  return value && (TARGET_ROLES as readonly string[]).includes(value) ? value : null;
}

function parseSort(value: string | undefined): CandidateSort {
  return value && (CANDIDATE_SORTS as readonly string[]).includes(value)
    ? (value as CandidateSort)
    : "newest";
}

function parsePage(value: string | undefined): number {
  const parsed = Number(value);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function buildCandidatePageHref(
  page: number,
  filters: CandidateFilters,
  basePath = "/candidates",
): string {
  const parameters = new URLSearchParams();

  if (filters.skills) parameters.set("skills", filters.skills);
  if (filters.targetRole) parameters.set("role", filters.targetRole);
  if (filters.track) parameters.set("track", filters.track);
  if (filters.availability) parameters.set("availability", filters.availability);
  if (filters.experienceLevel) parameters.set("level", filters.experienceLevel);
  if (filters.workMode) parameters.set("mode", filters.workMode);
  if (filters.location) parameters.set("location", filters.location);
  if (filters.sort !== "newest") parameters.set("sort", filters.sort);
  if (page > 1) parameters.set("page", String(page));

  const search = parameters.toString();

  return search ? `${basePath}?${search}` : basePath;
}

export default async function CandidatesDiscoveryPage({
  searchParams,
  basePath = "/candidates",
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  basePath?: string;
}) {
  const parameters = await searchParams;
  const filters: CandidateFilters = {
    skills: parseSkillTerms(first(parameters.skills) ?? "").join(", "),
    targetRole: parseRole(first(parameters.role)),
    track: parseTrack(first(parameters.track)),
    availability: parseAvailability(first(parameters.availability)),
    experienceLevel: parseExperienceLevel(first(parameters.level)),
    workMode: parseWorkMode(first(parameters.mode)),
    location: normalizeLocationFilter(first(parameters.location) ?? ""),
    sort: parseSort(first(parameters.sort)),
  };
  const page = parsePage(first(parameters.page));
  const [{ candidates, hasMore }, shortlistedHandles, session] = await Promise.all([
    getDiscoverableCandidates(filters, page),
    getShortlistedHandles(),
    getSessionProfile(),
  ]);
  const recruiterWorkspace = basePath !== "/candidates";
  const cta = recruiterWorkspace
    ? { href: "/recruiter/shortlist", label: "My shortlist" }
    : !session.user
      ? { href: "/sign-in", label: "Create your profile" }
      : !session.profile?.role_selected_at || !session.profile.onboarding_completed_at
        ? { href: "/onboarding", label: "Finish setup" }
        : session.profile.role === "recruiter"
          ? { href: "/recruiter/shortlist", label: "My shortlist" }
          : { href: "/candidate", label: "Your workspace" };
  const hasFilters = Boolean(
    filters.skills ||
    filters.targetRole ||
    filters.track ||
    filters.availability ||
    filters.experienceLevel ||
    filters.workMode ||
    filters.location,
  );
  const previousHref = page > 1 ? buildCandidatePageHref(page - 1, filters, basePath) : null;
  const nextHref = hasMore ? buildCandidatePageHref(page + 1, filters, basePath) : null;
  const firstResult = (page - 1) * CANDIDATE_DISCOVERY_PAGE_SIZE + 1;
  const lastResult = firstResult + candidates.length - 1;

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-3xl">
            <Eyebrow>For recruiters</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Find candidates by what they&apos;ve built.
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              Search by stack, the role you are hiring for, career track, experience, work
              arrangement and availability. Every match is a public work record — open it to inspect
              the projects and the evidence behind each skill.
            </p>
          </div>

          <Link
            href={cta.href}
            className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
          >
            {cta.label}
          </Link>
        </div>

        <form
          action={basePath}
          method="get"
          className="mt-10 border border-line bg-surface p-5 sm:p-6"
        >
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label
                htmlFor="candidate-skills"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Skills / stack
              </label>
              <input
                id="candidate-skills"
                name="skills"
                type="text"
                defaultValue={filters.skills}
                placeholder="e.g. React, TypeScript, PostgreSQL"
                className="mt-2 min-h-11 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent"
              />
              <p className="mt-2 text-[11px] leading-5 text-faint">
                Comma-separated. Candidates must have every skill you list.
              </p>
            </div>

            <div>
              <label
                htmlFor="candidate-role"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Hiring for
              </label>
              <select
                id="candidate-role"
                name="role"
                defaultValue={filters.targetRole ?? ""}
                className="mt-2 min-h-11 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink focus:border-accent"
              >
                <option value="">Any role</option>
                {TARGET_ROLES.map((value) => (
                  <option key={value} value={value}>
                    {targetRoleLabels[value]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="candidate-availability"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Availability
              </label>
              <select
                id="candidate-availability"
                name="availability"
                defaultValue={filters.availability ?? ""}
                className="mt-2 min-h-11 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink focus:border-accent"
              >
                <option value="">Any availability</option>
                {AVAILABILITY_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {availabilityLabels[value]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="candidate-track"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Career track
              </label>
              <select
                id="candidate-track"
                name="track"
                defaultValue={filters.track ?? ""}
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

            <div>
              <label
                htmlFor="candidate-level"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Experience
              </label>
              <select
                id="candidate-level"
                name="level"
                defaultValue={filters.experienceLevel ?? ""}
                className="mt-2 min-h-11 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink focus:border-accent"
              >
                <option value="">Any level</option>
                {EXPERIENCE_LEVELS.map((value) => (
                  <option key={value} value={value}>
                    {experienceLevelLabels[value]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="candidate-mode"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Work arrangement
              </label>
              <select
                id="candidate-mode"
                name="mode"
                defaultValue={filters.workMode ?? ""}
                className="mt-2 min-h-11 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink focus:border-accent"
              >
                <option value="">Remote or onsite</option>
                {WORK_MODES.map((value) => (
                  <option key={value} value={value}>
                    {workModeLabels[value]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="candidate-location"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Location
              </label>
              <input
                id="candidate-location"
                name="location"
                type="text"
                defaultValue={filters.location}
                placeholder="e.g. Bengaluru, Remote"
                className="mt-2 min-h-11 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent"
              />
            </div>

            <div>
              <label
                htmlFor="candidate-sort"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Sort
              </label>
              <select
                id="candidate-sort"
                name="sort"
                defaultValue={filters.sort}
                className="mt-2 min-h-11 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink focus:border-accent"
              >
                {CANDIDATE_SORTS.map((value) => (
                  <option key={value} value={value}>
                    {candidateSortLabels[value]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-end gap-3 lg:col-span-3">
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
              >
                Search
              </button>
              {hasFilters ? (
                <Link
                  href={basePath}
                  className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  Clear all
                </Link>
              ) : null}
            </div>
          </div>
        </form>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-sm text-muted">
            {candidates.length === 0
              ? "No candidates match these filters"
              : candidates.length === 1
                ? `Showing ${firstResult}`
                : `Showing ${firstResult}–${lastResult}`}
          </p>
          <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
            Page {page} · {candidateSortLabels[filters.sort]}
          </p>
        </div>

        {candidates.length === 0 ? (
          <div className="mt-6 border border-line bg-surface p-8 sm:p-10">
            <h2 className="font-display text-2xl text-ink">
              {page > 1 ? "No more candidates here" : "No candidates match these filters"}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted">
              {page > 1
                ? "You may have reached the end of the results."
                : hasFilters
                  ? "Try removing a filter or broadening the skills you listed."
                  : "Published profiles will appear here as candidates share their work."}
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
                href={basePath}
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                Clear filters
              </Link>
            ) : null}
          </div>
        ) : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {candidates.map((candidate) => (
              <li key={candidate.handle}>
                <CandidateCard
                  candidate={candidate}
                  shortlisted={shortlistedHandles.has(candidate.handle)}
                />
              </li>
            ))}
          </ul>
        )}

        {candidates.length > 0 ? (
          <nav
            aria-label="Candidate pages"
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
