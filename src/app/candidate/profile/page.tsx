import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { publishProfile, unpublishProfile } from "@/app/candidate/profile/actions";
import { GitHubImportCard } from "@/app/candidate/profile/github-import-card";
import { ProfileForm } from "@/app/candidate/profile/profile-form";
import { Eyebrow } from "@/components/ui/eyebrow";
import { formatPublishedDate } from "@/lib/profile/format";
import { getOwnProfile } from "@/lib/profile/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Edit profile — HireInPublic",
  robots: { index: false, follow: false },
};

const statusMessages: Record<string, string> = {
  published: "Your profile is published. It is now visible at its public URL.",
  unpublished: "Your profile is now a draft. The public URL no longer resolves.",
  "github-imported": "Selected GitHub fields were imported. Review them below before publishing.",
};

const errorMessages: Record<string, string> = {
  missing: "We could not load your profile row. Sign out and sign in again.",
  publish: "Your profile could not be published. Check your details and try again.",
  "publish-required": "Add a display name and claim a handle before publishing.",
  unpublish: "Your profile could not be unpublished. Please try again.",
  "github-username": "That GitHub username is not valid. Check it and try again.",
  "github-fields": "Choose at least one GitHub field to import.",
  "github-fetch": "GitHub could not be read. Wait a moment and try again.",
  "github-empty":
    "The selected GitHub fields could not be imported. Preview again and try another field.",
  "github-save": "The GitHub fields could not be saved. Try again from the preview.",
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function metadataUsername(metadata: Record<string, unknown>): string | null {
  for (const key of ["github_username", "user_name"]) {
    const value = metadata[key];

    if (typeof value === "string" && value.trim()) return value.trim();
  }

  return null;
}

export default async function ProfileEditorPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in?next=%2Fcandidate%2Fprofile");
  }

  const profile = await getOwnProfile();
  const parameters = await searchParams;
  const status = first(parameters.status);
  const error = first(parameters.error);
  const statusMessage = status ? statusMessages[status] : undefined;
  const errorMessage = error ? errorMessages[error] : undefined;
  const publishedAt = formatPublishedDate(profile?.published_at ?? null);

  if (!profile) {
    return (
      <section className="border-b border-line">
        <div className="shell py-20">
          <div className="max-w-2xl">
            <Eyebrow>Your profile</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Profile unavailable
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              Your account is signed in, but its profile row could not be loaded. Sign out and sign
              back in, or contact support if this continues.
            </p>
            <Link
              href="/candidate"
              className="mt-8 inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to account
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const canPublish = Boolean(profile.handle && profile.display_name?.trim());
  const suggestedGitHub = metadataUsername(user.user_metadata ?? {});

  return (
    <section className="border-b border-line">
      <div className="shell py-12 sm:py-16">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <Eyebrow>Candidate profile</Eyebrow>
            <h1 className="mt-5 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Edit your profile
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-muted sm:text-base">
              This is the information recruiters see when your profile is published. Build it in
              layers: identity, proof of work, then visibility.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {profile.is_public && profile.handle ? (
              <Link
                href={`/${profile.handle}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                View public profile
              </Link>
            ) : null}
            <Link
              href="/candidate"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to dashboard
            </Link>
          </div>
        </div>

        {statusMessage ? (
          <p
            role="status"
            className="mt-8 max-w-3xl border border-verified/40 bg-verified/10 px-4 py-3 text-sm leading-6 text-ink"
          >
            {statusMessage}
          </p>
        ) : null}

        {errorMessage ? (
          <p
            role="alert"
            className="mt-8 max-w-3xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm leading-6 text-ink"
          >
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="min-w-0 space-y-8">
            <GitHubImportCard suggestedUsername={suggestedGitHub} />

            <div className="border border-line bg-surface p-6 sm:p-8">
              <div className="border-b border-line pb-5">
                <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                  Profile details
                </p>
                <h2 className="mt-2 font-display text-2xl text-ink">Tell your work story</h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Keep the public version specific. Headlines and about sections work best when they
                  name the work, not just the ambition.
                </p>
              </div>
              <ProfileForm profile={profile} />
            </div>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24">
            <section
              aria-labelledby="visibility-heading"
              className="border border-line bg-surface p-6"
            >
              <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                Visibility
              </p>
              <h2 id="visibility-heading" className="mt-2 text-xl font-medium text-ink">
                {profile.is_public ? "Published" : "Draft"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                {profile.is_public && profile.handle
                  ? `Anyone with the link can view your profile at /${profile.handle}.`
                  : "Only you can see this profile. Publishing makes the public fields visible to anyone with the link."}
              </p>
              {publishedAt ? (
                <p className="mt-3 text-sm text-faint">Published {publishedAt}</p>
              ) : null}

              <div className="mt-5 flex flex-wrap gap-2">
                {profile.is_public ? (
                  <form action={unpublishProfile}>
                    <button
                      type="submit"
                      className="inline-flex min-h-10 items-center justify-center rounded-xs border border-accent/50 px-4 py-2 text-sm font-medium text-accent transition-colors hover:bg-accent/10"
                    >
                      Unpublish
                    </button>
                  </form>
                ) : (
                  <form action={publishProfile}>
                    <button
                      type="submit"
                      disabled={!canPublish}
                      className="inline-flex min-h-10 items-center justify-center rounded-xs bg-accent px-4 py-2 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Publish profile
                    </button>
                  </form>
                )}
              </div>

              {!profile.is_public && !canPublish ? (
                <p className="mt-4 border-t border-line pt-4 text-xs leading-5 text-muted">
                  Add a display name and claim a handle, save, then publish.
                </p>
              ) : null}

              {!profile.is_public && canPublish ? (
                <p className="mt-4 border-t border-line pt-4 text-xs leading-5 text-muted">
                  Publishing uses your saved profile. Save unsaved edits first.
                </p>
              ) : null}
            </section>

            <section className="border border-line bg-surface p-6">
              <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                Proof of work
              </p>
              <h2 className="mt-2 text-xl font-medium text-ink">Skills and achievements</h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                Add skills, link them to projects or achievements, and keep private evidence
                private.
              </p>
              <Link
                href="/candidate/evidence"
                className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                Manage evidence
              </Link>
            </section>

            <section className="border border-line bg-raised p-5">
              <p className="text-sm font-medium text-ink">A useful profile checklist</p>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-muted">
                <li>Claim a clean handle and add a specific headline.</li>
                <li>Write an about section that explains what you build.</li>
                <li>Connect at least one public project to a skill.</li>
                <li>Keep the work log current with real progress.</li>
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </section>
  );
}
