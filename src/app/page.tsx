import { AudienceSection } from "@/components/landing/audience-section";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { MethodSection } from "@/components/landing/method-section";
import { PrinciplesSection } from "@/components/landing/principles-section";
import { ProblemSection } from "@/components/landing/problem-section";
import { SampleRecord } from "@/components/landing/sample-record";
import { TracksSection } from "@/components/landing/tracks-section";

export default function HomePage() {
  return (
    <>
      <Hero />
      <ProblemSection />
      <MethodSection />
      <TracksSection />
      <SampleRecord />
      <AudienceSection />
      <PrinciplesSection />
      <FinalCta />
    </>
  );
}
