import type { Metadata } from "next";

import { MeetingsView } from "@/components/meetings/meetings-view";
import { requireRole } from "@/lib/auth/authorization";

export const metadata: Metadata = {
  title: "Meetings — HireInPublic",
  robots: { index: false, follow: false },
};

export default async function CandidateMeetingsPage() {
  await requireRole("candidate", "/candidate/meetings");

  return <MeetingsView role="candidate" />;
}
