"use client";

import { useActionState } from "react";
import { MailCheck } from "lucide-react";

import { signUpWithEmail, type AuthFormState } from "@/app/auth/actions";
import type { UserRole } from "@/lib/supabase/database.types";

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

export function SignUpForm({ role }: { role: UserRole }) {
  const [state, formAction, isPending] = useActionState(signUpWithEmail, initialState);

  if (state.status === "success" && state.message) {
    return (
      <div role="status" className="border border-verified/40 bg-verified/10 p-5">
        <MailCheck aria-hidden="true" className="size-6 text-verified" />
        <h2 className="mt-3 font-display text-2xl text-ink">Check your inbox</h2>
        <p className="mt-2 text-sm leading-6 text-muted">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="role" value={role} />

      {state.status === "error" && state.message ? (
        <p
          role="alert"
          className="border border-accent/40 bg-accent/10 px-4 py-3 text-sm leading-6 text-ink"
        >
          {state.message}
        </p>
      ) : null}

      <div>
        <label htmlFor="sign-up-name" className={labelClass}>
          Full name
        </label>
        <input
          id="sign-up-name"
          name="displayName"
          type="text"
          autoComplete="name"
          defaultValue={state.values?.displayName}
          required
          maxLength={80}
          aria-invalid={Boolean(state.fieldErrors?.displayName)}
          aria-describedby={state.fieldErrors?.displayName ? "sign-up-name-error" : undefined}
          className={fieldClass}
          placeholder="Your name"
        />
        <FieldError id="sign-up-name-error" message={state.fieldErrors?.displayName} />
      </div>

      <div>
        <label htmlFor="sign-up-email" className={labelClass}>
          Email
        </label>
        <input
          id="sign-up-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          defaultValue={state.values?.email}
          required
          maxLength={254}
          aria-invalid={Boolean(state.fieldErrors?.email)}
          aria-describedby={state.fieldErrors?.email ? "sign-up-email-error" : undefined}
          className={fieldClass}
          placeholder="you@example.com"
        />
        <FieldError id="sign-up-email-error" message={state.fieldErrors?.email} />
        {role === "recruiter" ? (
          <p className="mt-2 text-xs leading-5 text-faint">
            Hiring accounts always have an email/password sign-in. GitHub is never required.
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="sign-up-password" className={labelClass}>
          Password
        </label>
        <input
          id="sign-up-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          aria-invalid={Boolean(state.fieldErrors?.password)}
          aria-describedby={
            state.fieldErrors?.password ? "sign-up-password-error" : "sign-up-password-hint"
          }
          className={fieldClass}
          placeholder="At least 8 characters"
        />
        <p id="sign-up-password-hint" className="mt-2 text-xs leading-5 text-faint">
          Use at least 8 characters. A passphrase is easier to remember.
        </p>
        <FieldError id="sign-up-password-error" message={state.fieldErrors?.password} />
      </div>

      <div>
        <label htmlFor="sign-up-confirm-password" className={labelClass}>
          Confirm password
        </label>
        <input
          id="sign-up-confirm-password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
          aria-describedby={
            state.fieldErrors?.confirmPassword ? "sign-up-confirm-password-error" : undefined
          }
          className={fieldClass}
          placeholder="Repeat your password"
        />
        <FieldError
          id="sign-up-confirm-password-error"
          message={state.fieldErrors?.confirmPassword}
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending
          ? "Creating account…"
          : role === "recruiter"
            ? "Create hiring account"
            : "Create candidate account"}
      </button>
    </form>
  );
}
