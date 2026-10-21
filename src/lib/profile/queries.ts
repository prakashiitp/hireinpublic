import { cache } from "react";

import { normalizeLocationFilter, parseSkillTerms } from "@/lib/profile/search";
import { createClient } from "@/lib/supabase/server";
import type { AvailabilityStatus, CareerTrack, Database } from "@/lib/supabase/database.types";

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
  | "is_public"
  | "published_at"
  | "onboarding_completed_at"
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
      "handle, display_name, headline, bio, location, website_url, avatar_url, primary_track, availability, target_roles, interests, is_public, published_at, onboarding_completed_at",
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
      "handle, display_name, headline, bio, location, website_url, primary_track, availability, published_at, avatar_url, target_roles, interests",
    )
    .eq("handle", handle)
    .maybeSingle();

  if (error) return null;

  return data;
});

export const CANDIDATE_DISCOVERY_PAGE_SIZE = 12;

const DISCOVERY_PROFILE_SELECT =
  "handle, display_name, headline, primary_track, availability, avatar_url, published_at, target_roles";

export type DiscoverableCandidate = {
  handle: string;
  display_name: string | null;
  headline: string | null;
  primary_track: CareerTrack | null;
  availability: AvailabilityStatus | null;
  avatar_url: string | null;
  published_at: string | null;
  target_roles: string[];
  topSkills: string[];
  projectCount: number;
  skillCount: number;
  taskCount: number;
};

export type DiscoverableCandidatesPage = {
  candidates: DiscoverableCandidate[];
  hasMore: boolean;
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
  location: string;
};

export const NO_CANDIDATE_FILTERS: CandidateFilters = {
  skills: "",
  targetRole: null,
  track: null,
  availability: null,
  location: "",
};

const TOP_SKILL_COUNT = 2;

async function loadHandleCounts(
  view: "public_projects" | "public_tasks",
  handles: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();

  if (handles.length === 0) return counts;

  const supabase = await createClient();

  if (view === "public_projects") {
    const { data, error } = await supabase
      .from("public_projects")
      .select("handle")
      .in("handle", handles);

    if (!error && data) {
      for (const row of data) {
        if (row.handle) counts.set(row.handle, (counts.get(row.handle) ?? 0) + 1);
      }
    }

    return counts;
  }

  const { data, error } = await supabase
    .from("public_tasks")
    .select("handle")
    .in("handle", handles);

  if (!error && data) {
    for (const row of data) {
      if (row.handle) counts.set(row.handle, (counts.get(row.handle) ?? 0) + 1);
    }
  }

  return counts;
}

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
 * Reads one page of published public profiles for recruiters, newest first, by
 * skill, hiring role, track, availability and location.
 *
 * One extra row is fetched as a sentinel so the caller can expose "next"
 * without a separate count query. Skills and evidence counts are joined in
 * memory because the public views intentionally expose no database
 * relationship.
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

    let query = supabase
      .from("public_profiles")
      .select(DISCOVERY_PROFILE_SELECT)
      .order("published_at", { ascending: false, nullsFirst: false })
      .range(from, to);

    if (filters.track) query = query.eq("primary_track", filters.track);
    if (filters.availability) query = query.eq("availability", filters.availability);
    if (filters.targetRole) query = query.contains("target_roles", [filters.targetRole]);
    if (locationTerm) query = query.ilike("location", `%${locationTerm}%`);
    if (skillHandles) query = query.in("handle", skillHandles);

    const { data, error } = await query;

    if (error || !data?.length) return { candidates: [], hasMore: false };

    const hasMore = data.length > CANDIDATE_DISCOVERY_PAGE_SIZE;
    const pageRows = hasMore ? data.slice(0, CANDIDATE_DISCOVERY_PAGE_SIZE) : data;
    const handles = pageRows
      .map((row) => row.handle)
      .filter((handle): handle is string => !!handle);

    const [projectCounts, taskCounts, skillsByHandle] = await Promise.all([
      loadHandleCounts("public_projects", handles),
      loadHandleCounts("public_tasks", handles),
      loadSkillsByHandle(handles),
    ]);

    return {
      candidates: pageRows
        .filter((row): row is typeof row & { handle: string } => !!row.handle)
        .map((row) => {
          const skills = skillsByHandle.get(row.handle) ?? [];

          return {
            ...row,
            topSkills: skills.slice(0, TOP_SKILL_COUNT),
            projectCount: projectCounts.get(row.handle) ?? 0,
            skillCount: skills.length,
            taskCount: taskCounts.get(row.handle) ?? 0,
          };
        }),
      hasMore,
    };
  },
);
