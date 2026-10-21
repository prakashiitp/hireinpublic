import { Check } from "lucide-react";

import { EvidenceSheet } from "@/components/landing/evidence-sheet";
import { ButtonLink } from "@/components/ui/button-link";
import { Eyebrow } from "@/components/ui/eyebrow";
import { hero } from "@/content/landing";

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div
        aria-hidden="true"
        className="hero-grid pointer-events-none absolute inset-0 opacity-70"
      />

      <div className="shell relative grid gap-14 pt-16 pb-20 sm:pt-20 sm:pb-24 lg:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)] lg:items-center lg:gap-16 lg:pt-24 lg:pb-28">
        <div>
          <Eyebrow>{hero.eyebrow}</Eyebrow>

          <h1 className="hero-title mt-6 max-w-[760px] font-display text-balance text-ink">
            <span className="block">{hero.headline.lead}</span>
            <span className="mt-1 block">
              <span className="relative inline-block">
                <em className="italic">{hero.headline.emphasis}</em>
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 left-0 h-px w-full bg-accent/80"
                />
              </span>
            </span>
          </h1>

          <p className="mt-7 max-w-xl text-base leading-7 text-pretty text-muted sm:text-lg sm:leading-8">
            {hero.subhead}
          </p>

          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2">
            {hero.proofPoints.map((point) => (
              <li
                key={point}
                className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
              >
                <Check aria-hidden="true" className="size-3 text-verified" strokeWidth={2.5} />
                {point}
              </li>
            ))}
          </ul>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={hero.primaryCta.href} className="w-full sm:w-auto" showArrow>
              {hero.primaryCta.label}
            </ButtonLink>
            <ButtonLink
              href={hero.secondaryCta.href}
              variant="secondary"
              className="w-full sm:w-auto"
            >
              {hero.secondaryCta.label}
            </ButtonLink>
          </div>

          <p className="mt-5 font-mono text-[10px] leading-5 tracking-[0.14em] text-faint uppercase">
            {hero.microcopy}
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[520px] lg:mx-0">
          <EvidenceSheet />
        </div>
      </div>
    </section>
  );
}
