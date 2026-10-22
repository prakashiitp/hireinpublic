"use client";

import { useActionState } from "react";

import { deleteAccount, type DeleteAccountState } from "@/app/account/settings/actions";

const initialState: DeleteAccountState = { status: "idle" };

/**
 * The final confirmation. Both the typed phrase and the acknowledgement are
 * re-checked in the server action, so removing the `required` attributes or
 * posting the form by hand does not help.
 */
export function DeleteAccountForm({ expected }: { expected: string }) {
  const [state, formAction, isPending] = useActionState(deleteAccount, initialState);
  const fieldId = "delete-account-confirmation";

  return (
    <form action={formAction} className="mt-6 space-y-5">
      <div>
        <label
          htmlFor={fieldId}
          className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
        >
          Type {expected} to confirm
        </label>
        <input
          id={fieldId}
          name="confirmation"
          type="text"
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={expected}
          className="mt-2 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent"
        />
      </div>

      <label className="flex cursor-pointer items-start gap-3 border border-line bg-surface p-4 text-sm leading-6 text-muted">
        <input
          type="checkbox"
          name="acknowledged"
          required
          className="mt-1 size-4 shrink-0 accent-[var(--color-accent)]"
        />
        <span>
          I understand that deleting my account permanently removes my profile and all of my data,
          that it cannot be undone, and that there is no recovery period.
        </span>
      </label>

      {state.status === "error" && state.message ? (
        <p role="alert" className="border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-ink">
          {state.message}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Deleting…" : "Delete my account permanently"}
        </button>

        <p className="text-xs leading-5 text-faint">
          You will be signed out on every device immediately after this.
        </p>
      </div>
    </form>
  );
}
