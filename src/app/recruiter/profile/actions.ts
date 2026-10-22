"use server";

import { revalidatePath } from "next/cache";

import { getActionActor, actorHasRole } from "@/lib/auth/authorization";
import { mapProfileError } from "@/lib/validation/profile";
import {
  validateRecruiterProfile,
  type RecruiterFieldErrors,
  type RecruiterProfileInput,
} from "@/lib/validation/recruiter";

export type RecruiterProfileFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: RecruiterFieldErrors;
};

function readField(formData: FormData, name: keyof RecruiterProfileInput): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

export async function saveRecruiterProfile(
  previousState: RecruiterProfileFormState,
  formData: FormData,
): Promise<RecruiterProfileFormState> {
  void previousState;

  const actor = await getActionActor();

  if (!actor) {
    return {
      status: "error",
      message: "Your session has expired. Sign in again and retry.",
    };
  }

  if (!actorHasRole(actor, "recruiter")) {
    return {
      status: "error",
      message: "Only recruiter accounts can edit a recruiter profile.",
    };
  }

  const { errors, values } = validateRecruiterProfile({
    handle: readField(formData, "handle"),
    displayName: readField(formData, "displayName"),
    headline: readField(formData, "headline"),
    company: readField(formData, "company"),
    location: readField(formData, "location"),
    websiteUrl: readField(formData, "websiteUrl"),
    avatarUrl: readField(formData, "avatarUrl"),
    bio: readField(formData, "bio"),
  });

  if (Object.keys(errors).length > 0) {
    return {
      status: "error",
      message: "Fix the highlighted fields and try again.",
      fieldErrors: errors,
    };
  }

  const previousHandle = actor.profile.handle;
  const { error } = await actor.supabase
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
    })
    .eq("id", actor.userId);

  if (error) {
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

  revalidatePath("/recruiter");
  revalidatePath("/recruiter/profile");

  if (previousHandle) {
    revalidatePath(`/${previousHandle}`);
  }

  revalidatePath(`/${values.handle}`);

  return {
    status: "success",
    message: "Recruiter profile saved. It stays private to you.",
  };
}
