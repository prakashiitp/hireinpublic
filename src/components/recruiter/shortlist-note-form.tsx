"use client";

import { useActionState } from "react";

import { saveShortlistNote, type ShortlistFormState } from "@/app/recruiter/shortlist/actions";
import { SHORTLIST_NOTE_MAX_LENGTH } from "@/lib/validation/shortlist";

const initialState: ShortlistFormState = { status: "idle" };

/**
 * The private note editor. The note belongs to the recruiter only: it is never
 * rendered on the public profile and never influences candidate ranking.
 */
export function ShortlistNoteForm({ handle, note }: { handle: string; note: string | null }) {
  const [state, formAction, isPending] = useActionState(saveShortlistNote, initialState);
  const fieldId = `shortlist-note-${handle}`;

  return (
    <form action={formAction} className="mt-4 border-t border-line pt-4">
      <input type="hidden" name="handle" value={handle} />

      <label
        htmlFor={fieldId}
        className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
      >
        Private note
      </label>

      <textarea
        id={fieldId}
        name="note"
        rows={3}
        defaultValue={note ?? ""}
        maxLength={SHORTLIST_NOTE_MAX_LENGTH}
        placeholder="Why this candidate is worth a call, what to ask, next steps…"
        className="mt-2 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent"
      />

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Saving…" : "Save note"}
        </button>

        <p className="text-xs leading-5 text-faint">
          Only you can see this note. It never affects how candidates rank.
        </p>
      </div>

      {state.message ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={
            state.status === "error"
              ? "mt-3 border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-ink"
              : "mt-3 border border-verified/40 bg-verified/10 px-3 py-2 text-sm text-ink"
          }
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
