import type { Metadata } from "next";

import { AccountSettingsView } from "@/components/account/account-settings-view";
import { requireRole } from "@/lib/auth/authorization";

export const metadata: Metadata = {
  title: "Account settings — HireInPublic",
  robots: { index: false, follow: false },
};

export default async function CandidateSettingsPage() {
  const { profile, email } = await requireRole("candidate", "/candidate/settings");

  return <AccountSettingsView role="candidate" email={email} profile={profile} />;
}
