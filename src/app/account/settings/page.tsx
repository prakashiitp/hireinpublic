import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DeleteAccountForm } from "@/components/account/delete-account-form";
import { Eyebrow } from "@/components/ui/eyebrow";
import { getOwnProfile } from "@/lib/profile/queries";
import { createClient } from "@/lib/supabase/server";
import { expectedDeletionConfirmation } from "@/lib/validation/account";

export const metadata: Metadata = {
  title: "Account settings — HireInPublic",
  robots: { index: false, follow: false },
};

const deletionScope = [
  "Your sign-in account and every active session",
  "Your profile, handle, avatar link and public record",
  "Projects, tasks and the public work log",
  "Skills, achievements and linked evidence",
  "Your private shortlist and the notes in it",
  "Meeting requests you sent, received or confirmed",
];

export default async function AccountSettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const profile = await getOwnProfile();
  const handle = profile?.handle ?? null;
  const expected = expectedDeletionConfirmation(handle);

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="max-w-3xl">
          <Eyebrow>Account settings</Eyebrow>

          <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
            Account settings
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-7 text-muted sm:text-base">
            Manage the account behind your public record. Signing out and deleting your data live
            here; everything else is managed from the account hub.
          </p>

          <dl className="mt-8 grid gap-4 border border-line bg-surface p-5 sm:grid-cols-2 sm:p-6">
            <div>
              <dt className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                Signed in as
              </dt>
              <dd className="mt-1 text-sm break-words text-ink">
                {user.email ?? "GitHub account"}
              </dd>
            </div>

            <div>
              <dt className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                Public handle
              </dt>
              <dd className="mt-1 text-sm text-ink">
                {handle ? `@${handle}` : "No handle yet. Finish onboarding to claim one."}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/account"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to account
            </Link>

            {handle && profile?.is_public ? (
              <Link
                href={`/${handle}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                View public profile
              </Link>
            ) : null}
          </div>

          <section className="mt-12 border border-accent/40 bg-surface p-6 sm:p-8">
            <p className="font-mono text-[10px] tracking-[0.14em] text-accent uppercase">
              Danger zone
            </p>

            <h2 className="mt-3 font-display text-2xl text-ink sm:text-3xl">Delete account</h2>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-muted">
              This permanently deletes your HireInPublic account and everything attached to it. It
              also removes shortlist entries and meeting requests that other people made about you,
              because those records point at your profile. No other account is changed.
            </p>

            <ul className="mt-5 grid gap-2 text-sm leading-6 text-muted sm:grid-cols-2">
              {deletionScope.map((item) => (
                <li key={item} className="flex gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-2 size-1 shrink-0 rounded-full bg-accent"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <p className="mt-5 border-t border-line pt-4 text-sm leading-6 text-ink">
              There is no grace period and no restore. Once you confirm, the account is gone.
            </p>

            <DeleteAccountForm expected={expected} />
          </section>

          <p className="mt-10 border-t border-line pt-5 text-xs leading-6 text-faint">
            Deleting your account does not delete evidence you published outside HireInPublic, such
            as repositories or live demos. Avatars and project links are external URLs, so there are
            no hosted files to clean up. If you only want to disappear from discovery, unpublish
            your profile from the account hub instead.
          </p>
        </div>
      </div>
    </section>
  );
}
