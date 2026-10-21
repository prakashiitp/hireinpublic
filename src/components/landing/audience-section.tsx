import { ArrowUpRight } from "lucide-react";

import { SectionHeading } from "@/components/ui/section-heading";
import { audience } from "@/content/landing";

export function AudienceSection() {
  return (
    <section className="border-b border-line">
      <div className="shell py-20 sm:py-24 lg:py-32">
        <SectionHeading
          eyebrow={audience.eyebrow}
          title={audience.heading}
          description={audience.intro}
        />

        <div className="mt-14 grid border-t border-line lg:grid-cols-2">
          <div
            id="for-candidates"
            className="scroll-mt-24 border-b border-line py-10 lg:border-r lg:border-b-0 lg:pr-12"
          >
            <p className="font-mono text-[10px] tracking-[0.16em] text-accent uppercase">
              {audience.candidate.label}
            </p>
            <h3 className="mt-6 max-w-md font-display text-3xl leading-tight text-ink sm:text-4xl">
              {audience.candidate.heading}
            </h3>
            <p className="mt-5 max-w-md text-sm leading-7 text-muted sm:text-base">
              {audience.candidate.body}
            </p>

            <ol className="mt-8 max-w-md">
              {audience.candidate.steps.map((step, index) => (
                <li
                  key={step.title}
                  className="grid grid-cols-[2rem_1fr] gap-4 border-b border-line py-5 first:pt-0 last:border-b-0 last:pb-0"
                >
                  <span className="font-mono text-xs text-accent">0{index + 1}</span>
                  <div>
                    <h4 className="text-sm font-medium text-ink">{step.title}</h4>
                    <p className="mt-1 text-sm leading-7 text-muted">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <a
              href={audience.candidate.cta.href}
              className="group mt-8 inline-flex items-center gap-2 text-sm font-medium text-accent transition-colors hover:text-accent-soft"
            >
              {audience.candidate.cta.label}
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>
          </div>

          <div id="for-recruiters" className="scroll-mt-24 py-10 lg:pl-12">
            <p className="font-mono text-[10px] tracking-[0.16em] text-accent uppercase">
              {audience.recruiter.label}
            </p>
            <h3 className="mt-6 max-w-md font-display text-3xl leading-tight text-ink sm:text-4xl">
              {audience.recruiter.heading}
            </h3>
            <p className="mt-5 max-w-md text-sm leading-7 text-muted sm:text-base">
              {audience.recruiter.body}
            </p>

            <ol className="mt-8 max-w-md">
              {audience.recruiter.steps.map((step, index) => (
                <li
                  key={step.title}
                  className="grid grid-cols-[2rem_1fr] gap-4 border-b border-line py-5 first:pt-0 last:border-b-0 last:pb-0"
                >
                  <span className="font-mono text-xs text-accent">0{index + 1}</span>
                  <div>
                    <h4 className="text-sm font-medium text-ink">{step.title}</h4>
                    <p className="mt-1 text-sm leading-7 text-muted">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <a
              href={audience.recruiter.cta.href}
              className="group mt-8 inline-flex items-center gap-2 text-sm font-medium text-accent transition-colors hover:text-accent-soft"
            >
              {audience.recruiter.cta.label}
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
