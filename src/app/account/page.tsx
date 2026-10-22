import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { signOut } from "@/app/auth/actions";
import { Eyebrow } from "@/components/ui/eyebrow";
import { getMeetingCounts } from "@/lib/meetings/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Your account — HireInPublic",
  robots: { index: false, follow: false },
};

const statusMessages: Record<string, string> = {
  onboarded: "Setup complete. Add evidence or publish your profile when you are ready.",
  "onboarding-skipped": "Setup skipped. You can finish it later from your account.",
};

export default async function AccountPage({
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

  // Reading the row also exercises RLS: it should only ever return this user's row.
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, handle, role, is_public, created_at, onboarding_completed_at")
    .eq("id", user.id)
    .maybeSingle();

  if (profile && !profile.onboarding_completed_at) {
    redirect("/onboarding");
  }

  const parameters = await searchParams;
  const statusValue = Array.isArray(parameters.status) ? parameters.status[0] : parameters.status;
  const statusMessage = statusValue ? statusMessages[statusValue] : undefined;
  const meetingCounts = await getMeetingCounts();

  return (
    <section className="border-b border-line">
      <div className="shell py-20">
        <div className="max-w-xl">
          <Eyebrow>Your account</Eyebrow>

          <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
            Your HireInPublic account
          </h1>

          <p className="mt-5 text-sm leading-7 text-muted sm:text-base">
            Manage your candidate profile, projects, skills and achievements. Each piece of evidence
            can be kept private or shown on your public work record.
          </p>

          {statusMessage ? (
            <p
              role="status"
              className="mt-6 border border-verified/40 bg-verified/10 px-4 py-3 text-sm text-ink"
            >
              {statusMessage}
            </p>
          ) : null}

          <dl className="mt-8 border-t border-line text-sm">
            <div className="flex items-start justify-between gap-6 border-b border-line py-3">
              <dt className="text-muted">Signed-in account</dt>
              <dd className="text-right text-ink">{user.email ?? "GitHub account"}</dd>
            </div>
            <div className="flex items-start justify-between gap-6 border-b border-line py-3">
              <dt className="text-muted">Display name</dt>
              <dd className="text-right text-ink">{profile?.display_name ?? "—"}</dd>
            </div>
            <div className="flex items-start justify-between gap-6 border-b border-line py-3">
              <dt className="text-muted">Handle</dt>
              <dd className="text-right text-ink">{profile?.handle ?? "Not set"}</dd>
            </div>
            <div className="flex items-start justify-between gap-6 border-b border-line py-3">
              <dt className="text-muted">Role</dt>
              <dd className="text-right text-ink">{profile?.role ?? "—"}</dd>
            </div>
          </dl>

          {error ? (
            <p
              role="alert"
              className="mt-6 border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning"
            >
              Your profile could not be loaded. If this mentions a missing table, a database
              migration has not been applied yet.
            </p>
          ) : null}

          {!error && !profile ? (
            <p className="mt-6 border border-line-strong bg-raised px-4 py-3 text-sm text-muted">
              No profile row was returned. Sign out and back in so the profile trigger can run, or
              contact support if this continues.
            </p>
          ) : null}

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/account/profile"
              className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
            >
              Edit profile
            </Link>

            <Link
              href="/account/projects"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Manage projects
            </Link>

            <Link
              href="/account/tasks"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Manage tasks
            </Link>

            <Link
              href="/account/shortlist"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              My shortlist
            </Link>

            <Link
              href="/account/meetings"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Meetings
              {meetingCounts.awaitingResponse > 0 ? (
                <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 py-0.5 font-mono text-[10px] text-canvas">
                  {meetingCounts.awaitingResponse}
                </span>
              ) : null}
            </Link>

            <Link
              href="/account/evidence"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Manage skills &amp; achievements
            </Link>

            <Link
              href="/account/settings"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Account settings
            </Link>

            {profile?.is_public && profile.handle ? (
              <Link
                href={`/${profile.handle}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                View public profile
              </Link>
            ) : null}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-6 border-t border-line pt-6">
            <form action={signOut}>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xs border border-line-strong bg-raised px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                Sign out
              </button>
            </form>

            <Link
              href="/"
              className="text-xs leading-6 text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
            >
              Back to the landing page
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
