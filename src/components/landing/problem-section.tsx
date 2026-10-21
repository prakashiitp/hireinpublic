import { SectionHeading } from "@/components/ui/section-heading";
import { problem } from "@/content/landing";

export function ProblemSection() {
  return (
    <section id="why-evidence" className="scroll-mt-24 border-b border-line">
      <div className="shell py-20 sm:py-24 lg:py-32">
        <SectionHeading
          eyebrow={problem.eyebrow}
          title={problem.heading}
          description={problem.body}
        />

        <div className="mt-14 border-t border-line">
          <div className="hidden grid-cols-[minmax(0,0.9fr)_2.5rem_minmax(0,1.1fr)] gap-6 border-b border-line py-3 sm:grid">
            <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
              What a resume says
            </p>
            <span aria-hidden="true" />
            <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
              What a recruiter needs
            </p>
          </div>

          {problem.rows.map((row) => (
            <div
              key={row.claim}
              className="grid gap-3 border-b border-line py-6 sm:grid-cols-[minmax(0,0.9fr)_2.5rem_minmax(0,1.1fr)] sm:items-baseline sm:gap-6"
            >
              <p className="font-mono text-sm leading-6 text-muted">{row.claim}</p>
              <span aria-hidden="true" className="hidden text-sm text-accent sm:block">
                →
              </span>
              <p className="text-base leading-7 text-ink">
                <span aria-hidden="true" className="mr-2 text-accent sm:hidden">
                  →
                </span>
                {row.proof}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-12 max-w-2xl font-display text-2xl leading-snug text-ink italic sm:text-3xl">
          {problem.closing}
        </p>
      </div>
    </section>
  );
}
