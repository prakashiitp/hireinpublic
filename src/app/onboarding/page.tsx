import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { OnboardingForm } from "@/app/onboarding/onboarding-form";
import { RecruiterOnboardingForm } from "@/app/onboarding/recruiter-onboarding-form";
import { RoleChoice } from "@/app/onboarding/role-choice";
import { Eyebrow } from "@/components/ui/eyebrow";
import { hasEmailIdentity } from "@/lib/auth/providers";
import { getSessionProfile } from "@/lib/auth/authorization";
import { dashboardPath, parseRole, USER_ROLES } from "@/lib/roles";

export const metadata: Metadata = {
  title: "Finish setup — HireInPublic",
  robots: { index: false, follow: false },
};

const errorMessages: Record<string, string> = {
  skip: "We could not skip onboarding. Please try again.",
  role: "We could not save your account type. Please try again.",
  "role-locked": "Your account type is already set and cannot be changed here.",
  "recruiter-email":
    "Hiring accounts must use email/password sign-in. This GitHub account can continue as a candidate, or you can sign out and create a hiring account with email.",
  profile: "Your profile row could not be loaded. Sign out and sign back in.",
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ user, profile }, parameters] = await Promise.all([getSessionProfile(), searchParams]);

  if (!user) {
    redirect("/sign-in?next=%2Fonboarding");
  }

  if (profile?.onboarding_completed_at) {
    redirect(dashboardPath(profile.role));
  }

  if (!profile) {
    return (
      <section className="border-b border-line">
        <div className="shell py-20">
          <div className="max-w-2xl">
            <Eyebrow>Account setup</Eyebrow>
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

  const error = first(parameters.error);
  const suggestedRole = profile.role_selected_at ? profile.role : parseRole(first(parameters.role));
  const emailIdentity = hasEmailIdentity(user.app_metadata);
  const availableRoles = emailIdentity ? USER_ROLES : (["candidate"] as const);
  const errorMessage = error ? (errorMessages[error] ?? errorMessages.role) : null;

  const heading =
    profile.role_selected_at === null
      ? "Choose your workspace"
      : profile.role === "recruiter"
        ? "Set up your recruiter profile"
        : "Set up your public work profile";

  const intro =
    profile.role_selected_at === null
      ? "HireInPublic has two separate workspaces. Pick one to continue — the choice is locked to prevent role and permission confusion."
      : profile.role === "recruiter"
        ? "Add the details candidates see when you request a meeting. Recruiter profiles stay private and never appear in candidate discovery."
        : "Start with the roles you want, the skills you can demonstrate, and the work you are interested in. You can refine everything from your workspace after this step.";

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="max-w-3xl">
          <Eyebrow>
            {profile.role_selected_at === null
              ? "Account setup"
              : profile.role === "recruiter"
                ? "Recruiter setup"
                : "Candidate setup"}
          </Eyebrow>
          <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
            {heading}
          </h1>
          <p className="mt-5 text-base leading-7 text-muted">{intro}</p>

          {errorMessage ? (
            <p
              role="alert"
              className="mt-8 border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-ink"
            >
              {errorMessage}
            </p>
          ) : null}

          {profile.role_selected_at === null ? (
            <RoleChoice
              suggested={suggestedRole}
              availableRoles={availableRoles}
              emailIdentity={emailIdentity}
            />
          ) : profile.role === "recruiter" ? (
            <RecruiterOnboardingForm profile={profile} />
          ) : (
            <OnboardingForm profile={profile} />
          )}
        </div>
      </div>
    </section>
  );
}
