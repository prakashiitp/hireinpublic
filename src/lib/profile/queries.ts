import { cache } from "react";

import { normalizeLocationFilter, parseSkillTerms } from "@/lib/profile/search";
import { createClient } from "@/lib/supabase/server";
import type {
  AvailabilityStatus,
  CareerTrack,
  Database,
  ExperienceLevel,
  WorkMode,
} from "@/lib/supabase/database.types";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export type OwnProfile = Pick<
  ProfileRow,
  | "handle"
  | "display_name"
  | "headline"
  | "bio"
  | "location"
  | "website_url"
  | "avatar_url"
  | "primary_track"
  | "availability"
  | "target_roles"
  | "interests"
  | "experience_level"
  | "work_modes"
  | "is_public"
  | "published_at"
  | "onboarding_completed_at"
  | "role"
  | "role_selected_at"
  | "company"
>;

export type PublicProfile = Database["public"]["Views"]["public_profiles"]["Row"];

/**
 * Reads only the signed-in user's own profile. RLS limits the result; the
 * explicit id filter keeps the intent clear.
 */
export const getOwnProfile = cache(async (): Promise<OwnProfile | null> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select(
      "handle, display_name, headline, bio, location, website_url, avatar_url, primary_track, availability, target_roles, interests, experience_level, work_modes, is_public, published_at, onboarding_completed_at, role, role_selected_at, company",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (error) return null;

  return data;
});

/**
 * Reads the public projection. The view is the only public read surface and
 * exposes an explicit allowlist of profile fields.
 */
export const getPublicProfile = cache(async (handle: string): Promise<PublicProfile | null> => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("public_profiles")
    .select(
      "handle, display_name, headline, bio, location, website_url, primary_track, availability, published_at, avatar_url, target_roles, interests, experience_level, work_modes, project_count, skill_count, task_count, evidence_score",
    )
    .eq("handle", handle)
    .maybeSingle();

  if (error) return null;

  return data;
});

export const CANDIDATE_DISCOVERY_PAGE_SIZE = 12;

const DISCOVERY_PROFILE_SELECT =
  "handle, display_name, headline, primary_track, availability, avatar_url, published_at, target_roles, experience_level, work_modes, project_count, skill_count, task_count, evidence_score";

export type DiscoverableCandidate = {
  handle: string;
  display_name: string | null;
  headline: string | null;
  primary_track: CareerTrack | null;
  availability: AvailabilityStatus | null;
  avatar_url: string | null;
  published_at: string | null;
  target_roles: string[];
  experience_level: ExperienceLevel | null;
  work_modes: WorkMode[];
  project_count: number;
  skill_count: number;
  task_count: number;
  evidence_score: number;
  topSkills: string[];
};

export type DiscoverableCandidatesPage = {
  candidates: DiscoverableCandidate[];
  hasMore: boolean;
};

/**
 * How a recruiter orders the results. `evidence` is the product's "most
 * evidence" sort: the sum of a candidate's public projects, skills and tasks,
 * computed by the public_profiles view. Ordering is derived only from public
 * evidence — never from the shortlist, notes, payment or sponsorship.
 */
export const CANDIDATE_SORTS = ["newest", "evidence"] as const;

export type CandidateSort = (typeof CANDIDATE_SORTS)[number];

export const candidateSortLabels: Record<CandidateSort, string> = {
  newest: "Newest first",
  evidence: "Most evidence",
};

/**
 * Recruiter-facing discovery filters. Everything is optional; empty values are
 * simply not applied. `skills` and `location` arrive as raw input and are
 * normalized inside the query before they reach PostgREST.
 */
export type CandidateFilters = {
  skills: string;
  targetRole: string | null;
  track: CareerTrack | null;
  availability: AvailabilityStatus | null;
  experienceLevel: ExperienceLevel | null;
  workMode: WorkMode | null;
  location: string;
  sort: CandidateSort;
};

export const NO_CANDIDATE_FILTERS: CandidateFilters = {
  skills: "",
  targetRole: null,
  track: null,
  availability: null,
  experienceLevel: null,
  workMode: null,
  location: "",
  sort: "newest",
};

const TOP_SKILL_COUNT = 2;

