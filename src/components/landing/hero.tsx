import { ButtonLink } from "@/components/ui/button-link";
import { GitHubMark } from "@/components/ui/github-mark";
import { hero } from "@/content/landing";

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div
        aria-hidden="true"
        className="hero-grid pointer-events-none absolute inset-0 opacity-70"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[-8rem] mx-auto h-[38rem] w-[54rem] max-w-none rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-accent)_24%,transparent),transparent)] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-canvas"
      />

      <div className="shell relative pt-20 pb-20 text-center sm:pt-24 sm:pb-24 lg:pt-28 lg:pb-28">
        <div className="mx-auto flex max-w-3xl flex-col items-center">
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface/80 px-3.5 py-1.5 text-center font-mono text-[10px] tracking-[0.16em] text-muted uppercase backdrop-blur">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-accent" />
            {hero.eyebrow}
          </span>

          <h1 className="hero-title mt-8 font-display text-balance text-ink">
            <span className="block">{hero.headline.lead}</span>
            <span className="mt-1 block">
              <span className="relative inline-block">
                <em className="italic">{hero.headline.emphasis}</em>
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 left-0 h-[3px] w-full rounded-full bg-gradient-to-r from-accent to-accent-soft/30"
                />
              </span>
            </span>
          </h1>

          <p className="mt-7 max-w-2xl text-base leading-7 text-pretty text-muted sm:text-lg sm:leading-8">
            {hero.subhead}
          </p>

          <div className="mt-9 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">
            <ButtonLink href={hero.primaryCta.href} className="w-full sm:w-auto">
              <GitHubMark className="size-4 shrink-0" />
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

          <p className="mt-5 text-xs text-muted">
            {hero.signIn.prompt}{" "}
            <a
              href={hero.signIn.href}
              className="font-medium text-ink underline underline-offset-4 transition-colors hover:text-accent"
            >
              {hero.signIn.label}
            </a>
          </p>

          <p className="mt-6 font-mono text-[10px] leading-5 tracking-[0.14em] text-faint uppercase">
            {hero.microcopy}
          </p>
        </div>

        <dl className="mx-auto mt-16 grid max-w-5xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:mt-20 sm:grid-cols-4">
          {hero.pillars.map((pillar) => (
            <div key={pillar.label} className="bg-surface/80 px-5 py-5 text-left backdrop-blur">
              <dt className="text-sm font-medium text-ink">{pillar.label}</dt>
              <dd className="mt-1 text-xs text-muted">{pillar.note}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
