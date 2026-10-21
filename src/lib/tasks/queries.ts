import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type TaskRow = Database["public"]["Tables"]["tasks"]["Row"];

export type OwnTask = Pick<
  TaskRow,
  | "id"
  | "title"
  | "description"
  | "status"
  | "career_track"
  | "target_date"
  | "evidence_url"
  | "reflection"
  | "is_public"
  | "completed_at"
  | "created_at"
  | "updated_at"
>;

export type PublicTask = Database["public"]["Views"]["public_tasks"]["Row"];

/**
 * Reads the signed-in user's tasks. RLS limits the result; the explicit profile
 * filter keeps the intent clear and lets the query use its index.
 */
export const getOwnTasks = cache(async (): Promise<OwnTask[]> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from("tasks")
    .select(
      "id, title, description, status, career_track, target_date, evidence_url, reflection, is_public, completed_at, created_at, updated_at",
    )
    .eq("profile_id", user.id)
    .order("created_at", { ascending: false });

  if (error) return [];

  return data;
});

/**
 * Reads the public projection for one profile. A missing view (for example,
 * before the M5 migration is applied) returns an empty list rather than taking
 * down the public profile.
 */
export const getPublicTasks = cache(async (handle: string): Promise<PublicTask[]> => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("public_tasks")
    .select(
      "id, handle, display_name, title, description, status, career_track, target_date, evidence_url, reflection, completed_at, created_at, updated_at",
    )
    .eq("handle", handle)
    .order("created_at", { ascending: false });

  if (error) return [];

  return data;
});
