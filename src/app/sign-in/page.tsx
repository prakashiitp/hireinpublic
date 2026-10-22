import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { signInWithGitHub } from "@/app/auth/actions";
import { Eyebrow } from "@/components/ui/eyebrow";
import { GitHubMark } from "@/components/ui/github-mark";
import { getSessionProfile } from "@/lib/auth/authorization";
import { roleDescriptions, roleLabels, USER_ROLES } from "@/lib/roles";

export const metadata: Metadata = {
  title: "Sign in — HireInPublic",
  robots: { index: false, follow: false },
};

const errorMessages: Record<string, string> = {
  oauth: "GitHub sign-in could not be started. Please try again.",
  callback: "We could not complete the GitHub sign-in. Please try again.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, { user }] = await Promise.all([searchParams, getSessionProfile()]);

  if (user) {
    redirect("/account");
  }

  const errorMessage = error ? (errorMessages[error] ?? errorMessages.oauth) : null;

  return (
    <section className="border-b border-line">
      <div className="shell flex min-h-[70vh] flex-col justify-center py-20">
        <div className="max-w-3xl">
          <Eyebrow>One account, one workspace</Eyebrow>

          <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
            Sign in to HireInPublic
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-7 text-muted sm:text-base">
            Choose the workspace you are here for. You will confirm your account type once during
            setup; after that your candidate and recruiter workspaces stay separate.
          </p>

          {errorMessage ? (
            <p
              role="alert"
              className="mt-6 border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning"
            >
              {errorMessage}
            </p>
          ) : null}

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {USER_ROLES.map((role) => (
              <form
                key={role}
                action={signInWithGitHub}
                className="flex flex-col border border-line bg-raised p-6"
              >
                <input type="hidden" name="intent" value={role} />
                <h2 className="font-display text-2xl text-ink">
                  {role === "candidate" ? "I'm building a profile" : "I'm hiring"}
                </h2>
                <p className="mt-3 flex-1 text-sm leading-6 text-muted">{roleDescriptions[role]}</p>
                <button
                  type="submit"
                  className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xs border border-line-strong bg-canvas px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  <GitHubMark className="size-4 shrink-0" />
                  Continue as a {roleLabels[role].toLowerCase()} with GitHub
                </button>
              </form>
            ))}
          </div>

          <p className="mt-8 text-xs leading-6 text-faint">
            Your choice is locked after setup to prevent workspace and permission confusion.{" "}
            <Link
              href="/"
              className="text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
            >
              Back to the landing page
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
