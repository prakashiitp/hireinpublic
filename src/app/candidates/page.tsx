import type { Metadata } from "next";
import Link from "next/link";

import { CandidateCard } from "@/components/profiles/candidate-card";
import { Eyebrow } from "@/components/ui/eyebrow";
import { availabilityLabels, careerTrackLabels } from "@/lib/profile/format";
import { CANDIDATE_DISCOVERY_PAGE_SIZE, getDiscoverableCandidates } from "@/lib/profile/queries";
import { CANDIDATE_SEARCH_MAX_LENGTH, normalizeCandidateSearch } from "@/lib/profile/search";
import type { AvailabilityStatus, CareerTrack } from "@/lib/supabase/database.types";
import { AVAILABILITY_STATUSES, CAREER_TRACKS } from "@/lib/validation/profile";

export const metadata: Metadata = {
  title: "Browse candidates — HireInPublic",
  description:
    "Explore public work records from students and early-career candidates. Find people by skill, career track and availability, then inspect the evidence behind every claim.",
  alternates: { canonical: "/candidates" },
  openGraph: {
    title: "Browse candidates — HireInPublic",
    description:
      "Explore public work records from students and early-career candidates. Find people by skill, career track and availability, then inspect the evidence behind every claim.",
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

function parsePage(value: string | undefined): number {
  const parsed = Number(value);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function buildCandidatePageHref(
  page: number,
  query: string,
  track: CareerTrack | null,
  availability: AvailabilityStatus | null,
): string {
  const parameters = new URLSearchParams();

  if (query) parameters.set("q", query);
  if (track) parameters.set("track", track);
  if (availability) parameters.set("availability", availability);
  if (page > 1) parameters.set("page", String(page));

  const search = parameters.toString();

  return search ? `/candidates?${search}` : "/candidates";
}

export default async function CandidatesDiscoveryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parameters = await searchParams;
  const query = normalizeCandidateSearch(first(parameters.q) ?? "");
  const track = parseTrack(first(parameters.track));
  const availability = parseAvailability(first(parameters.availability));
  const page = parsePage(first(parameters.page));
  const { candidates, hasMore } = await getDiscoverableCandidates(query, track, availability, page);
  const hasFilters = Boolean(query || track || availability);
  const previousHref =
    page > 1 ? buildCandidatePageHref(page - 1, query, track, availability) : null;
  const nextHref = hasMore ? buildCandidatePageHref(page + 1, query, track, availability) : null;
  const firstResult = (page - 1) * CANDIDATE_DISCOVERY_PAGE_SIZE + 1;
  const lastResult = firstResult + candidates.length - 1;

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-3xl">
            <Eyebrow>Discover candidates</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Browse candidates
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              Every profile here is a public work record — projects, tasks, skills and achievements
              in one place. Open a candidate to inspect the evidence behind their claims.
            </p>
          </div>

          <Link
            href="/sign-in"
            className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
          >
            Create your profile
          </Link>
        </div>

        <form
          action="/candidates"
          method="get"
          className="mt-10 border border-line bg-surface p-5 sm:p-6"
        >
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_12rem_13rem_auto] lg:items-end">
            <div>
              <label
                htmlFor="candidate-search"
                className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
              >
                Search
              </label>
              <input
                id="candidate-search"
                name="q"
                type="search"
                defaultValue={query}
                maxLength={CANDIDATE_SEARCH_MAX_LENGTH}
                placeholder="Name, handle or headline"
                className="mt-2 min-h-11 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent"
              />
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
                defaultValue={availability ?? ""}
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

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
              >
                Search
              </button>
              {hasFilters ? (
                <Link
                  href="/candidates"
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
            {candidates.length === 0
              ? "No candidates on this page"
              : candidates.length === 1
                ? `Showing ${firstResult}`
                : `Showing ${firstResult}–${lastResult}`}
          </p>
          <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
            Page {page} · Newest first
          </p>
        </div>

        {candidates.length === 0 ? (
          <div className="mt-6 border border-line bg-surface p-8 sm:p-10">
            <h2 className="font-display text-2xl text-ink">
              {page > 1 ? "No more candidates here" : "No public profiles found"}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted">
              {page > 1
                ? "You may have reached the end of the results."
                : hasFilters
                  ? "Try a broader search or remove a filter."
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
                href="/candidates"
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
                <CandidateCard candidate={candidate} />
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
