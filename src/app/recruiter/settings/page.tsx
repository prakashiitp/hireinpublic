import type { Metadata } from "next";

import { AccountSettingsView } from "@/components/account/account-settings-view";
import { requireRole } from "@/lib/auth/authorization";

export const metadata: Metadata = {
  title: "Account settings — HireInPublic",
  robots: { index: false, follow: false },
};

export default async function RecruiterSettingsPage() {
  const { profile, email } = await requireRole("recruiter", "/recruiter/settings");

  return <AccountSettingsView role="recruiter" email={email} profile={profile} />;
}