/**
 * Reads the newest public skills per handle, ordered so the most recent appear
 * first. The names are used both to show a candidate's stack and to count their
 * skills. A missing view yields an empty map rather than an error.
 */
async function loadSkillsByHandle(handles: string[]): Promise<Map<string, string[]>> {
  const byHandle = new Map<string, string[]>();

  if (handles.length === 0) return byHandle;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("public_skills")
    .select("handle, name, created_at")
    .in("handle", handles)
    .order("created_at", { ascending: false });

  if (error || !data) return byHandle;

  for (const row of data) {
    if (!row.handle) continue;

    const skills = byHandle.get(row.handle) ?? [];

    skills.push(row.name);
    byHandle.set(row.handle, skills);
  }

  return byHandle;
}

/**
 * Resolves handles that have every one of the requested skills. Rows are
 * fetched with an OR filter, then grouped in memory so the result uses AND
 * semantics: a candidate must match all terms, not just one. Returns `null`
 * when no skill filter is active.
 */
async function findHandlesBySkills(terms: string[]): Promise<string[] | null> {
  if (terms.length === 0) return null;

  const supabase = await createClient();
  const orFilter = terms.map((term) => `name.ilike.%${term}%`).join(",");
  const { data, error } = await supabase.from("public_skills").select("handle, name").or(orFilter);

  if (error || !data) return [];

  const matches = new Map<string, Set<number>>();

  for (const row of data) {
    if (!row.handle) continue;

    const name = row.name.toLowerCase();
    const matched = matches.get(row.handle) ?? new Set<number>();

    terms.forEach((term, index) => {
      if (name.includes(term.toLowerCase())) matched.add(index);
    });

    matches.set(row.handle, matched);
  }

  const handles: string[] = [];

  for (const [handle, matched] of matches) {
    if (matched.size === terms.length) handles.push(handle);
  }

  return handles;
}

/**
 * Reads one page of published public profiles for recruiters, filtered by
 * skill, hiring role, track, availability, experience level, work mode and
 * location, and ordered by recency or by the depth of public evidence.
 *
 * The public_profiles view already carries the evidence counts, so ordering and
 * pagination happen in SQL instead of in memory. One extra row is fetched as a
 * sentinel so the caller can expose "next" without a count query. Only the
 * newest skill names are joined in memory, because the view deliberately
 * exposes no database relationship.
 */
export const getDiscoverableCandidates = cache(
  async (filters: CandidateFilters, page = 1): Promise<DiscoverableCandidatesPage> => {
    const supabase = await createClient();
    const skillTerms = parseSkillTerms(filters.skills);
    const locationTerm = normalizeLocationFilter(filters.location);
    const skillHandles = await findHandlesBySkills(skillTerms);

    if (skillHandles !== null && skillHandles.length === 0) {
      return { candidates: [], hasMore: false };
    }

    const pageIndex = Number.isSafeInteger(page) && page > 0 ? page - 1 : 0;
    const from = pageIndex * CANDIDATE_DISCOVERY_PAGE_SIZE;
    const to = from + CANDIDATE_DISCOVERY_PAGE_SIZE;

    let query = supabase.from("public_profiles").select(DISCOVERY_PROFILE_SELECT);

    if (filters.track) query = query.eq("primary_track", filters.track);
    if (filters.availability) query = query.eq("availability", filters.availability);
    if (filters.targetRole) query = query.contains("target_roles", [filters.targetRole]);
    if (filters.experienceLevel) query = query.eq("experience_level", filters.experienceLevel);
    if (filters.workMode) query = query.overlaps("work_modes", [filters.workMode]);
    if (locationTerm) query = query.ilike("location", `%${locationTerm}%`);
    if (skillHandles) query = query.in("handle", skillHandles);

    query =
      filters.sort === "evidence"
        ? query
            .order("evidence_score", { ascending: false })
            .order("published_at", { ascending: false, nullsFirst: false })
        : query.order("published_at", { ascending: false, nullsFirst: false });

    const { data, error } = await query.range(from, to);

    if (error || !data?.length) return { candidates: [], hasMore: false };

    const hasMore = data.length > CANDIDATE_DISCOVERY_PAGE_SIZE;
    const pageRows = hasMore ? data.slice(0, CANDIDATE_DISCOVERY_PAGE_SIZE) : data;
    const handles = pageRows
      .map((row) => row.handle)
      .filter((handle): handle is string => !!handle);
    const skillsByHandle = await loadSkillsByHandle(handles);

    return {
      candidates: pageRows
        .filter((row): row is typeof row & { handle: string } => !!row.handle)
        .map((row) => ({
          handle: row.handle,
          display_name: row.display_name,
          headline: row.headline,
          primary_track: row.primary_track,
          availability: row.availability,
          avatar_url: row.avatar_url,
          published_at: row.published_at,
          target_roles: row.target_roles,
          experience_level: row.experience_level,
          work_modes: row.work_modes,
          project_count: row.project_count,
          skill_count: row.skill_count,
          task_count: row.task_count,
          evidence_score: row.evidence_score,
          topSkills: (skillsByHandle.get(row.handle) ?? []).slice(0, TOP_SKILL_COUNT),
        })),
      hasMore,
    };
  },
);

