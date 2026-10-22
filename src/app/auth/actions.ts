"use server";

import { redirect } from "next/navigation";

import { safeFormRedirect } from "@/lib/auth/redirect";
import { env } from "@/lib/env";
import { parseRole, parseRoleIntent } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import {
  authErrorMessage,
  validateSignInInput,
  validateSignUpInput,
  type AuthFieldErrors,
} from "@/lib/validation/auth";

export type AuthFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: AuthFieldErrors;
  values?: { displayName?: string; email?: string };
};

function readField(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function errorState(input: {
  message: string;
  fieldErrors?: AuthFieldErrors;
  values?: AuthFormState["values"];
}): AuthFormState {
  return {
    status: "error",
    message: input.message,
    fieldErrors: input.fieldErrors,
    values: input.values,
  };
}

/**
 * Starts GitHub OAuth. The chosen intent only preselects the role on the
 * onboarding screen; the role is decided by public.set_my_role() after sign-in.
 * New GitHub-only accounts cannot choose the recruiter role because hiring
 * accounts must have an email/password identity.
 */
export async function signInWithGitHub(formData: FormData) {
  const supabase = await createClient();
  const intent = parseRoleIntent(formData.get("intent"));

  const callback = new URL("/auth/callback", env.siteUrl);
  callback.searchParams.set("next", `/onboarding?role=${intent}`);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: {
      redirectTo: callback.toString(),
    },
  });

  if (error || !data.url) {
    redirect(`/sign-in?error=oauth&intent=${intent}`);
  }

  redirect(data.url);
}

/**
 * Email/password sign-in for candidates and hiring teams. The next target is
 * re-validated on the server so a crafted form cannot create an open redirect.
 */
export async function signInWithEmail(
  previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  void previousState;

  const { errors, values } = validateSignInInput({
    email: readField(formData, "email"),
    password: readField(formData, "password"),
  });

  if (Object.keys(errors).length > 0) {
    return errorState({
      message: "Check your email and password and try again.",
      fieldErrors: errors,
      values: { email: values.email },
    });
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(values);

  if (error) {
    return errorState({
      message: authErrorMessage(error),
      values: { email: values.email },
    });
  }

  redirect(safeFormRedirect(formData.get("next"), env.siteUrl, "/account"));
}

/**
 * Email/password sign-up. Role is only an onboarding intent; set_my_role() is
 * still the single authoritative write path. Recruiter sign-up is exposed only
 * through this email flow in the UI.
 */
export async function signUpWithEmail(
  previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  void previousState;

  const role = parseRole(formData.get("role"));

  if (!role) {
    return errorState({
      message: "Choose whether you are creating a candidate or hiring account.",
      values: {
        displayName: readField(formData, "displayName"),
        email: readField(formData, "email"),
      },
    });
  }

  const { errors, values } = validateSignUpInput({
    displayName: readField(formData, "displayName"),
    email: readField(formData, "email"),
    password: readField(formData, "password"),
    confirmPassword: readField(formData, "confirmPassword"),
  });

  if (Object.keys(errors).length > 0) {
    return errorState({
      message: "Fix the highlighted fields and try again.",
      fieldErrors: errors,
      values: { displayName: values.displayName, email: values.email },
    });
  }

  const supabase = await createClient();
  const callback = new URL("/auth/callback", env.siteUrl);
  callback.searchParams.set("next", `/onboarding?role=${role}`);

  const { data, error } = await supabase.auth.signUp({
    email: values.email,
    password: values.password,
    options: {
      emailRedirectTo: callback.toString(),
      data: {
        full_name: values.displayName,
        name: values.displayName,
      },
    },
  });

  if (error) {
    return errorState({
      message: authErrorMessage(error),
      values: { displayName: values.displayName, email: values.email },
    });
  }

  if (data.session) {
    redirect(`/onboarding?role=${role}`);
  }

  // With email confirmation enabled there is no session yet. The copy is
  // deliberately neutral so it does not reveal whether an account exists.
  return {
    status: "success",
    message:
      "Check your inbox for a confirmation link. If this address is already registered, sign in instead.",
  };
}

export async function signOut() {
  const supabase = await createClient();

  await supabase.auth.signOut();

  redirect("/");
}
