import type { UserRole } from "@/lib/supabase/database.types";

export type NavigationItem = {
  label: string;
  href: string;
};

export const candidateNavigation = [
  { href: "/candidate", label: "Overview" },
  { href: "/candidate/profile", label: "Profile" },
  { href: "/candidate/projects", label: "Projects" },
  { href: "/candidate/evidence", label: "Skills & evidence" },
  { href: "/candidate/tasks", label: "Work log" },
  { href: "/candidate/meetings", label: "Meetings" },
] as const satisfies readonly NavigationItem[];

export const recruiterNavigation = [
  { href: "/recruiter", label: "Overview" },
  { href: "/recruiter/discover", label: "Discover" },
  { href: "/recruiter/shortlist", label: "Shortlist" },
  { href: "/recruiter/meetings", label: "Meetings" },
] as const satisfies readonly NavigationItem[];

export function workspaceNavigation(
  role: UserRole | null,
  roleReady: boolean,
): readonly NavigationItem[] {
  if (!role || !roleReady) return [];

  return role === "candidate" ? candidateNavigation : recruiterNavigation;
}

export function isNavigationItemActive(
  pathname: string,
  href: string,
  overviewHref: string,
): boolean {
  if (href === overviewHref) return pathname === href;

  return pathname === href || pathname.startsWith(`${href}/`);
}
