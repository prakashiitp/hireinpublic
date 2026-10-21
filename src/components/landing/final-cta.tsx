import { ButtonLink } from "@/components/ui/button-link";
import { finalCta } from "@/content/landing";

export function FinalCta() {
  return (
    <section className="border-b border-line">
      <div className="shell grid gap-10 py-20 sm:py-24 lg:grid-cols-[1.2fr_0.8fr] lg:items-end lg:py-28">
        <div>
          <h2 className="max-w-3xl font-display text-4xl leading-[0.98] tracking-[-0.035em] text-balance text-ink sm:text-5xl lg:text-6xl">
            {finalCta.heading}
          </h2>
          <p className="mt-6 max-w-xl text-base leading-7 text-muted sm:text-lg">
            {finalCta.subcopy}
          </p>
        </div>

        <div className="flex flex-col items-start gap-3 lg:items-end">
          <ButtonLink href={finalCta.candidateCta.href} className="w-full sm:w-auto" showArrow>
            {finalCta.candidateCta.label}
          </ButtonLink>
          <ButtonLink
            href={finalCta.recruiterCta.href}
            variant="secondary"
            className="w-full sm:w-auto"
            showArrow
          >
            {finalCta.recruiterCta.label}
          </ButtonLink>
          <p className="mt-2 font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
            {finalCta.microcopy}
          </p>
        </div>
      </div>
    </section>
  );
}
