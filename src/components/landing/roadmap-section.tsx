import { SectionHeading } from "@/components/ui/section-heading";
import { StatusTag } from "@/components/ui/status-tag";
import { roadmap } from "@/content/landing";

export function RoadmapSection() {
  return (
    <section id="roadmap" className="scroll-mt-24 border-b border-line">
      <div className="shell py-20 sm:py-24 lg:py-32">
        <SectionHeading
          eyebrow={roadmap.eyebrow}
          title={roadmap.heading}
          description={roadmap.intro}
        />

        <ol className="mt-14 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {roadmap.items.map((item) => (
            <li key={item.title} className="bg-surface p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg font-medium text-ink">{item.title}</h3>
                <StatusTag status={item.status} />
              </div>
              <p className="mt-3 text-sm leading-7 text-muted">{item.body}</p>
            </li>
          ))}
        </ol>

        <p className="mt-8 font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
          {roadmap.note}
        </p>
      </div>
    </section>
  );
}
