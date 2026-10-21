import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { OnboardingForm } from "@/app/onboarding/onboarding-form";
import { Eyebrow } from "@/components/ui/eyebrow";
import { getOwnProfile } from "@/lib/profile/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Finish setup — HireInPublic",
  robots: { index: false, follow: false },
};

const errorMessages: Record<string, string> = {
  skip: "We could not skip onboarding. Please try again.",
};

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const [profile, parameters] = await Promise.all([getOwnProfile(), searchParams]);

  if (profile?.onboarding_completed_at) {
    redirect("/account");
  }

  if (!profile) {
    return (
      <section className="border-b border-line">
        <div className="shell py-20">
          <div className="max-w-2xl">
            <Eyebrow>Candidate setup</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Profile unavailable
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              Your account is signed in, but its profile row could not be loaded. Sign out and sign
              back in, or contact support if this continues.
            </p>
            <Link
              href="/"
              className="mt-8 inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to home
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const error = Array.isArray(parameters.error) ? parameters.error[0] : parameters.error;
  const errorMessage = error ? (errorMessages[error] ?? errorMessages.skip) : null;

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="max-w-3xl">
          <Eyebrow>Candidate setup</Eyebrow>
          <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
            Set up your public work profile
          </h1>
          <p className="mt-5 text-base leading-7 text-muted">
            Start with the roles you want, the skills you can demonstrate, and the work you are
            interested in. You can refine everything from your account after this step.
          </p>

          {errorMessage ? (
            <p
              role="alert"
              className="mt-8 border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-ink"
            >
              {errorMessage}
            </p>
          ) : null}

          <OnboardingForm profile={profile} />
        </div>
      </div>
    </section>
  );
}
