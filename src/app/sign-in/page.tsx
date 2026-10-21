import type { Metadata } from "next";
import Link from "next/link";

import { signInWithGitHub } from "@/app/auth/actions";
import { Eyebrow } from "@/components/ui/eyebrow";
import { GitHubMark } from "@/components/ui/github-mark";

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
  const { error } = await searchParams;
  const errorMessage = error ? (errorMessages[error] ?? errorMessages.oauth) : null;

  return (
    <section className="border-b border-line">
      <div className="shell flex min-h-[70vh] flex-col justify-center py-20">
        <div className="max-w-xl">
          <Eyebrow>Candidate profiles</Eyebrow>

          <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
            Sign in to HireInPublic
          </h1>

          <p className="mt-5 text-sm leading-7 text-muted sm:text-base">
            Sign in with GitHub to build a public work profile, add projects and achievements, and
            connect skills to the evidence that supports them.
          </p>

          {errorMessage ? (
            <p
              role="alert"
              className="mt-6 border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning"
            >
              {errorMessage}
            </p>
          ) : null}

          <form action={signInWithGitHub} className="mt-8">
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xs border border-line-strong bg-raised px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              <GitHubMark className="size-4 shrink-0" />
              Continue with GitHub
            </button>
          </form>

          <p className="mt-8 text-xs leading-6 text-faint">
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
