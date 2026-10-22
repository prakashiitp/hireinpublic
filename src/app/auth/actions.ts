"use server";

import { redirect } from "next/navigation";

import { env } from "@/lib/env";
import { parseRoleIntent } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

/**
 * Starts GitHub OAuth. The chosen intent only preselects the role on the
 * onboarding screen; the role is decided by public.set_my_role() after sign-in.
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

export async function signOut() {
  const supabase = await createClient();

  await supabase.auth.signOut();

  redirect("/");
}
