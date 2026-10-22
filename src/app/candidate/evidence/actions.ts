"use server";

import { currentUserHasRole } from "@/lib/auth/authorization";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import {
  mapAchievementError,
  mapSkillError,
  validateAchievement,
  validateSkill,
  type AchievementFieldErrors,
  type AchievementInput,
  type EvidenceDbError,
  type SkillFieldErrors,
  type SkillInput,
} from "@/lib/validation/evidence";
import { isUuid } from "@/lib/validation/id";

export type SkillFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: SkillFieldErrors;
};

export type AchievementFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: AchievementFieldErrors;
};

type ServerClient = Awaited<ReturnType<typeof createClient>>;

function readField(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function readId(formData: FormData, name = "id"): string {
  return readField(formData, name).trim();
}

function isChecked(formData: FormData, name: string): boolean {
  return formData.get(name) === "on";
}

function readIdList(formData: FormData, name: string): { ids: string[]; invalid: boolean } {
  const ids: string[] = [];
  let invalid = false;

  for (const value of formData.getAll(name)) {
    if (typeof value !== "string") continue;

    const id = value.trim();
    if (!id) continue;

    if (!isUuid(id)) {
      invalid = true;
      continue;
    }

    ids.push(id);
  }

  return { ids: Array.from(new Set(ids)), invalid };
}

function evidenceKey(row: { project_id: string | null; achievement_id: string | null }): string {
  return row.project_id ? `project:${row.project_id}` : `achievement:${row.achievement_id}`;
}

function skillErrorState(error: EvidenceDbError): SkillFormState {
  const mapped = mapSkillError(error);

  return {
    status: "error",
    message: mapped.message,
    fieldErrors: mapped.fieldErrors,
  };
}

function achievementErrorState(error: EvidenceDbError): AchievementFormState {
  const mapped = mapAchievementError(error);

  return {
    status: "error",
    message: mapped.message,
    fieldErrors: mapped.fieldErrors,
  };
}

async function revalidateEvidenceSurfaces(supabase: ServerClient, userId: string) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("handle")
    .eq("id", userId)
    .maybeSingle();

  revalidatePath("/candidate");
  revalidatePath("/candidate/evidence");
  revalidatePath("/candidate/profile");

  if (profile?.handle) {
    revalidatePath(`/${profile.handle}`);
  }
}

export async function saveSkill(
  previousState: SkillFormState,
  formData: FormData,
): Promise<SkillFormState> {
  void previousState;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "error",
      message: "Your session has expired. Sign in again and retry.",
    };
  }

  if (!(await currentUserHasRole("candidate"))) {
    return {
      status: "error",
      message: "Only candidate accounts can manage candidate work.",
    };
  }

  const input: SkillInput = {
    name: readField(formData, "name"),
    isPublic: isChecked(formData, "isPublic"),
  };
  const { errors, values } = validateSkill(input);

  if (Object.keys(errors).length > 0) {
    return {
      status: "error",
      message: "Fix the highlighted fields and try again.",
      fieldErrors: errors,
    };
  }

  const { error } = await supabase.from("skills").insert({
    profile_id: user.id,
    name: values.name,
    is_public: values.isPublic,
  });

  if (error) {
    return skillErrorState(error);
  }

  await revalidateEvidenceSurfaces(supabase, user.id);

  return {
    status: "success",
    message: "Skill added. Link a project or achievement to show your evidence.",
  };
}

