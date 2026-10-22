import type { Metadata } from "next";

import CandidatesDiscoveryPage from "@/app/candidates/page";
import { requireRole } from "@/lib/auth/authorization";

export const metadata: Metadata = {
  title: "Discover candidates — HireInPublic",
  robots: { index: false, follow: false },
};

export default async function RecruiterDiscoverPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole("recruiter", "/recruiter/discover");

  return <CandidatesDiscoveryPage searchParams={searchParams} basePath="/recruiter/discover" />;
}
