"use client";

import { useActionState } from "react";

import {
  completeRecruiterOnboarding,
  type RecruiterOnboardingFormState,
} from "@/app/onboarding/actions";
import type { OwnProfile } from "@/lib/profile/queries";
import {
  BIO_MAX_LENGTH,
  DISPLAY_NAME_MAX_LENGTH,
  HANDLE_MAX_LENGTH,
  HEADLINE_MAX_LENGTH,
  LOCATION_MAX_LENGTH,
} from "@/lib/validation/profile";
import { COMPANY_MAX_LENGTH, type RecruiterFieldErrors } from "@/lib/validation/recruiter";

const initialState: RecruiterOnboardingFormState = { status: "idle" };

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

export function RecruiterOnboardingForm({ profile }: { profile: OwnProfile }) {
  const [state, formAction, isPending] = useActionState(completeRecruiterOnboarding, initialState);

  const errors: RecruiterFieldErrors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-10 space-y-5">
      {state.message ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className="border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-ink"
        >
          {state.message}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="recruiter-handle" className={labelClass}>
            Handle <span className="text-accent">*</span>
          </label>
          <input
            id="recruiter-handle"
            name="handle"
            type="text"
            defaultValue={profile.handle ?? ""}
            maxLength={HANDLE_MAX_LENGTH}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            aria-invalid={Boolean(errors.handle)}
            aria-describedby={errors.handle ? "recruiter-handle-error" : "recruiter-handle-hint"}
            className={fieldClass}
            placeholder="your-name"
          />
          <p id="recruiter-handle-hint" className="mt-2 text-sm text-muted">
            Used to identify you in meetings. Lowercase letters, numbers, dots, hyphens or
            underscores.
          </p>
          <FieldError id="recruiter-handle-error" message={errors.handle} />
        </div>

        <div>
          <label htmlFor="recruiter-display-name" className={labelClass}>
            Display name <span className="text-accent">*</span>
          </label>
          <input
            id="recruiter-display-name"
            name="displayName"
            type="text"
            defaultValue={profile.display_name ?? ""}
            maxLength={DISPLAY_NAME_MAX_LENGTH}
            required
            aria-invalid={Boolean(errors.displayName)}
            aria-describedby={errors.displayName ? "recruiter-display-name-error" : undefined}
            className={fieldClass}
            placeholder="Ananya Rao"
          />
          <FieldError id="recruiter-display-name-error" message={errors.displayName} />
        </div>

        <div>
          <label htmlFor="recruiter-headline" className={labelClass}>
            Headline
          </label>
          <input
            id="recruiter-headline"
            name="headline"
            type="text"
            defaultValue={profile.headline ?? ""}
            maxLength={HEADLINE_MAX_LENGTH}
            aria-invalid={Boolean(errors.headline)}
            aria-describedby={errors.headline ? "recruiter-headline-error" : undefined}
            className={fieldClass}
            placeholder="Engineering lead hiring backend builders"
          />
          <FieldError id="recruiter-headline-error" message={errors.headline} />
        </div>

        <div>
          <label htmlFor="recruiter-company" className={labelClass}>
            Company
          </label>
          <input
            id="recruiter-company"
            name="company"
            type="text"
            defaultValue={profile.company ?? ""}
            maxLength={COMPANY_MAX_LENGTH}
            aria-invalid={Boolean(errors.company)}
            aria-describedby={errors.company ? "recruiter-company-error" : undefined}
            className={fieldClass}
            placeholder="Acme"
          />
          <FieldError id="recruiter-company-error" message={errors.company} />
        </div>

        <div>
          <label htmlFor="recruiter-location" className={labelClass}>
            Location
          </label>
          <input
            id="recruiter-location"
            name="location"
            type="text"
            defaultValue={profile.location ?? ""}
            maxLength={LOCATION_MAX_LENGTH}
            aria-invalid={Boolean(errors.location)}
            aria-describedby={errors.location ? "recruiter-location-error" : undefined}
            className={fieldClass}
            placeholder="Remote"
          />
          <FieldError id="recruiter-location-error" message={errors.location} />
        </div>

        <div>
          <label htmlFor="recruiter-website" className={labelClass}>
            Website
          </label>
          <input
            id="recruiter-website"
            name="websiteUrl"
            type="url"
            defaultValue={profile.website_url ?? ""}
            inputMode="url"
            aria-invalid={Boolean(errors.websiteUrl)}
            aria-describedby="recruiter-website-hint"
            className={fieldClass}
            placeholder="https://example.com"
          />
          <p id="recruiter-website-hint" className="mt-2 text-sm text-muted">
            Must start with https://.
          </p>
          <FieldError id="recruiter-website-error" message={errors.websiteUrl} />
        </div>
      </div>

      <div>
        <label htmlFor="recruiter-avatar" className={labelClass}>
          Profile image URL
        </label>
        <input
          id="recruiter-avatar"
          name="avatarUrl"
          type="url"
          defaultValue={profile.avatar_url ?? ""}
          inputMode="url"
          aria-invalid={Boolean(errors.avatarUrl)}
          aria-describedby="recruiter-avatar-hint"
          className={fieldClass}
          placeholder="https://example.com/avatar.png"
        />
        <p id="recruiter-avatar-hint" className="mt-2 text-sm text-muted">
          Optional https:// image URL.
        </p>
        <FieldError id="recruiter-avatar-error" message={errors.avatarUrl} />
      </div>

      <div>
        <label htmlFor="recruiter-bio" className={labelClass}>
          About you
        </label>
        <textarea
          id="recruiter-bio"
          name="bio"
          defaultValue={profile.bio ?? ""}
          rows={6}
          maxLength={BIO_MAX_LENGTH}
          aria-invalid={Boolean(errors.bio)}
          aria-describedby="recruiter-bio-hint"
          className={fieldClass}
          placeholder="What you hire for, how you evaluate work, and what candidates can expect."
        />
        <p id="recruiter-bio-hint" className="mt-2 text-sm text-muted">
          Recruiters are never shown in candidate discovery. Your profile is only visible to you and
          the candidates you contact.
        </p>
        <FieldError id="recruiter-bio-error" message={errors.bio} />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-11 items-center justify-center rounded-xs border border-accent bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent/90 disabled:opacity-60"
      >
        {isPending ? "Saving…" : "Finish recruiter setup"}
      </button>
    </form>
  );
}