export async function saveAchievement(
  previousState: AchievementFormState,
  formData: FormData,
): Promise<AchievementFormState> {
  void previousState;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "error",
      message: "Your session has expired. Sign in again and retry.",
    };
  }

  if (!(await currentUserHasRole("candidate"))) {
    return {
      status: "error",
      message: "Only candidate accounts can manage candidate work.",
    };
  }

  const input: AchievementInput = {
    title: readField(formData, "title"),
    issuer: readField(formData, "issuer"),
    issuedOn: readField(formData, "issuedOn"),
    description: readField(formData, "description"),
    url: readField(formData, "url"),
    isPublic: isChecked(formData, "isPublic"),
  };
  const { errors, values } = validateAchievement(input);

  if (Object.keys(errors).length > 0) {
    return {
      status: "error",
      message: "Fix the highlighted fields and try again.",
      fieldErrors: errors,
    };
  }

  const { error } = await supabase.from("achievements").insert({
    profile_id: user.id,
    title: values.title,
    issuer: values.issuer,
    issued_on: values.issuedOn,
    description: values.description,
    url: values.url,
    is_public: values.isPublic,
  });

  if (error) {
    return achievementErrorState(error);
  }

  await revalidateEvidenceSurfaces(supabase, user.id);

  return {
    status: "success",
    message: "Achievement added. You can now link it to a skill.",
  };
}

export async function toggleSkillVisibility(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  if (!(await currentUserHasRole("candidate"))) {
    redirect("/account?error=role");
  }

  const id = readId(formData);

  if (!isUuid(id)) {
    redirect("/candidate/evidence?error=invalid");
  }

  const isPublic = formData.get("isPublic") === "true";
  const { data, error } = await supabase
    .from("skills")
    .update({ is_public: isPublic })
    .eq("id", id)
    .eq("profile_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    redirect("/candidate/evidence?error=skill-toggle");
  }

  if (!data) {
    redirect("/candidate/evidence?error=not-found");
  }

  await revalidateEvidenceSurfaces(supabase, user.id);
  redirect(`/candidate/evidence?status=${isPublic ? "skill-public" : "skill-private"}`);
}

export async function deleteSkill(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  if (!(await currentUserHasRole("candidate"))) {
    redirect("/account?error=role");
  }

  const id = readId(formData);

  if (!isUuid(id)) {
    redirect("/candidate/evidence?error=invalid");
  }

  const { data, error } = await supabase
    .from("skills")
    .delete()
    .eq("id", id)
    .eq("profile_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    redirect("/candidate/evidence?error=skill-delete");
  }

  if (!data) {
    redirect("/candidate/evidence?error=not-found");
  }

  await revalidateEvidenceSurfaces(supabase, user.id);
  redirect("/candidate/evidence?status=skill-deleted");
}

export async function toggleAchievementVisibility(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  if (!(await currentUserHasRole("candidate"))) {
    redirect("/account?error=role");
  }

  const id = readId(formData);

  if (!isUuid(id)) {
    redirect("/candidate/evidence?error=invalid");
  }

  const isPublic = formData.get("isPublic") === "true";
  const { data, error } = await supabase
    .from("achievements")
    .update({ is_public: isPublic })
    .eq("id", id)
    .eq("profile_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    redirect("/candidate/evidence?error=achievement-toggle");
  }

  if (!data) {
    redirect("/candidate/evidence?error=not-found");
  }

  await revalidateEvidenceSurfaces(supabase, user.id);
  redirect(`/candidate/evidence?status=${isPublic ? "achievement-public" : "achievement-private"}`);
}

export async function deleteAchievement(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  if (!(await currentUserHasRole("candidate"))) {
    redirect("/account?error=role");
  }

  const id = readId(formData);

  if (!isUuid(id)) {
    redirect("/candidate/evidence?error=invalid");
  }

  const { data, error } = await supabase
    .from("achievements")
    .delete()
    .eq("id", id)
    .eq("profile_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    redirect("/candidate/evidence?error=achievement-delete");
  }

  if (!data) {
    redirect("/candidate/evidence?error=not-found");
  }

  await revalidateEvidenceSurfaces(supabase, user.id);
  redirect("/candidate/evidence?status=achievement-deleted");
}

/**
 * Replaces the evidence links for one skill. Ownership is checked explicitly
 * before writing, in addition to RLS, so a forged project or achievement id
 * cannot attach another candidate's work to this skill.
 */
