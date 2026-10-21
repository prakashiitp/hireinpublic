import { ButtonLink } from "@/components/ui/button-link";
import { SectionHeading } from "@/components/ui/section-heading";
import { StatusTag } from "@/components/ui/status-tag";
import { recruiters } from "@/content/landing";

export function RecruitersSection() {
  return (
    <section id="recruiters" className="scroll-mt-24 border-b border-line bg-canvas-soft">
      <div className="shell py-20 sm:py-24 lg:py-32">
        <SectionHeading
          eyebrow={recruiters.eyebrow}
          title={recruiters.heading}
          description={recruiters.intro}
        />

        <ul className="mt-14 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {recruiters.items.map((item) => (
            <li key={item.title} className="bg-surface p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg font-medium text-ink">{item.title}</h3>
                <StatusTag status={item.status} />
              </div>
              <p className="mt-3 text-sm leading-7 text-muted">{item.body}</p>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-sm leading-7 text-muted">
            Start with candidate discovery today. Shortlists, hiring pipelines and team tools are
            next on the roadmap.
          </p>
          <ButtonLink href={recruiters.cta.href} className="shrink-0" showArrow>
            {recruiters.cta.label}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
