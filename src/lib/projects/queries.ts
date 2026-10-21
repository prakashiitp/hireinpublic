import { cache } from "react";

import { normalizeProjectSearch } from "@/lib/projects/search";
import { createClient } from "@/lib/supabase/server";
import type {
  AvailabilityStatus,
  CareerTrack,
  Database,
  ProjectStatus,
} from "@/lib/supabase/database.types";

type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];
type PublicProfileRow = Database["public"]["Views"]["public_profiles"]["Row"];

export type OwnProject = Pick<
  ProjectRow,
  | "id"
  | "title"
  | "summary"
  | "repository_url"
  | "demo_url"
  | "video_url"
  | "status"
  | "is_public"
  | "created_at"
  | "updated_at"
>;

export type PublicProject = Database["public"]["Views"]["public_projects"]["Row"];

export type DiscoverableProject = PublicProject & {
  display_name: string | null;
  headline: string | null;
  primary_track: CareerTrack | null;
  availability: AvailabilityStatus | null;
};

export const DISCOVERY_PAGE_SIZE = 12;

export type DiscoverableProjectsPage = {
  projects: DiscoverableProject[];
  hasMore: boolean;
};

/**
 * Reads the signed-in user's projects. RLS limits the result; the explicit
 * profile filter keeps the intent clear and lets the query use its index.
 */
export const getOwnProjects = cache(async (): Promise<OwnProject[]> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, title, summary, repository_url, demo_url, video_url, status, is_public, created_at, updated_at",
    )
    .eq("profile_id", user.id)
    .order("created_at", { ascending: false });

  if (error) return [];

  return data;
});

/**
 * Reads one project owned by the signed-in user. RLS and the explicit owner
 * filter prevent an id from being used to read another candidate's draft.
 */
export const getOwnProject = cache(async (id: string): Promise<OwnProject | null> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, title, summary, repository_url, demo_url, video_url, status, is_public, created_at, updated_at",
    )
    .eq("id", id)
    .eq("profile_id", user.id)
    .maybeSingle();

  if (error) return null;

  return data;
});

/**
 * Reads the public projection for one profile. A missing view (for example,
 * before the M3 migration is applied) returns an empty list rather than taking
 * down the public profile.
 */
export const getPublicProjects = cache(async (handle: string): Promise<PublicProject[]> => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("public_projects")
    .select(
      "id, handle, title, summary, repository_url, demo_url, video_url, status, created_at, updated_at",
    )
    .eq("handle", handle)
    .order("created_at", { ascending: false });

  if (error) return [];

  return data;
});

/**
 * Reads one page of the newest published projects across public profiles.
 * Search terms are normalized before use so user input cannot alter the
 * PostgREST filter. Track filters are resolved against public profiles before
 * the project range, and profile data is joined in memory by handle because the
 * public views intentionally expose no database relationship to embed.
 *
 * One extra row is fetched as a sentinel so the page can expose "next" without a
 * separate count query.
 */
export const getDiscoverableProjects = cache(
  async (
    search: string,
    status: ProjectStatus | null,
    track: CareerTrack | null,
    page = 1,
  ): Promise<DiscoverableProjectsPage> => {
    const supabase = await createClient();
    const term = normalizeProjectSearch(search);
    const pageIndex = Number.isSafeInteger(page) && page > 0 ? page - 1 : 0;
    const from = pageIndex * DISCOVERY_PAGE_SIZE;
    const to = from + DISCOVERY_PAGE_SIZE;
    const profilesByHandle = new Map<
      string,
      Pick<PublicProfileRow, "display_name" | "headline" | "primary_track" | "availability">
    >();
    let trackHandles: string[] | null = null;

    // Apply the track filter before the project range so a narrow track cannot
    // be hidden behind newer projects from other tracks.
    if (track) {
      const { data: profiles, error: profileError } = await supabase
        .from("public_profiles")
        .select("handle, display_name, headline, primary_track, availability")
        .eq("primary_track", track);

      if (profileError) return { projects: [], hasMore: false };

      trackHandles = [];

      for (const profile of profiles ?? []) {
        if (!profile.handle) continue;

        trackHandles.push(profile.handle);
        profilesByHandle.set(profile.handle, profile);
      }

      if (trackHandles.length === 0) return { projects: [], hasMore: false };
    }

    const base = supabase
      .from("public_projects")
      .select(
        "id, handle, title, summary, repository_url, demo_url, video_url, status, created_at, updated_at",
      )
      .order("created_at", { ascending: false })
      .range(from, to);

    const byTrack = trackHandles ? base.in("handle", trackHandles) : base;
    const filtered = status ? byTrack.eq("status", status) : byTrack;
    const searched = term ? filtered.or(`title.ilike.%${term}%,summary.ilike.%${term}%`) : filtered;

    const { data: projects, error } = await searched;

    if (error || !projects?.length) return { projects: [], hasMore: false };

    const hasMore = projects.length > DISCOVERY_PAGE_SIZE;
    const pageProjects = hasMore ? projects.slice(0, DISCOVERY_PAGE_SIZE) : projects;

    if (!track) {
      const handles = Array.from(
        new Set(
          pageProjects
            .map((project) => project.handle)
            .filter((handle): handle is string => !!handle),
        ),
      );

      if (handles.length > 0) {
        const { data: profiles } = await supabase
          .from("public_profiles")
          .select("handle, display_name, headline, primary_track, availability")
          .in("handle", handles);

        for (const profile of profiles ?? []) {
          if (profile.handle) {
            profilesByHandle.set(profile.handle, profile);
          }
        }
      }
    }

    return {
      projects: pageProjects.map((project) => {
        const profile = project.handle ? profilesByHandle.get(project.handle) : undefined;

        return {
          ...project,
          display_name: profile?.display_name ?? null,
          headline: profile?.headline ?? null,
          primary_track: profile?.primary_track ?? null,
          availability: profile?.availability ?? null,
        };
      }),
      hasMore,
    };
  },
);
