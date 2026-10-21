import { Bookmark } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { removeFromShortlist } from "@/app/account/shortlist/actions";
import { ShortlistNoteForm } from "@/components/recruiter/shortlist-note-form";
import { Eyebrow } from "@/components/ui/eyebrow";
import { formatExperienceLevel, formatTrack, formatWorkModes } from "@/lib/profile/format";
import { getCandidateSummaries, getShortlist } from "@/lib/profile/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Your shortlist — HireInPublic",
  robots: { index: false, follow: false },
};

const errorMessages: Record<string, string> = {
  invalid: "That candidate could not be identified. Try again from their profile.",
  remove: "That candidate could not be removed from your shortlist. Please try again.",
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ShortlistPage({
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

  const [entries, parameters] = await Promise.all([getShortlist(), searchParams]);
  const summaries = await getCandidateSummaries(entries.map((entry) => entry.candidateHandle));
  const errorMessage = errorMessages[first(parameters.error) ?? ""];
  const withNotes = entries.filter((entry) => entry.note).length;

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-3xl">
            <Eyebrow>For recruiters</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Your shortlist
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              Candidates you saved while browsing public work records. Notes are private to your
              account — the candidate can never read them, and they never affect how anyone ranks.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/candidates"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Find candidates
            </Link>
            <Link
              href="/account"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to account
            </Link>
          </div>
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="mt-8 max-w-3xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-ink"
          >
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-medium text-ink">Saved candidates</h2>
          <span className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
            {entries.length} {entries.length === 1 ? "candidate" : "candidates"} · {withNotes} with
            notes
          </span>
        </div>

        {entries.length === 0 ? (
          <div className="mt-5 border border-line bg-surface p-8 sm:p-10">
            <div className="flex items-center gap-3">
              <Bookmark aria-hidden="true" className="size-5 text-faint" />
              <h3 className="font-display text-2xl text-ink">Nothing saved yet</h3>
            </div>
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted">
              Open any public work record from discovery and choose{" "}
              <span className="text-ink">Save to shortlist</span> to keep it here with your own
              private notes.
            </p>
            <Link
              href="/candidates"
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
            >
              Find candidates
            </Link>
          </div>
        ) : (
          <ul className="mt-5 space-y-4">
            {entries.map((entry) => {
              const summary = summaries.get(entry.candidateHandle) ?? null;
              const name = summary?.display_name ?? `@${entry.candidateHandle}`;
              const track = formatTrack(summary?.primary_track ?? null);
              const level = formatExperienceLevel(summary?.experience_level ?? null);
              const workModes = formatWorkModes(summary?.work_modes ?? []);
              const meta = [track, level, workModes].filter(Boolean).join(" · ");

              return (
                <li key={entry.id} className="border border-line bg-surface p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="font-display text-2xl leading-snug text-ink">
                        {summary ? (
                          <Link
                            href={`/${entry.candidateHandle}`}
                            className="underline-offset-4 transition-colors hover:text-accent hover:underline"
                          >
                            {name}
                          </Link>
                        ) : (
                          name
                        )}
                      </h3>
                      <p className="mt-1 font-mono text-[10px] tracking-[0.1em] text-faint">
                        @{entry.candidateHandle}
                      </p>
                      {summary?.headline ? (
                        <p className="mt-2 text-sm leading-6 text-muted">{summary.headline}</p>
                      ) : null}
                      <p className="mt-2 text-xs text-muted">
                        {meta || "No track or level set"}
                        {summary ? ` · ${summary.evidence_score} evidence items` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {summary ? (
                        <Link
                          href={`/${entry.candidateHandle}`}
                          className="inline-flex min-h-9 items-center justify-center rounded-xs border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                        >
                          Open profile
                        </Link>
                      ) : null}

                      <form action={removeFromShortlist}>
                        <input type="hidden" name="handle" value={entry.candidateHandle} />
                        <input type="hidden" name="returnTo" value="/account/shortlist" />
                        <button
                          type="submit"
                          className="inline-flex min-h-9 items-center justify-center rounded-xs border border-accent/50 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/10"
                        >
                          Remove
                        </button>
                      </form>
                    </div>
                  </div>

                  {!summary ? (
                    <p className="mt-4 border border-line-strong bg-raised px-4 py-3 text-sm text-muted">
                      This profile is no longer public. Your note is kept, but the work record is
                      not visible right now.
                    </p>
                  ) : null}

                  <ShortlistNoteForm handle={entry.candidateHandle} note={entry.note} />
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-10 max-w-3xl border-t border-line pt-5 text-xs leading-6 text-faint">
          Your shortlist and its notes are stored privately against your account. They are never
          shown on a candidate&apos;s profile and never feed into rankings.
        </p>
      </div>
    </section>
  );
}
