import type { Metadata } from "next";
import Link from "next/link";

import { RecruiterProfileForm } from "@/app/recruiter/profile/recruiter-profile-form";
import { Eyebrow } from "@/components/ui/eyebrow";
import { requireRole } from "@/lib/auth/authorization";

export const metadata: Metadata = {
  title: "Recruiter profile — HireInPublic",
  robots: { index: false, follow: false },
};

export default async function RecruiterProfilePage() {
  const { profile } = await requireRole("recruiter", "/recruiter/profile");

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="max-w-3xl">
          <Eyebrow>Recruiter profile</Eyebrow>
          <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
            Your recruiter profile
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-7 text-muted sm:text-base">
            Candidates see these details when you request a meeting. Recruiters are never listed in
            candidate discovery, and this profile has no public URL.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4 border border-line bg-surface p-5">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatar_url}
                alt=""
                className="size-14 border border-line object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-14 place-items-center border border-line bg-raised font-display text-xl text-muted"
              >
                {(profile.display_name ?? "R").slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="font-display text-2xl text-ink">
                {profile.display_name ?? "Add your display name"}
              </p>
              <p className="mt-1 text-sm text-muted">
                {[profile.headline, profile.company, profile.location]
                  .filter(Boolean)
                  .join(" · ") || "Add a headline, company and location."}
              </p>
            </div>
            <span className="ml-auto border border-line-strong px-2 py-1 font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
              Private
            </span>
          </div>

          <RecruiterProfileForm profile={profile} />

          <div className="mt-10 flex flex-wrap gap-4 border-t border-line pt-6">
            <Link
              href="/recruiter"
              className="inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to dashboard
            </Link>
            <Link
              href="/recruiter/settings"
              className="inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Account settings
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
