import { redirect } from "next/navigation";

import { hasEmailIdentity } from "@/lib/auth/providers";
import { getOwnProfile, type OwnProfile } from "@/lib/profile/queries";
import { dashboardPath } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/supabase/database.types";

export type Viewer = {
  profile: OwnProfile;
  role: UserRole;
  userId: string;
  email: string | null;
};

export type ActionActor = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  profile: OwnProfile;
  userId: string;
  email: string | null;
  hasEmailIdentity: boolean;
};

/**
 * Resolves the signed-in user and their own profile. This is the single
 * server-side source of truth for role checks: the role is read from the
 * database, never from a URL, cookie or client-supplied field.
 */
export async function getSessionProfile() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, user: null, profile: null };
  }

  const profile = await getOwnProfile();

  return { supabase, user, profile };
}

/**
 * Page/layout guard. Signed-out visitors are sent to sign-in with a return
 * path, incomplete accounts to onboarding, and the wrong role to their own
 * dashboard. Every role-specific route and layout calls this.
 */
export async function requireRole(expected: UserRole, nextPath: string): Promise<Viewer> {
  const { user, profile } = await getSessionProfile();

  if (!user) {
    redirect(`/sign-in?next=${encodeURIComponent(nextPath)}`);
  }

  if (!profile) {
    redirect("/onboarding?error=profile");
  }

  if (!profile.role_selected_at || !profile.onboarding_completed_at) {
    redirect("/onboarding");
  }

  if (profile.role !== expected) {
    redirect(dashboardPath(profile.role));
  }

  return {
    profile,
    role: profile.role,
    userId: user.id,
    email: user.email ?? null,
  };
}

/**
 * Server-action helper. Actions cannot render the wrong dashboard, so they
 * return `null` for signed-out or profile-less callers and let each action
 * decide whether to redirect or return a form error. The database triggers are
 * the final authority, so even a forgotten check cannot cross roles.
 */
export async function getActionActor(): Promise<ActionActor | null> {
  const { supabase, user, profile } = await getSessionProfile();

  if (!user || !profile) return null;

  return {
    supabase,
    profile,
    userId: user.id,
    email: user.email ?? null,
    hasEmailIdentity: hasEmailIdentity(user.app_metadata),
  };
}

export function actorHasRole(actor: ActionActor | null, role: UserRole): actor is ActionActor {
  return Boolean(
    actor &&
    actor.profile.role === role &&
    actor.profile.role_selected_at &&
    actor.profile.onboarding_completed_at,
  );
}

/**
 * Lightweight action guard when an action only needs a yes/no answer. Uses the
 * same request-cached profile row as every other guard.
 */
export async function currentUserHasRole(role: UserRole): Promise<boolean> {
  const profile = await getOwnProfile();

  return Boolean(
    profile && profile.role === role && profile.role_selected_at && profile.onboarding_completed_at,
  );
}