/**
 * One private shortlist entry, as the owning recruiter's workspace sees it.
 */
export type ShortlistEntry = {
  id: string;
  candidateHandle: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

const SHORTLIST_SELECT = "id, candidate_handle, note, created_at, updated_at";

function toShortlistEntry(row: {
  id: string;
  candidate_handle: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}): ShortlistEntry {
  return {
    id: row.id,
    candidateHandle: row.candidate_handle,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Reads the signed-in recruiter's own shortlist, newest first. RLS restricts the
 * result to rows this user owns; the explicit recruiter filter keeps the intent
 * obvious. Returns an empty list when nobody is signed in.
 */
export const getShortlist = cache(async (): Promise<ShortlistEntry[]> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from("recruiter_shortlist")
    .select(SHORTLIST_SELECT)
    .eq("recruiter_id", user.id)
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return data.map(toShortlistEntry);
});

/**
 * The handles the signed-in recruiter has shortlisted, so discovery can mark the
 * tiles it already contains. An empty set for signed-out visitors, and an empty
 * set rather than an error when the shortlist table is not reachable yet.
 */
export const getShortlistedHandles = cache(async (): Promise<Set<string>> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return new Set();

  const { data, error } = await supabase
    .from("recruiter_shortlist")
    .select("candidate_handle")
    .eq("recruiter_id", user.id);

  if (error || !data) return new Set();

  return new Set(data.map((row) => row.candidate_handle));
});

/**
 * Reads the signed-in recruiter's entry for one candidate, so a profile page can
 * show whether it is already saved and what the private note says. Never exposed
 * to the candidate themself.
 */
export const getShortlistEntry = cache(async (handle: string): Promise<ShortlistEntry | null> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase
    .from("recruiter_shortlist")
    .select(SHORTLIST_SELECT)
    .eq("recruiter_id", user.id)
    .eq("candidate_handle", handle)
    .maybeSingle();

  if (error || !data) return null;

  return toShortlistEntry(data);
});

/**
 * Public summary of a candidate, used by the recruiter workspace. A handle with
 * no entry means the record is no longer public (deleted or unpublished).
 */
export type CandidateSummary = {
  handle: string;
  display_name: string | null;
  headline: string | null;
  availability: AvailabilityStatus | null;
  primary_track: CareerTrack | null;
  avatar_url: string | null;
  experience_level: ExperienceLevel | null;
  work_modes: WorkMode[];
  evidence_score: number;
};

const SUMMARY_SELECT =
  "handle, display_name, headline, availability, primary_track, avatar_url, experience_level, work_modes, evidence_score";

export async function getCandidateSummaries(
  handles: string[],
): Promise<Map<string, CandidateSummary>> {
  const summaries = new Map<string, CandidateSummary>();

  if (handles.length === 0) return summaries;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("public_profiles")
    .select(SUMMARY_SELECT)
    .in("handle", handles);

  if (error || !data) return summaries;

  for (const row of data) {
    if (!row.handle) continue;

    summaries.set(row.handle, { ...row, handle: row.handle });
  }

  return summaries;
}
