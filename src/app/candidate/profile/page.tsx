import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { publishProfile, unpublishProfile } from "@/app/candidate/profile/actions";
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
};

const errorMessages: Record<string, string> = {
  missing: "We could not load your profile row. Sign out and sign in again.",
  publish: "Your profile could not be published. Check your details and try again.",
  "publish-required": "Add a display name and claim a handle before publishing.",
  unpublish: "Your profile could not be unpublished. Please try again.",
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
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
    redirect("/sign-in");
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

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <Eyebrow>Candidate profile</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Edit your profile
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              This is the information recruiters will see when your profile is published. Save your
              changes first, then choose whether the profile is public.
            </p>
          </div>

          <Link
            href="/candidate"
            className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
          >
            Back to account
          </Link>
        </div>

        {statusMessage ? (
          <p
            role="status"
            className="mt-8 max-w-3xl border border-verified/40 bg-verified/10 px-4 py-3 text-sm text-ink"
          >
            {statusMessage}
          </p>
        ) : null}

        {errorMessage ? (
          <p
            role="alert"
            className="mt-8 max-w-3xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-ink"
          >
            {errorMessage}
          </p>
        ) : null}

        <div className="max-w-3xl">
          <ProfileForm profile={profile} />

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border border-line bg-raised px-5 py-4">
            <div>
              <p className="text-sm font-medium text-ink">Skills and achievements</p>
              <p className="mt-1 text-sm leading-6 text-muted">
                Add skills, link them to projects or achievements, and control what appears
                publicly.
              </p>
            </div>
            <Link
              href="/candidate/evidence"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Manage evidence
            </Link>
          </div>

          <section
            aria-labelledby="visibility-heading"
            className="mt-12 border border-line bg-surface p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div>
                <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                  Visibility
                </p>
                <h2 id="visibility-heading" className="mt-2 text-xl font-medium text-ink">
                  {profile.is_public ? "Published" : "Draft"}
                </h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-muted">
                  {profile.is_public && profile.handle
                    ? `Anyone with the link can view your profile at /${profile.handle}.`
                    : "Only you can see this profile. Publishing makes the public fields visible to anyone with the link."}
                </p>
                {publishedAt ? (
                  <p className="mt-3 text-sm text-faint">Published {publishedAt}</p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {profile.is_public && profile.handle ? (
                  <Link
                    href={`/${profile.handle}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    View public profile
                  </Link>
                ) : null}

                {profile.is_public ? (
                  <form action={unpublishProfile}>
                    <button
                      type="submit"
                      className="inline-flex min-h-11 items-center justify-center rounded-xs border border-accent/50 px-5 py-3 text-sm font-medium text-accent transition-colors hover:bg-accent/10"
                    >
                      Unpublish
                    </button>
                  </form>
                ) : (
                  <form action={publishProfile}>
                    <button
                      type="submit"
                      disabled={!canPublish}
                      className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Publish profile
                    </button>
                  </form>
                )}
              </div>
            </div>

            {!profile.is_public && !canPublish ? (
              <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
                Add a display name and claim a handle above, save your changes, then publish.
              </p>
            ) : null}

            {!profile.is_public && canPublish ? (
              <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
                Publishing uses your saved profile. If you have unsaved edits, save them first.
              </p>
            ) : null}
          </section>
        </div>
      </div>
    </section>
  );
}
