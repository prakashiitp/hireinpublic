import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { signInWithGitHub } from "@/app/auth/actions";
import { AuthCard, AuthDivider, AuthFooterLink, AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { GitHubMark } from "@/components/ui/github-mark";
import { getSessionProfile } from "@/lib/auth/authorization";
import { parseRole, roleDescriptions } from "@/lib/roles";

export const metadata: Metadata = {
  title: "Create your account — HireInPublic",
  robots: { index: false, follow: false },
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [parameters, { user }] = await Promise.all([searchParams, getSessionProfile()]);
  const role = parseRole(first(parameters.role)) ?? "candidate";

  if (user) {
    redirect("/account");
  }

  const isRecruiter = role === "recruiter";

  return (
    <AuthShell
      eyebrow={isRecruiter ? "Build your hiring workspace" : "Build your public work record"}
      title={isRecruiter ? "Hire from evidence, not just keywords." : "Make your work visible."}
      description={
        isRecruiter
          ? "Create a hiring account with email, then discover candidates through public projects and work logs. You can shortlist privately and request meetings without exposing candidate data."
          : "Create a candidate account with email or GitHub. Publish projects, skills and a work log, then decide exactly what recruiters can see."
      }
      points={
        isRecruiter
          ? [
              "Email/password is the primary hiring sign-in",
              "GitHub is optional, never required",
              "Private notes and a focused shortlist",
              "Meetings are requests until accepted",
            ]
          : [
              "Email or GitHub — your choice",
              "A public profile only when you publish it",
              "Projects, skills and evidence in one record",
              "Recruiter meeting requests need your consent",
            ]
      }
    >
      <AuthCard>
        <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">Join</p>
        <h2 className="mt-2 font-display text-3xl text-ink">Create your account</h2>
        <p className="mt-3 text-sm leading-6 text-muted">{roleDescriptions[role]}</p>

        <div className="mt-6 grid grid-cols-2 border border-line p-1">
          <Link
            href="/sign-up?role=candidate"
            aria-current={role === "candidate" ? "page" : undefined}
            className={
              role === "candidate"
                ? "bg-accent/10 px-3 py-2 text-center text-sm font-medium text-accent"
                : "px-3 py-2 text-center text-sm text-muted transition-colors hover:text-ink"
            }
          >
            Candidate
          </Link>
          <Link
            href="/sign-up?role=recruiter"
            aria-current={role === "recruiter" ? "page" : undefined}
            className={
              role === "recruiter"
                ? "bg-accent/10 px-3 py-2 text-center text-sm font-medium text-accent"
                : "px-3 py-2 text-center text-sm text-muted transition-colors hover:text-ink"
            }
          >
            Hiring team
          </Link>
        </div>

        <div className="mt-6">
          <SignUpForm role={role} />
        </div>

        {!isRecruiter ? (
          <>
            <AuthDivider />
            <form action={signInWithGitHub}>
              <input type="hidden" name="intent" value="candidate" />
              <button
                type="submit"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xs border border-line-strong bg-canvas px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                <GitHubMark className="size-4 shrink-0" />
                Continue with GitHub
              </button>
            </form>
            <p className="mt-3 text-xs leading-5 text-faint">
              GitHub is optional. You will still review and publish every public field yourself.
            </p>
          </>
        ) : (
          <p className="mt-5 border border-line bg-raised px-4 py-3 text-xs leading-5 text-muted">
            Hiring accounts use email/password sign-in. GitHub can never be a required step for a
            recruiting team.
          </p>
        )}

        <AuthFooterLink prompt="Already have an account?" href="/sign-in" label="Sign in" />
      </AuthCard>

      <p className="mt-5 text-center text-xs leading-5 text-faint">
        Your workspace choice is confirmed on the next screen. It cannot be switched later.{" "}
        <Link href="/" className="underline-offset-4 hover:text-ink hover:underline">
          Back to home
        </Link>
      </p>
    </AuthShell>
  );
}
