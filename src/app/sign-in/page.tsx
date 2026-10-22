import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { signInWithGitHub } from "@/app/auth/actions";
import { AuthCard, AuthDivider, AuthFooterLink, AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";
import { GitHubMark } from "@/components/ui/github-mark";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { getSessionProfile } from "@/lib/auth/authorization";
import { env } from "@/lib/env";
import { parseRoleIntent } from "@/lib/roles";

export const metadata: Metadata = {
  title: "Sign in — HireInPublic",
  robots: { index: false, follow: false },
};

const errorMessages: Record<string, string> = {
  oauth: "GitHub sign-in could not be started. Please try again.",
  callback: "We could not complete that sign-in. Request a new link or try again.",
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [parameters, { user }] = await Promise.all([searchParams, getSessionProfile()]);
  const next = safeRedirectPath(first(parameters.next), env.siteUrl, "/account");
  const intent = parseRoleIntent(first(parameters.intent));
  const error = first(parameters.error);
  const errorMessage = error ? (errorMessages[error] ?? errorMessages.callback) : null;

  if (user) {
    redirect(next);
  }

  const roleQuery = `intent=${intent}`;
  const nextQuery = next !== "/account" ? `&next=${encodeURIComponent(next)}` : "";

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in and keep your work visible."
      description="One HireInPublic account gives you one focused workspace. Candidates keep their public work record; hiring teams keep discovery, shortlist and meeting tools separate."
      points={[
        "Email/password sign-in for every account",
        "GitHub remains optional, never required",
        "Candidate and recruiter workspaces stay isolated",
        "Your public profile is yours to publish or hide",
      ]}
    >
      <AuthCard>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">Sign in</p>
            <h2 className="mt-2 font-display text-3xl text-ink">Welcome back</h2>
          </div>
          <span className="border border-line-strong px-2 py-1 font-mono text-[9px] tracking-[0.12em] text-muted uppercase">
            Secure
          </span>
        </div>

        <div className="mt-6 grid grid-cols-2 border border-line p-1">
          <Link
            href={`/sign-in?${roleQuery}${nextQuery}`}
            aria-current={intent === "candidate" ? "page" : undefined}
            className={
              intent === "candidate"
                ? "bg-accent/10 px-3 py-2 text-center text-sm font-medium text-accent"
                : "px-3 py-2 text-center text-sm text-muted transition-colors hover:text-ink"
            }
          >
            Candidate
          </Link>
          <Link
            href={`/sign-in?intent=recruiter${nextQuery}`}
            aria-current={intent === "recruiter" ? "page" : undefined}
            className={
              intent === "recruiter"
                ? "bg-accent/10 px-3 py-2 text-center text-sm font-medium text-accent"
                : "px-3 py-2 text-center text-sm text-muted transition-colors hover:text-ink"
            }
          >
            Hiring team
          </Link>
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="mt-5 border border-warning/40 bg-warning/10 px-4 py-3 text-sm leading-6 text-warning"
          >
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-6">
          <SignInForm next={next} />
        </div>

        <AuthDivider />

        <form action={signInWithGitHub}>
          <input type="hidden" name="intent" value={intent} />
          <button
            type="submit"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xs border border-line-strong bg-canvas px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
          >
            <GitHubMark className="size-4 shrink-0" />
            Continue with GitHub
          </button>
        </form>

        <p className="mt-3 text-xs leading-5 text-faint">
          Email works for every account. New GitHub accounts start as candidates; hiring teams
          should create an email account.
        </p>

        <AuthFooterLink
          prompt="New to HireInPublic?"
          href={`/sign-up?role=${intent}`}
          label={intent === "recruiter" ? "Create a hiring account" : "Create a candidate account"}
        />
      </AuthCard>

      <p className="mt-5 text-center text-xs leading-5 text-faint">
        By continuing you agree to keep candidate and recruiter activity in their intended
        workspaces.{" "}
        <Link href="/" className="underline-offset-4 hover:text-ink hover:underline">
          Back to home
        </Link>
      </p>
    </AuthShell>
  );
}
