"use server";

import { currentUserHasRole } from "@/lib/auth/authorization";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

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
