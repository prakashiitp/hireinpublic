"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getActionActor } from "@/lib/auth/authorization";
import { dashboardPath, parseRole } from "@/lib/roles";
import { mapSkillError, parseSkillNames } from "@/lib/validation/evidence";
import {
  mapProfileError,
  validateProfile,
  type ProfileDbError,
  type ProfileFieldErrors,
  type ProfileInput,
} from "@/lib/validation/profile";
import {
  validateRecruiterProfile,
  type RecruiterFieldErrors,
  type RecruiterProfileInput,
} from "@/lib/validation/recruiter";

export type OnboardingFieldErrors = ProfileFieldErrors & {
  skills?: string;
};

export type OnboardingFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: OnboardingFieldErrors;
};

export type RecruiterOnboardingFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: RecruiterFieldErrors;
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

function recruiterInputFromFormData(formData: FormData): RecruiterProfileInput {
  return {
    handle: readField(formData, "handle"),
    displayName: readField(formData, "displayName"),
    headline: readField(formData, "headline"),
    company: readField(formData, "company"),
    location: readField(formData, "location"),
    websiteUrl: readField(formData, "websiteUrl"),
    avatarUrl: readField(formData, "avatarUrl"),
    bio: readField(formData, "bio"),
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

function recruiterErrorState(error: ProfileDbError): RecruiterOnboardingFormState {
  const mapped = mapProfileError(error);
  const text = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();

  if (error.code === "23514" && text.includes("profiles_company")) {
    return {
      status: "error",
      message: "Check the company name and try again.",
      fieldErrors: { company: "Check the company name and try again." },
    };
  }

  return {
    status: "error",
    message: mapped.message,
    fieldErrors: mapped.fieldErrors,
  };
}

async function revalidateOnboardingSurfaces(handle: string | null) {
  revalidatePath("/onboarding");
  revalidatePath("/candidate");
  revalidatePath("/recruiter");
  revalidatePath("/account");

  if (handle) {
    revalidatePath(`/${handle}`);
  }
}

/**
 * One-time, server-authoritative role choice. The URL's `role` parameter only
 * preselects a card; this function is the only write path.
 */
export async function chooseRole(formData: FormData) {
  const desired = parseRole(formData.get("role"));

  if (!desired) {
    redirect("/onboarding?error=role");
  }

  const actor = await getActionActor();

  if (!actor) {
    redirect("/sign-in?next=%2Fonboarding");
  }

  if (desired === "recruiter" && !actor.hasEmailIdentity) {
    redirect("/onboarding?error=recruiter-email");
  }

  const { error } = await actor.supabase.rpc("set_my_role", { desired });

  if (error) {
    const reason = error.code === "42501" ? "role-locked" : "role";
    redirect(`/onboarding?error=${reason}`);
  }

  await revalidateOnboardingSurfaces(actor.profile.handle);
  redirect("/onboarding");
}

export async function completeOnboarding(
  previousState: OnboardingFormState,
  formData: FormData,
): Promise<OnboardingFormState> {
  void previousState;

  const actor = await getActionActor();

  if (!actor) {
    return {
      status: "error",
      message: "Your session has expired. Sign in again and retry.",
    };
  }

  const { supabase, userId, profile } = actor;

  if (profile.role !== "candidate") {
    return {
      status: "error",
      message: "This account is set up as a recruiter. Use the recruiter setup instead.",
    };
  }

  if (!profile.role_selected_at) {
    const { error } = await supabase.rpc("set_my_role", { desired: "candidate" });

    if (error) {
      return {
        status: "error",
        message: "Your account type could not be saved. Refresh the page and try again.",
      };
    }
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
  // initial skills are stored, so a failed write leaves the account in a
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
    .eq("id", userId)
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
      .eq("profile_id", userId);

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
        profile_id: userId,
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
    .eq("id", userId);

  if (completeError) {
    return {
      status: "error",
      message: "Your profile was saved, but onboarding could not be completed. Try again.",
    };
  }

  await revalidateOnboardingSurfaces(values.handle);
  redirect("/candidate?status=onboarded");
}

export async function completeRecruiterOnboarding(
  previousState: RecruiterOnboardingFormState,
  formData: FormData,
): Promise<RecruiterOnboardingFormState> {
  void previousState;

  const actor = await getActionActor();

  if (!actor) {
    return {
      status: "error",
      message: "Your session has expired. Sign in again and retry.",
    };
  }

  if (actor.profile.role !== "recruiter" || !actor.profile.role_selected_at) {
    return {
      status: "error",
      message: "Choose the recruiter account type before completing recruiter setup.",
    };
  }

  const { errors, values } = validateRecruiterProfile(recruiterInputFromFormData(formData));

  if (Object.keys(errors).length > 0) {
    return {
      status: "error",
      message: "Fix the highlighted fields and try again.",
      fieldErrors: errors,
    };
  }

  const { data: updated, error: updateError } = await actor.supabase
    .from("profiles")
    .update({
      handle: values.handle,
      display_name: values.displayName,
      headline: values.headline,
      company: values.company,
      location: values.location,
      website_url: values.websiteUrl,
      avatar_url: values.avatarUrl,
      bio: values.bio,
      is_public: false,
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq("id", actor.userId)
    .select("handle")
    .maybeSingle();

  if (updateError) {
    return recruiterErrorState(updateError);
  }

  if (!updated) {
    return {
      status: "error",
      message: "Your profile row could not be found. Sign out and sign in again.",
    };
  }

  await revalidateOnboardingSurfaces(values.handle);
  redirect("/recruiter?status=onboarded");
}

export async function skipOnboarding() {
  const actor = await getActionActor();

  if (!actor) {
    redirect("/sign-in?next=%2Fonboarding");
  }

  if (actor.profile.role !== "candidate" || !actor.profile.role_selected_at) {
    redirect("/onboarding?error=role");
  }

  const { error } = await actor.supabase
    .from("profiles")
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq("id", actor.userId);

  if (error) {
    redirect("/onboarding?error=skip");
  }

  await revalidateOnboardingSurfaces(null);
  redirect(`${dashboardPath("candidate")}?status=onboarding-skipped`);
}
