"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { actorHasRole, currentUserHasRole, getActionActor } from "@/lib/auth/authorization";
import {
  fetchGitHubProfile,
  githubImportErrorMessage,
  isGitHubImportField,
  mapGitHubProfile,
  normalizeGitHubUsername,
  validateGitHubUsername,
  type GitHubImportFieldKey,
  type GitHubProfilePreview,
} from "@/lib/github";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import {
  mapProfileError,
  validateProfile,
  validatePublishReadiness,
  type ProfileDbError,
  type ProfileFieldErrors,
  type ProfileInput,
} from "@/lib/validation/profile";

export type ProfileFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: ProfileFieldErrors;
};

function readField(formData: FormData, name: keyof ProfileInput): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function profileInputFromFormData(formData: FormData): ProfileInput {
  return {
    handle: readField(formData, "handle"),
    displayName: readField(formData, "displayName"),
    headline: readField(formData, "headline"),
    bio: readField(formData, "bio"),
    location: readField(formData, "location"),
    websiteUrl: readField(formData, "websiteUrl"),
    avatarUrl: readField(formData, "avatarUrl"),
    primaryTrack: readField(formData, "primaryTrack"),
    availability: readField(formData, "availability"),
    targetRoles: formData
      .getAll("targetRoles")
      .filter((value): value is string => typeof value === "string"),
    interests: readField(formData, "interests"),
    experienceLevel: readField(formData, "experienceLevel"),
    workModes: formData
      .getAll("workModes")
      .filter((value): value is string => typeof value === "string"),
  };
}

function errorState(error: ProfileDbError): ProfileFormState {
  const mapped = mapProfileError(error);

  return {
    status: "error",
    message: mapped.message,
    fieldErrors: mapped.fieldErrors,
  };
}

export async function saveProfile(
  previousState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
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

  const { errors, values } = validateProfile(profileInputFromFormData(formData));

  if (Object.keys(errors).length > 0) {
    return {
      status: "error",
      message: "Fix the highlighted fields and try again.",
      fieldErrors: errors,
    };
  }

  const payload = {
    handle: values.handle,
    display_name: values.displayName,
    headline: values.headline,
    bio: values.bio,
    location: values.location,
    website_url: values.websiteUrl,
    avatar_url: values.avatarUrl,
    primary_track: values.primaryTrack,
    availability: values.availability,
    target_roles: values.targetRoles,
    interests: values.interests,
    experience_level: values.experienceLevel,
    work_modes: values.workModes,
  };

  // The signup trigger normally creates the row; the insert is a defensive
  // fallback if a profile row is missing. Visibility is deliberately not in
  // this payload, so saving a draft can never publish or unpublish it.
  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", user.id)
    .select("handle, is_public")
    .maybeSingle();

  if (updateError) {
    return errorState(updateError);
  }

  let savedHandle = updated?.handle ?? null;
  let savedVisibility = updated?.is_public ?? false;

  if (!updated) {
    const { data: inserted, error: insertError } = await supabase
      .from("profiles")
      .insert({ id: user.id, ...payload })
      .select("handle, is_public")
      .maybeSingle();

    if (insertError) {
      return errorState(insertError);
    }

    if (!inserted) {
      return {
        status: "error",
        message: "Could not save your profile. Sign in again and retry.",
      };
    }

    savedHandle = inserted.handle;
    savedVisibility = inserted.is_public;
  }

  revalidatePath("/candidate");
  revalidatePath("/candidate/profile");

  if (savedHandle) {
    revalidatePath(`/${savedHandle}`);
  }

  return {
    status: "success",
    message: savedVisibility
      ? "Profile saved. Your public profile is live."
      : "Profile saved. Publish it when you are ready.",
  };
}

export async function publishProfile() {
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

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("handle, display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) {
    redirect("/candidate/profile?error=missing");
  }

  const readiness = validatePublishReadiness({
    handle: profile.handle,
    displayName: profile.display_name,
  });

  if (readiness) {
    redirect("/candidate/profile?error=publish-required");
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ is_public: true })
    .eq("id", user.id);

  if (updateError) {
    redirect("/candidate/profile?error=publish");
  }

  revalidatePath("/candidate");
  revalidatePath("/candidate/profile");

  if (profile.handle) {
    revalidatePath(`/${profile.handle}`);
  }

  redirect("/candidate/profile?status=published");
}

