import { redirect } from "next/navigation";

import { getSessionProfile } from "@/lib/auth/authorization";
import { dashboardPath } from "@/lib/roles";

/**
 * Role dispatcher. `/account` is the stable post-auth landing point; the actual
 * workspace lives under `/candidate` or `/recruiter`.
 */
export default async function AccountDispatcherPage() {
  const { user, profile } = await getSessionProfile();

  if (!user) {
    redirect("/sign-in?next=%2Faccount");
  }

  if (!profile || !profile.role_selected_at || !profile.onboarding_completed_at) {
    redirect("/onboarding");
  }

  redirect(dashboardPath(profile.role));
}
