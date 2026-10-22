"use client";

import { useActionState } from "react";

import { signInWithEmail, type AuthFormState } from "@/app/auth/actions";

const initialState: AuthFormState = { status: "idle" };

const fieldClass =
  "mt-2 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-faint focus:border-accent disabled:opacity-60";

const labelClass = "block text-sm font-medium text-ink";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} className="mt-2 text-sm text-accent">
      {message}
    </p>
  );
}

export function SignInForm({ next }: { next: string }) {
  const [state, formAction, isPending] = useActionState(signInWithEmail, initialState);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="next" value={next} />

      {state.status === "error" && state.message ? (
        <p
          role="alert"
          className="border border-accent/40 bg-accent/10 px-4 py-3 text-sm leading-6 text-ink"
        >
          {state.message}
        </p>
      ) : null}

      <div>
        <label htmlFor="sign-in-email" className={labelClass}>
          Email
        </label>
        <input
          id="sign-in-email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state.values?.email}
          inputMode="email"
          required
          maxLength={254}
          aria-invalid={Boolean(state.fieldErrors?.email)}
          aria-describedby={state.fieldErrors?.email ? "sign-in-email-error" : undefined}
          className={fieldClass}
          placeholder="you@example.com"
        />
        <FieldError id="sign-in-email-error" message={state.fieldErrors?.email} />
      </div>

      <div>
        <label htmlFor="sign-in-password" className={labelClass}>
          Password
        </label>
        <input
          id="sign-in-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={72}
          aria-invalid={Boolean(state.fieldErrors?.password)}
          aria-describedby={state.fieldErrors?.password ? "sign-in-password-error" : undefined}
          className={fieldClass}
          placeholder="Your password"
        />
        <FieldError id="sign-in-password-error" message={state.fieldErrors?.password} />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Signing in…" : "Sign in with email"}
      </button>
    </form>
  );
}
