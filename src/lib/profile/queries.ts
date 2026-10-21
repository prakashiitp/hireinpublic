import { cache } from "react";

import { normalizeCandidateSearch } from "@/lib/profile/search";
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
  projectCount: number;
  skillCount: number;
  taskCount: number;
};

export type DiscoverableCandidatesPage = {
  candidates: DiscoverableCandidate[];
  hasMore: boolean;
};

type CountableView = "public_projects" | "public_skills" | "public_tasks";

/**
 * Counts rows per handle for one public view. Kept as explicit branches so the
 * typed client resolves each view's row shape. A missing view (for example,
 * before a migration is applied) yields empty counts rather than an error, so
 * discovery degrades gracefully.
 */
async function loadHandleCounts(
  view: CountableView,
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

  if (view === "public_skills") {
    const { data, error } = await supabase
      .from("public_skills")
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
 * Reads one page of published public profiles, newest first. Search terms are
 * normalized before use so user input cannot alter the PostgREST filter.
 *
 * One extra row is fetched as a sentinel so the caller can expose "next"
 * without a separate count query, and evidence counts are joined in memory
 * because the public views intentionally expose no database relationship.
 */
export const getDiscoverableCandidates = cache(
  async (
    search: string,
    track: CareerTrack | null,
    availability: AvailabilityStatus | null,
    page = 1,
  ): Promise<DiscoverableCandidatesPage> => {
    const supabase = await createClient();
    const term = normalizeCandidateSearch(search);
    const pageIndex = Number.isSafeInteger(page) && page > 0 ? page - 1 : 0;
    const from = pageIndex * CANDIDATE_DISCOVERY_PAGE_SIZE;
    const to = from + CANDIDATE_DISCOVERY_PAGE_SIZE;

    let query = supabase
      .from("public_profiles")
      .select(DISCOVERY_PROFILE_SELECT)
      .order("published_at", { ascending: false, nullsFirst: false })
      .range(from, to);

    if (track) query = query.eq("primary_track", track);
    if (availability) query = query.eq("availability", availability);
    if (term) {
      query = query.or(
        `display_name.ilike.%${term}%,handle.ilike.%${term}%,headline.ilike.%${term}%`,
      );
    }

    const { data, error } = await query;

    if (error || !data?.length) return { candidates: [], hasMore: false };

    const hasMore = data.length > CANDIDATE_DISCOVERY_PAGE_SIZE;
    const pageRows = hasMore ? data.slice(0, CANDIDATE_DISCOVERY_PAGE_SIZE) : data;
    const handles = pageRows
      .map((row) => row.handle)
      .filter((handle): handle is string => !!handle);

    const [projectCounts, skillCounts, taskCounts] = await Promise.all([
      loadHandleCounts("public_projects", handles),
      loadHandleCounts("public_skills", handles),
      loadHandleCounts("public_tasks", handles),
    ]);

    return {
      candidates: pageRows
        .filter((row): row is typeof row & { handle: string } => !!row.handle)
        .map((row) => ({
          ...row,
          projectCount: projectCounts.get(row.handle) ?? 0,
          skillCount: skillCounts.get(row.handle) ?? 0,
          taskCount: taskCounts.get(row.handle) ?? 0,
        })),
      hasMore,
    };
  },
);