export async function saveSkillEvidence(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  if (!(await currentUserHasRole("candidate"))) {
    redirect("/account?error=role");
  }

  const skillId = readId(formData, "skillId");

  if (!isUuid(skillId)) {
    redirect("/candidate/evidence?error=invalid");
  }

  const { data: skill, error: skillError } = await supabase
    .from("skills")
    .select("id")
    .eq("id", skillId)
    .eq("profile_id", user.id)
    .maybeSingle();

  if (skillError || !skill) {
    redirect("/candidate/evidence?error=not-found");
  }

  const projectSelection = readIdList(formData, "projectIds");
  const achievementSelection = readIdList(formData, "achievementIds");

  if (projectSelection.invalid || achievementSelection.invalid) {
    redirect(`/candidate/evidence?error=evidence-invalid#skill-${skillId}`);
  }

  if (projectSelection.ids.length > 0) {
    const { data, error } = await supabase
      .from("projects")
      .select("id")
      .eq("profile_id", user.id)
      .in("id", projectSelection.ids);

    if (error) {
      redirect(`/candidate/evidence?error=evidence-save#skill-${skillId}`);
    }

    if ((data?.length ?? 0) !== projectSelection.ids.length) {
      redirect(`/candidate/evidence?error=not-found#skill-${skillId}`);
    }
  }

  if (achievementSelection.ids.length > 0) {
    const { data, error } = await supabase
      .from("achievements")
      .select("id")
      .eq("profile_id", user.id)
      .in("id", achievementSelection.ids);

    if (error) {
      redirect(`/candidate/evidence?error=evidence-save#skill-${skillId}`);
    }

    if ((data?.length ?? 0) !== achievementSelection.ids.length) {
      redirect(`/candidate/evidence?error=not-found#skill-${skillId}`);
    }
  }

  const { data: currentEvidence, error: currentError } = await supabase
    .from("skill_evidence")
    .select("id, project_id, achievement_id")
    .eq("skill_id", skillId);

  if (currentError) {
    redirect(`/candidate/evidence?error=evidence-save#skill-${skillId}`);
  }

  const desiredKeys = new Set([
    ...projectSelection.ids.map((projectId) => `project:${projectId}`),
    ...achievementSelection.ids.map((achievementId) => `achievement:${achievementId}`),
  ]);
  const existingRows = currentEvidence ?? [];
  const existingKeys = new Set(existingRows.map((row) => evidenceKey(row)));
  const deleteIds = existingRows
    .filter((row) => !desiredKeys.has(evidenceKey(row)))
    .map((row) => row.id);
  const rows = [
    ...projectSelection.ids.map((projectId) => ({
      skill_id: skillId,
      project_id: projectId,
      achievement_id: null,
    })),
    ...achievementSelection.ids.map((achievementId) => ({
      skill_id: skillId,
      project_id: null,
      achievement_id: achievementId,
    })),
  ].filter((row) => !existingKeys.has(evidenceKey(row)));

  // Diff rather than delete-all/re-insert: if an insert fails, unchanged links
  // remain in place instead of disappearing from the profile.
  if (deleteIds.length > 0) {
    const { error: deleteError } = await supabase
      .from("skill_evidence")
      .delete()
      .in("id", deleteIds)
      .eq("skill_id", skillId);

    if (deleteError) {
      redirect(`/candidate/evidence?error=evidence-save#skill-${skillId}`);
    }
  }

  if (rows.length > 0) {
    const { error: insertError } = await supabase.from("skill_evidence").insert(rows);

    if (insertError) {
      redirect(`/candidate/evidence?error=evidence-save#skill-${skillId}`);
    }
  }

  await revalidateEvidenceSurfaces(supabase, user.id);
  redirect(`/candidate/evidence?status=evidence-saved#skill-${skillId}`);
}
