import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type SkillRow = Database["public"]["Tables"]["skills"]["Row"];
type AchievementRow = Database["public"]["Tables"]["achievements"]["Row"];
type SkillEvidenceRow = Database["public"]["Tables"]["skill_evidence"]["Row"];

export type OwnSkill = Pick<
  SkillRow,
  "id" | "name" | "source" | "is_public" | "created_at" | "updated_at"
>;

export type OwnAchievement = Pick<
  AchievementRow,
  | "id"
  | "title"
  | "issuer"
  | "issued_on"
  | "description"
  | "url"
  | "source"
  | "is_public"
  | "created_at"
  | "updated_at"
>;

export type OwnSkillEvidence = Pick<
  SkillEvidenceRow,
  "id" | "skill_id" | "project_id" | "achievement_id"
>;

export type PublicSkill = Database["public"]["Views"]["public_skills"]["Row"];
export type PublicAchievement = Database["public"]["Views"]["public_achievements"]["Row"];
export type PublicSkillEvidence = Database["public"]["Views"]["public_skill_evidence"]["Row"];

export const getOwnSkills = cache(async (): Promise<OwnSkill[]> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from("skills")
    .select("id, name, source, is_public, created_at, updated_at")
    .eq("profile_id", user.id)
    .order("name", { ascending: true });

  if (error) return [];

  return data;
});

export const getOwnAchievements = cache(async (): Promise<OwnAchievement[]> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from("achievements")
    .select(
      "id, title, issuer, issued_on, description, url, source, is_public, created_at, updated_at",
    )
    .eq("profile_id", user.id)
    .order("created_at", { ascending: false });

  if (error) return [];

  return data;
});

/**
 * Reads the signed-in user's evidence links. RLS limits rows to skills the
 * user owns; the explicit ownership filter lives on the skill itself.
 */
export const getOwnSkillEvidence = cache(async (): Promise<OwnSkillEvidence[]> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from("skill_evidence")
    .select("id, skill_id, project_id, achievement_id")
    .order("created_at", { ascending: true });

  if (error) return [];

  return data;
});

export const getPublicSkills = cache(async (handle: string): Promise<PublicSkill[]> => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("public_skills")
    .select("id, handle, name, source, created_at, updated_at")
    .eq("handle", handle)
    .order("name", { ascending: true });

  if (error) return [];

  return data;
});

export const getPublicAchievements = cache(async (handle: string): Promise<PublicAchievement[]> => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("public_achievements")
    .select(
      "id, handle, title, issuer, issued_on, description, url, source, created_at, updated_at",
    )
    .eq("handle", handle)
    .order("created_at", { ascending: false });

  if (error) return [];

  return data;
});

export const getPublicSkillEvidence = cache(
  async (handle: string): Promise<PublicSkillEvidence[]> => {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("public_skill_evidence")
      .select(
        "skill_id, skill_name, handle, project_id, project_title, project_status, achievement_id, achievement_title",
      )
      .eq("handle", handle)
      .order("skill_name", { ascending: true });

    if (error) return [];

    return data;
  },
);
