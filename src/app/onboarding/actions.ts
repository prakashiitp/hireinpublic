"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { mapSkillError, parseSkillNames } from "@/lib/validation/evidence";
import {
  mapProfileError,
  validateProfile,
  type ProfileDbError,
  type ProfileFieldErrors,
  type ProfileInput,
} from "@/lib/validation/profile";

export type OnboardingFieldErrors = ProfileFieldErrors & {
  skills?: string;
};

export type OnboardingFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: OnboardingFieldErrors;
};

function readField(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function onboardingInputFromFormData(formData: FormData): ProfileInput {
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

function profileErrorState(error: ProfileDbError): OnboardingFormState {
  const mapped = mapProfileError(error);

  return {
    status: "error",
    message: mapped.message,
    fieldErrors: mapped.fieldErrors,
  };
}

async function revalidateOnboardingSurfaces(handle: string | null) {
  revalidatePath("/account");
  revalidatePath("/onboarding");

  if (handle) {
    revalidatePath(`/${handle}`);
  }
}

export async function completeOnboarding(
  previousState: OnboardingFormState,
  formData: FormData,
): Promise<OnboardingFormState> {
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

  const { errors: profileErrors, values } = validateProfile(onboardingInputFromFormData(formData));
  const errors: OnboardingFieldErrors = { ...profileErrors };

  if (!values.handle) {
    errors.handle = "Choose a handle before continuing.";
  }

  if (values.targetRoles.length === 0) {
    errors.targetRoles = "Choose at least one target role.";
  }

  const parsedSkills = parseSkillNames(readField(formData, "skills"));

  if (parsedSkills.error) {
    errors.skills = parsedSkills.error;
  } else if (parsedSkills.values.length === 0) {
    errors.skills = "Add at least one skill.";
  }

  if (Object.keys(errors).length > 0) {
    return {
      status: "error",
      message: "Fix the highlighted fields and try again.",
      fieldErrors: errors,
    };
  }

  // Save the profile basics first. Onboarding is only marked complete after the
  // initial skills are stored, so a failed migration leaves the account in a
  // recoverable state rather than pretending setup finished.
  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update({
      handle: values.handle,
      display_name: values.displayName,
      headline: values.headline,
      primary_track: values.primaryTrack,
      availability: values.availability,
      target_roles: values.targetRoles,
      interests: values.interests,
    })
    .eq("id", user.id)
    .select("handle")
    .maybeSingle();

  if (updateError) {
    return profileErrorState(updateError);
  }

  if (!updated) {
    return {
      status: "error",
      message: "Your profile row could not be found. Sign out and sign in again.",
    };
  }

  if (parsedSkills.values.length > 0) {
    const { data: existingSkills, error: existingError } = await supabase
      .from("skills")
      .select("name")
      .eq("profile_id", user.id);

    if (existingError) {
      return {
        status: "error",
        message: mapSkillError(existingError).message,
      };
    }

    const existingNames = new Set(
      (existingSkills ?? []).map((skill) => skill.name.toLocaleLowerCase("en")),
    );
    const rows = parsedSkills.values
      .filter((name) => !existingNames.has(name.toLocaleLowerCase("en")))
      .map((name) => ({
        profile_id: user.id,
        name,
        is_public: true,
      }));

    if (rows.length > 0) {
      const { error: skillError } = await supabase.from("skills").insert(rows);

      if (skillError) {
        return {
          status: "error",
          message: mapSkillError(skillError).message,
        };
      }
    }
  }

  const { error: completeError } = await supabase
    .from("profiles")
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq("id", user.id);

  if (completeError) {
    return {
      status: "error",
      message: "Your profile was saved, but onboarding could not be completed. Try again.",
    };
  }

  await revalidateOnboardingSurfaces(values.handle);
  redirect("/account?status=onboarded");
}

export async function skipOnboarding() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const { error } = await supabase
    .from("profiles")
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) {
    redirect("/onboarding?error=skip");
  }

  await revalidateOnboardingSurfaces(null);
  redirect("/account?status=onboarding-skipped");
}