export async function unpublishProfile() {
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

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("handle")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) {
    redirect("/candidate/profile?error=missing");
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ is_public: false })
    .eq("id", user.id);

  if (updateError) {
    redirect("/candidate/profile?error=unpublish");
  }

  revalidatePath("/candidate");
  revalidatePath("/candidate/profile");

  if (profile.handle) {
    revalidatePath(`/${profile.handle}`);
  }

  redirect("/candidate/profile?status=unpublished");
}

export type GitHubPreviewState = {
  status: "idle" | "error" | "success";
  message?: string;
  username?: string;
  preview?: GitHubProfilePreview;
};

/**
 * Fetches GitHub data for review only. Nothing is written until the candidate
 * checks fields and submits the separate import action.
 */
export async function previewGitHubProfile(
  previousState: GitHubPreviewState,
  formData: FormData,
): Promise<GitHubPreviewState> {
  void previousState;

  if (!(await currentUserHasRole("candidate"))) {
    return {
      status: "error",
      message: "Sign in with a candidate account to import a GitHub profile.",
    };
  }

  const username = normalizeGitHubUsername(
    typeof formData.get("username") === "string" ? String(formData.get("username")) : "",
  );
  const usernameError = validateGitHubUsername(username);

  if (usernameError) {
    return { status: "error", message: usernameError };
  }

  try {
    const source = await fetchGitHubProfile(username);
    const preview = mapGitHubProfile(source);

    if (preview.fields.length === 0) {
      return {
        status: "error",
        message:
          "GitHub did not return any fields HireInPublic can import safely. Add profile details on GitHub or edit your profile here.",
      };
    }

    return { status: "success", username: preview.login, preview };
  } catch (error) {
    return { status: "error", message: githubImportErrorMessage(error) };
  }
}

/**
 * Re-fetches GitHub server-side instead of trusting hidden values from the
 * browser. Only explicitly selected, valid fields are written.
 */
export async function importGitHubProfile(formData: FormData) {
  const actor = await getActionActor();

  if (!actor) {
    redirect("/sign-in?next=%2Fcandidate%2Fprofile");
  }

  if (!actorHasRole(actor, "candidate")) {
    redirect("/account?error=role");
  }

  const username = normalizeGitHubUsername(
    typeof formData.get("username") === "string" ? String(formData.get("username")) : "",
  );
  const usernameError = validateGitHubUsername(username);

  if (usernameError) {
    redirect("/candidate/profile?error=github-username");
  }

  const selected = new Set(
    formData.getAll("fields").filter((value): value is GitHubImportFieldKey => {
      return typeof value === "string" && isGitHubImportField(value);
    }),
  );

  if (selected.size === 0) {
    redirect("/candidate/profile?error=github-fields");
  }

  let preview: GitHubProfilePreview;

  try {
    preview = mapGitHubProfile(await fetchGitHubProfile(username));
  } catch {
    redirect("/candidate/profile?error=github-fetch");
  }

  const payload: Database["public"]["Tables"]["profiles"]["Update"] = {};

  for (const field of preview.fields) {
    if (!selected.has(field.key)) continue;

    switch (field.key) {
      case "displayName":
        payload.display_name = field.value;
        break;
      case "bio":
        payload.bio = field.value;
        break;
      case "location":
        payload.location = field.value;
        break;
      case "websiteUrl":
        payload.website_url = field.value;
        break;
      case "avatarUrl":
        payload.avatar_url = field.value;
        break;
    }
  }

  if (Object.keys(payload).length === 0) {
    redirect("/candidate/profile?error=github-empty");
  }

  const { data: updated, error } = await actor.supabase
    .from("profiles")
    .update(payload)
    .eq("id", actor.userId)
    .select("handle")
    .maybeSingle();

  if (error || !updated) {
    redirect("/candidate/profile?error=github-save");
  }

  // This is private auth metadata, not a public profile column. It lets the
  // editor remember the last import source without exposing it to visitors.
  await actor.supabase.auth.updateUser({
    data: {
      github_username: preview.login,
      github_imported_at: new Date().toISOString(),
    },
  });

  revalidatePath("/candidate");
  revalidatePath("/candidate/profile");

  if (updated.handle) {
    revalidatePath(`/${updated.handle}`);
  }

  redirect("/candidate/profile?status=github-imported");
}
