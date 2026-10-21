import { ArrowUpRight } from "lucide-react";

import { SectionHeading } from "@/components/ui/section-heading";
import { method } from "@/content/landing";

export function MethodSection() {
  return (
    <section id="how-it-works" className="scroll-mt-24 border-b border-line">
      <div className="shell py-20 sm:py-24 lg:py-32">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <SectionHeading eyebrow={method.eyebrow} title={method.heading} />
          <a
            href={method.link.href}
            className="group inline-flex shrink-0 items-center gap-2 text-sm font-medium text-accent transition-colors hover:text-accent-soft"
          >
            {method.link.label}
            <ArrowUpRight
              aria-hidden="true"
              className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </a>
        </div>

        <ol className="mt-14 grid border-t border-line lg:grid-cols-3">
          {method.steps.map((step, index) => (
            <li
              key={step.title}
              className="border-b border-line py-8 lg:border-r lg:border-b-0 lg:px-8 lg:py-10 lg:first:pl-0 lg:last:border-r-0 lg:last:pr-0"
            >
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-mono text-xs text-accent">0{index + 1}</span>
                <span className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                  {step.tag}
                </span>
              </div>
              <h3 className="mt-8 font-display text-3xl leading-tight text-ink">{step.title}</h3>
              <p className="mt-4 max-w-sm text-sm leading-7 text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
