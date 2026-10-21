import { SectionHeading } from "@/components/ui/section-heading";
import { tracks } from "@/content/landing";

export function TracksSection() {
  return (
    <section id="tracks" className="scroll-mt-24 border-b border-line">
      <div className="shell py-20 sm:py-24 lg:py-32">
        <SectionHeading
          eyebrow={tracks.eyebrow}
          title={tracks.heading}
          description={tracks.intro}
        />

        <ul className="mt-14 grid border-t border-line sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-3">
          {tracks.items.map((track, index) => (
            <li key={track.name} className="border-b border-line py-8">
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-mono text-xs text-accent">0{index + 1}</span>
                <span className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                  Track
                </span>
              </div>
              <h3 className="mt-6 text-lg font-medium text-ink">{track.name}</h3>
              <p className="mt-2 max-w-sm text-sm leading-7 text-muted">{track.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
