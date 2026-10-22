import Link from "next/link";

import { addToShortlist, removeFromShortlist } from "@/app/recruiter/shortlist/actions";
import { ShortlistNoteForm } from "@/components/recruiter/shortlist-note-form";
import type { ShortlistEntry } from "@/lib/profile/queries";

/**
 * Recruiter-only control on a public profile. Signed-out visitors get a prompt;
 * signed-in users can save the candidate and keep a note that only they see.
 */
export function ShortlistPanel({
  handle,
  displayName,
  signedIn,
  entry,
}: {
  handle: string;
  displayName: string;
  signedIn: boolean;
  entry: ShortlistEntry | null;
}) {
  if (!signedIn) {
    return (
      <aside className="mt-10 border border-line bg-surface p-5 sm:p-6">
        <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
          For recruiters
        </p>
        <p className="mt-3 max-w-lg text-sm leading-7 text-muted">
          <Link
            href="/sign-in"
            className="text-ink underline-offset-4 transition-colors hover:text-accent hover:underline"
          >
            Sign in
          </Link>{" "}
          to save {displayName} to a private shortlist and keep notes only you can see. Notes are
          never shown to candidates and never affect ranking.
        </p>
      </aside>
    );
  }

  return (
    <aside className="mt-10 border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
            Your shortlist
          </p>
          <p className="mt-3 max-w-lg text-sm leading-7 text-muted">
            {entry
              ? `${displayName} is saved to your shortlist.`
              : `Save ${displayName} to your private shortlist to come back to later.`}
          </p>
        </div>

        {entry ? (
          <form action={removeFromShortlist}>
            <input type="hidden" name="handle" value={handle} />
            <input type="hidden" name="returnTo" value={`/${handle}`} />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-accent/50 px-4 py-2 text-sm font-medium text-accent transition-colors hover:bg-accent/10"
            >
              Remove from shortlist
            </button>
          </form>
        ) : (
          <form action={addToShortlist}>
            <input type="hidden" name="handle" value={handle} />
            <input type="hidden" name="returnTo" value={`/${handle}`} />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-4 py-2 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft"
            >
              Save to shortlist
            </button>
          </form>
        )}
      </div>

      {entry ? <ShortlistNoteForm handle={handle} note={entry.note} /> : null}
    </aside>
  );
}
