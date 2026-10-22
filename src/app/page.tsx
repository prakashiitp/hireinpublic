import { Suspense } from "react";

import { CandidatesSection } from "@/components/landing/candidates-section";
import {
  CandidatesShowcase,
  CandidatesShowcaseSkeleton,
} from "@/components/landing/candidates-showcase";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { MethodSection } from "@/components/landing/method-section";
import { PrinciplesSection } from "@/components/landing/principles-section";
import { ProblemSection } from "@/components/landing/problem-section";
import { RecruitersSection } from "@/components/landing/recruiters-section";
import { RoadmapSection } from "@/components/landing/roadmap-section";

// The candidate showcase reads the public profile view, so the page is rendered
// per request instead of being prerendered at build time.
export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parameters = await searchParams;
  const account = Array.isArray(parameters.account) ? parameters.account[0] : parameters.account;
  const accountDeleted = account === "deleted";

  return (
    <>
      {accountDeleted ? (
        <div role="status" className="border-b border-verified/40 bg-verified/10">
          <p className="shell py-4 text-sm leading-6 text-ink">
            Your account and all of its data have been deleted. You have been signed out.
          </p>
        </div>
      ) : null}

      <Hero />
      <ProblemSection />
      <MethodSection />
      <CandidatesSection />
      <Suspense fallback={<CandidatesShowcaseSkeleton />}>
        <CandidatesShowcase />
      </Suspense>
      <RecruitersSection />
      <RoadmapSection />
      <PrinciplesSection />
      <FinalCta />
    </>
  );
}
