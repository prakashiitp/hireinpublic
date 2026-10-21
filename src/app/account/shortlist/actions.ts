"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { isValidHandle, normalizeHandle } from "@/lib/validation/profile";
import { validateShortlistNote } from "@/lib/validation/shortlist";

export type ShortlistFormState = {
  status: "idle" | "success" | "error";
  message?: string;
};

function readHandle(formData: FormData): string {
  const value = formData.get("handle");

  return typeof value === "string" ? normalizeHandle(value) : "";
}

/**
 * Only same-origin paths are accepted as a redirect target, so a crafted form
 * cannot bounce the recruiter to another site.
 */
function readReturnTo(formData: FormData, fallback: string): string {
  const value = formData.get("returnTo");

  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;

  return value;
}

async function requireUser() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { supabase, user };
}

function revalidateShortlistSurfaces(handle: string) {
  revalidatePath("/account/shortlist");
  revalidatePath("/account");
  revalidatePath("/candidates");
  revalidatePath(`/${handle}`);
}

/**
 * Adds a candidate to the signed-in recruiter's private shortlist. An existing
 * entry is left untouched so re-saving never wipes a note the recruiter wrote.
 */
export async function addToShortlist(formData: FormData) {
  const { supabase, user } = await requireUser();

  if (!user) {
    redirect("/sign-in");
  }

  const handle = readHandle(formData);

  if (!isValidHandle(handle)) {
    redirect("/candidates?error=shortlist");
  }

  const { error } = await supabase
    .from("recruiter_shortlist")
    .upsert(
      { recruiter_id: user.id, candidate_handle: handle },
      { onConflict: "recruiter_id,candidate_handle", ignoreDuplicates: true },
    );

  if (error) {
    redirect("/candidates?error=shortlist");
  }

  revalidateShortlistSurfaces(handle);
  redirect(readReturnTo(formData, "/account/shortlist"));
}

export async function removeFromShortlist(formData: FormData) {
  const { supabase, user } = await requireUser();

  if (!user) {
    redirect("/sign-in");
  }

  const handle = readHandle(formData);

  if (!isValidHandle(handle)) {
    redirect("/account/shortlist?error=invalid");
  }

  const { error } = await supabase
    .from("recruiter_shortlist")
    .delete()
    .eq("recruiter_id", user.id)
    .eq("candidate_handle", handle);

  if (error) {
    redirect("/account/shortlist?error=remove");
  }

  revalidateShortlistSurfaces(handle);
  redirect(readReturnTo(formData, "/account/shortlist"));
}

/**
 * Saves or clears the private note for a shortlisted candidate. Saving a note
 * also shortlists the candidate, so the profile page works with one control.
 */
export async function saveShortlistNote(
  previousState: ShortlistFormState,
  formData: FormData,
): Promise<ShortlistFormState> {
  void previousState;

  const { supabase, user } = await requireUser();

  if (!user) {
    return {
      status: "error",
      message: "Your session has expired. Sign in again and retry.",
    };
  }

  const handle = readHandle(formData);

  if (!isValidHandle(handle)) {
    return { status: "error", message: "That candidate could not be found." };
  }

  const raw = formData.get("note");
  const { value, error } = validateShortlistNote(typeof raw === "string" ? raw : "");

  if (error) {
    return { status: "error", message: error };
  }

  const { error: upsertError } = await supabase
    .from("recruiter_shortlist")
    .upsert(
      { recruiter_id: user.id, candidate_handle: handle, note: value },
      { onConflict: "recruiter_id,candidate_handle" },
    );

  if (upsertError) {
    return { status: "error", message: "Could not save your note. Please try again." };
  }

  revalidateShortlistSurfaces(handle);

  return {
    status: "success",
    message: value ? "Private note saved." : "Private note cleared.",
  };
}
