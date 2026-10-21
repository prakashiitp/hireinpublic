import { CandidatesSection } from "@/components/landing/candidates-section";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { MethodSection } from "@/components/landing/method-section";
import { PrinciplesSection } from "@/components/landing/principles-section";
import { ProblemSection } from "@/components/landing/problem-section";
import { RecruitersSection } from "@/components/landing/recruiters-section";
import { RoadmapSection } from "@/components/landing/roadmap-section";
import { SampleRecord } from "@/components/landing/sample-record";

export default function HomePage() {
  return (
    <>
      <Hero />
      <ProblemSection />
      <MethodSection />
      <CandidatesSection />
      <SampleRecord />
      <RecruitersSection />
      <RoadmapSection />
      <PrinciplesSection />
      <FinalCta />
    </>
  );
}
