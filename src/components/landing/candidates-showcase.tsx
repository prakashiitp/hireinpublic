import { CandidateCard } from "@/components/profiles/candidate-card";
import { ButtonLink } from "@/components/ui/button-link";
import { SectionHeading } from "@/components/ui/section-heading";
import { candidatesShowcase } from "@/content/landing";
import { NO_CANDIDATE_FILTERS, getDiscoverableCandidates } from "@/lib/profile/queries";

const FEATURED_CANDIDATE_LIMIT = 6;

export function CandidatesShowcaseSkeleton() {
  return (
    <section className="border-b border-line bg-canvas-soft">
      <div className="shell py-20 sm:py-24 lg:py-32">
        <SectionHeading
          eyebrow={candidatesShowcase.eyebrow}
          title={candidatesShowcase.heading}
          description={candidatesShowcase.intro}
        />

        <ul aria-hidden="true" className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: FEATURED_CANDIDATE_LIMIT }, (_, index) => (
            <li
              key={index}
              className="aspect-square animate-pulse rounded-2xl border border-line bg-surface"
            />
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Server-rendered preview of the newest public candidate profiles. Falls back
 * to an empty state until the first profiles are published, so the landing page
 * never shows fictional people.
 */
export async function CandidatesShowcase() {
  const { candidates } = await getDiscoverableCandidates(NO_CANDIDATE_FILTERS, 1);
  const featured = candidates.slice(0, FEATURED_CANDIDATE_LIMIT);

  return (
    <section id="browse-candidates" className="scroll-mt-24 border-b border-line bg-canvas-soft">
      <div className="shell py-20 sm:py-24 lg:py-32">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHeading
            eyebrow={candidatesShowcase.eyebrow}
            title={candidatesShowcase.heading}
            description={candidatesShowcase.intro}
          />
          <ButtonLink href={candidatesShowcase.cta.href} className="shrink-0" showArrow>
            {candidatesShowcase.cta.label}
          </ButtonLink>
        </div>

        {featured.length === 0 ? (
          <div className="mt-12 border border-line bg-surface p-8 sm:p-10">
            <h3 className="font-display text-2xl text-ink">{candidatesShowcase.empty.title}</h3>
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted">
              {candidatesShowcase.empty.body}
            </p>
            <ButtonLink href="/sign-in" className="mt-6">
              Create your profile
            </ButtonLink>
          </div>
        ) : (
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((candidate) => (
              <li key={candidate.handle}>
                <CandidateCard candidate={candidate} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
