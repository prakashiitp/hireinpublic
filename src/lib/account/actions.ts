"use server";

import { redirect } from "next/navigation";

import { getOwnProfile } from "@/lib/profile/queries";
import { createClient } from "@/lib/supabase/server";
import {
  accountDeletionErrorMessage,
  expectedDeletionConfirmation,
  validateAccountDeletion,
} from "@/lib/validation/account";

export type DeleteAccountState = {
  status: "idle" | "error";
  message?: string;
};

/**
 * Permanently deletes the signed-in user's account.
 *
 * The expected confirmation phrase is read from the user's own profile here on
 * the server, never from the form, so a forged submission cannot weaken it. The
 * database call takes no arguments: `delete_my_account()` only ever deletes
 * `auth.uid()`, which makes cross-account deletion impossible even if this
 * action were reached with a crafted payload.
 */
export async function deleteAccount(
  previousState: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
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

  const profile = await getOwnProfile();
  const expected = expectedDeletionConfirmation(profile?.handle ?? null);

  const confirmation = formData.get("confirmation");
  const acknowledged = formData.get("acknowledged");

  const validation = validateAccountDeletion(
    {
      confirmation: typeof confirmation === "string" ? confirmation : "",
      acknowledged: acknowledged === "on" || acknowledged === "true",
    },
    expected,
  );

  if (!validation.ok) {
    return { status: "error", message: validation.error };
  }

  const { error } = await supabase.rpc("delete_my_account");

  if (error) {
    return { status: "error", message: accountDeletionErrorMessage(error.code) };
  }

  // The auth row no longer exists, so the logout endpoint may answer 401/403.
  // auth-js treats those as success and clears the local session anyway; the
  // catch covers a network failure so a deleted account still reaches the site.
  try {
    await supabase.auth.signOut();
  } catch {
    // The session is already invalid server-side.
  }

  redirect("/?account=deleted");
}
