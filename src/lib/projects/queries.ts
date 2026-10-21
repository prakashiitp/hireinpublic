import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];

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
