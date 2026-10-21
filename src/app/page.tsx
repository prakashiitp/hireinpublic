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

export default function HomePage() {
  return (
    <>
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
