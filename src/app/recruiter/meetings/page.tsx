import type { Metadata } from "next";

import { MeetingsView } from "@/components/meetings/meetings-view";
import { requireRole } from "@/lib/auth/authorization";

export const metadata: Metadata = {
  title: "Meeting requests — HireInPublic",
  robots: { index: false, follow: false },
};

export default async function RecruiterMeetingsPage() {
  await requireRole("recruiter", "/recruiter/meetings");

  return <MeetingsView role="recruiter" />;
}
