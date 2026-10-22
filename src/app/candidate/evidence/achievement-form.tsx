"use client";

import { useActionState, useEffect, useRef } from "react";

import { saveAchievement, type AchievementFormState } from "@/app/candidate/evidence/actions";
import {
  ACHIEVEMENT_DESCRIPTION_MAX_LENGTH,
  ACHIEVEMENT_DESCRIPTION_MAX_NEWLINES,
  ACHIEVEMENT_ISSUER_MAX_LENGTH,
  ACHIEVEMENT_TITLE_MAX_LENGTH,
} from "@/lib/validation/evidence";
import { WEBSITE_URL_MAX_LENGTH } from "@/lib/validation/profile";

const initialState: AchievementFormState = { status: "idle" };

const fieldClass =
  "mt-2 w-full rounded-xs border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-faint focus:border-accent disabled:opacity-60";

const labelClass = "block text-sm font-medium text-ink";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} className="mt-2 text-sm text-accent">
      {message}
    </p>
  );
}

export function AchievementForm() {
  const [state, formAction, isPending] = useActionState(saveAchievement, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
    }
  }, [state.status]);

  return (
    <form ref={formRef} action={formAction} className="space-y-5">
      {state.message ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={
            state.status === "error"
              ? "border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-ink"
              : "border border-verified/40 bg-verified/10 px-4 py-3 text-sm text-ink"
          }
        >
          {state.message}
        </p>
      ) : null}

      <div>
        <label htmlFor="achievement-title" className={labelClass}>
          Title <span className="text-accent">*</span>
        </label>
        <input
          id="achievement-title"
          name="title"
          type="text"
          maxLength={ACHIEVEMENT_TITLE_MAX_LENGTH}
          required
          aria-invalid={Boolean(state.fieldErrors?.title)}
          aria-describedby={
            state.fieldErrors?.title ? "achievement-title-error" : "achievement-title-hint"
          }
          className={fieldClass}
          placeholder="Won the campus hackathon"
        />
        <p id="achievement-title-hint" className="mt-2 text-sm text-muted">
          A short, specific title up to {ACHIEVEMENT_TITLE_MAX_LENGTH} characters.
        </p>
        <FieldError id="achievement-title-error" message={state.fieldErrors?.title} />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="achievement-issuer" className={labelClass}>
            Issuer
          </label>
          <input
            id="achievement-issuer"
            name="issuer"
            type="text"
            maxLength={ACHIEVEMENT_ISSUER_MAX_LENGTH}
            aria-invalid={Boolean(state.fieldErrors?.issuer)}
            aria-describedby={state.fieldErrors?.issuer ? "achievement-issuer-error" : undefined}
            className={fieldClass}
            placeholder="University or organisation"
          />
          <FieldError id="achievement-issuer-error" message={state.fieldErrors?.issuer} />
        </div>

        <div>
          <label htmlFor="achievement-date" className={labelClass}>
            Date
          </label>
          <input
            id="achievement-date"
            name="issuedOn"
            type="date"
            min="1900-01-01"
            max="2100-12-31"
            aria-invalid={Boolean(state.fieldErrors?.issuedOn)}
            aria-describedby={state.fieldErrors?.issuedOn ? "achievement-date-error" : undefined}
            className={fieldClass}
          />
          <FieldError id="achievement-date-error" message={state.fieldErrors?.issuedOn} />
        </div>
      </div>

      <div>
        <label htmlFor="achievement-url" className={labelClass}>
          Evidence URL
        </label>
        <input
          id="achievement-url"
          name="url"
          type="url"
          maxLength={WEBSITE_URL_MAX_LENGTH}
          aria-invalid={Boolean(state.fieldErrors?.url)}
          aria-describedby={
            state.fieldErrors?.url ? "achievement-url-error" : "achievement-url-hint"
          }
          className={fieldClass}
          placeholder="https://example.com/certificate"
        />
        <p id="achievement-url-hint" className="mt-2 text-sm text-muted">
          Optional. Link a certificate, announcement or other public proof. Must start with
          https://.
        </p>
        <FieldError id="achievement-url-error" message={state.fieldErrors?.url} />
      </div>

      <div>
        <label htmlFor="achievement-description" className={labelClass}>
          Description
        </label>
        <textarea
          id="achievement-description"
          name="description"
          rows={4}
          maxLength={ACHIEVEMENT_DESCRIPTION_MAX_LENGTH}
          aria-invalid={Boolean(state.fieldErrors?.description)}
          aria-describedby={
            state.fieldErrors?.description
              ? "achievement-description-error"
              : "achievement-description-hint"
          }
          className={fieldClass}
          placeholder="What did you do, and why does it matter?"
        />
        <p id="achievement-description-hint" className="mt-2 text-sm text-muted">
          Plain text, up to {ACHIEVEMENT_DESCRIPTION_MAX_LENGTH} characters and{" "}
          {ACHIEVEMENT_DESCRIPTION_MAX_NEWLINES} line breaks.
        </p>
        <FieldError id="achievement-description-error" message={state.fieldErrors?.description} />
      </div>

      <label
        htmlFor="achievement-public"
        className="flex cursor-pointer items-start gap-3 border border-line bg-surface p-4"
      >
        <input
          id="achievement-public"
          name="isPublic"
          type="checkbox"
          defaultChecked
          className="mt-1 size-4 accent-[var(--color-accent)]"
        />
        <span>
          <span className="block text-sm font-medium text-ink">Show on my public profile</span>
          <span className="mt-1 block text-sm leading-6 text-muted">
            The achievement appears only while your profile itself is published.
          </span>
        </span>
      </label>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Adding…" : "Add achievement"}
      </button>
    </form>
  );
}
