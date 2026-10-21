import { SectionHeading } from "@/components/ui/section-heading";
import { principles } from "@/content/landing";

export function PrinciplesSection() {
  return (
    <section id="principles" className="scroll-mt-24 border-b border-line">
      <div className="shell py-20 sm:py-24 lg:py-32">
        <SectionHeading eyebrow={principles.eyebrow} title={principles.heading} />

        <div className="mt-12 grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <blockquote className="border-l-2 border-accent pl-6 font-display text-3xl leading-tight text-ink italic sm:text-4xl lg:sticky lg:top-28 lg:self-start">
            “{principles.quote}”
          </blockquote>

          <ol className="border-t border-line">
            {principles.items.map((item, index) => (
              <li
                key={item.title}
                className="grid gap-3 border-b border-line py-7 sm:grid-cols-[3rem_1fr] sm:gap-6"
              >
                <span className="font-mono text-xs text-accent">0{index + 1}</span>
                <div>
                  <h3 className="text-base font-medium text-ink">{item.title}</h3>
                  <p className="mt-2 max-w-xl text-sm leading-7 text-muted">{item.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
