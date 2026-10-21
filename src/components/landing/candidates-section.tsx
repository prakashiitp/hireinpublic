import { ButtonLink } from "@/components/ui/button-link";
import { SectionHeading } from "@/components/ui/section-heading";
import { StatusTag } from "@/components/ui/status-tag";
import { candidates } from "@/content/landing";

export function CandidatesSection() {
  return (
    <section id="candidates" className="scroll-mt-24 border-b border-line">
      <div className="shell py-20 sm:py-24 lg:py-32">
        <SectionHeading
          eyebrow={candidates.eyebrow}
          title={candidates.heading}
          description={candidates.intro}
        />

        <ul className="mt-14 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {candidates.items.map((item) => (
            <li key={item.title} className="bg-surface p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg font-medium text-ink">{item.title}</h3>
                <StatusTag status={item.status} />
              </div>
              <p className="mt-3 text-sm leading-7 text-muted">{item.body}</p>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-col gap-6 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
              {candidates.tracks.label}
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {candidates.tracks.items.map((track) => (
                <li
                  key={track}
                  className="border border-line px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] text-muted uppercase"
                >
                  {track}
                </li>
              ))}
            </ul>
          </div>

          <ButtonLink href={candidates.cta.href} className="shrink-0" showArrow>
            {candidates.cta.label}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
