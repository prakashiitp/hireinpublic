import type { UserRole } from "@/lib/supabase/database.types";

export const USER_ROLES = ["candidate", "recruiter"] as const satisfies readonly UserRole[];

export const roleLabels: Record<UserRole, string> = {
  candidate: "Candidate",
  recruiter: "Recruiter",
};

export const roleDescriptions: Record<UserRole, string> = {
  candidate: "Build a public work profile with projects, skills and progress you can prove.",
  recruiter: "Discover candidates through their public work, shortlist them and request meetings.",
};

/** Used by the sign-in intent. Anything unknown falls back to candidate. */
export function parseRoleIntent(value: FormDataEntryValue | string | null | undefined): UserRole {
  return value === "recruiter" ? "recruiter" : "candidate";
}

/** Strict parse for form submissions that must not silently default. */
export function parseRole(value: FormDataEntryValue | string | null | undefined): UserRole | null {
  return value === "candidate" || value === "recruiter" ? value : null;
}

export function dashboardPath(role: UserRole): "/candidate" | "/recruiter" {
  return role === "recruiter" ? "/recruiter" : "/candidate";
}

export function isOnboardingComplete(profile: {
  role_selected_at: string | null;
  onboarding_completed_at: string | null;
}): boolean {
  return Boolean(profile.role_selected_at && profile.onboarding_completed_at);
}
