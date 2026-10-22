"use client";

import { useActionState } from "react";

import {
  saveRecruiterProfile,
  type RecruiterProfileFormState,
} from "@/app/recruiter/profile/actions";
import type { OwnProfile } from "@/lib/profile/queries";
import {
  BIO_MAX_LENGTH,
  DISPLAY_NAME_MAX_LENGTH,
  HANDLE_MAX_LENGTH,
  HEADLINE_MAX_LENGTH,
  LOCATION_MAX_LENGTH,
} from "@/lib/validation/profile";
import { COMPANY_MAX_LENGTH, type RecruiterFieldErrors } from "@/lib/validation/recruiter";

const initialState: RecruiterProfileFormState = { status: "idle" };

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

export function RecruiterProfileForm({ profile }: { profile: OwnProfile }) {
  const [state, formAction, isPending] = useActionState(saveRecruiterProfile, initialState);
  const errors: RecruiterFieldErrors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-8 space-y-8">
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

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="recruiter-profile-handle" className={labelClass}>
            Handle <span className="text-accent">*</span>
          </label>
          <input
            id="recruiter-profile-handle"
            name="handle"
            type="text"
            defaultValue={profile.handle ?? ""}
            maxLength={HANDLE_MAX_LENGTH}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            aria-invalid={Boolean(errors.handle)}
            aria-describedby={errors.handle ? "recruiter-profile-handle-error" : undefined}
            className={fieldClass}
          />
          <FieldError id="recruiter-profile-handle-error" message={errors.handle} />
        </div>

        <div>
          <label htmlFor="recruiter-profile-display-name" className={labelClass}>
            Display name <span className="text-accent">*</span>
          </label>
          <input
            id="recruiter-profile-display-name"
            name="displayName"
            type="text"
            defaultValue={profile.display_name ?? ""}
            maxLength={DISPLAY_NAME_MAX_LENGTH}
            required
            aria-invalid={Boolean(errors.displayName)}
            aria-describedby={
              errors.displayName ? "recruiter-profile-display-name-error" : undefined
            }
            className={fieldClass}
          />
          <FieldError id="recruiter-profile-display-name-error" message={errors.displayName} />
        </div>

        <div>
          <label htmlFor="recruiter-profile-headline" className={labelClass}>
            Headline
          </label>
          <input
            id="recruiter-profile-headline"
            name="headline"
            type="text"
            defaultValue={profile.headline ?? ""}
            maxLength={HEADLINE_MAX_LENGTH}
            aria-invalid={Boolean(errors.headline)}
            aria-describedby={errors.headline ? "recruiter-profile-headline-error" : undefined}
            className={fieldClass}
          />
          <FieldError id="recruiter-profile-headline-error" message={errors.headline} />
        </div>

        <div>
          <label htmlFor="recruiter-profile-company" className={labelClass}>
            Company
          </label>
          <input
            id="recruiter-profile-company"
            name="company"
            type="text"
            defaultValue={profile.company ?? ""}
            maxLength={COMPANY_MAX_LENGTH}
            aria-invalid={Boolean(errors.company)}
            aria-describedby={errors.company ? "recruiter-profile-company-error" : undefined}
            className={fieldClass}
          />
          <FieldError id="recruiter-profile-company-error" message={errors.company} />
        </div>

        <div>
          <label htmlFor="recruiter-profile-location" className={labelClass}>
            Location
          </label>
          <input
            id="recruiter-profile-location"
            name="location"
            type="text"
            defaultValue={profile.location ?? ""}
            maxLength={LOCATION_MAX_LENGTH}
            aria-invalid={Boolean(errors.location)}
            aria-describedby={errors.location ? "recruiter-profile-location-error" : undefined}
            className={fieldClass}
          />
          <FieldError id="recruiter-profile-location-error" message={errors.location} />
        </div>

        <div>
          <label htmlFor="recruiter-profile-website" className={labelClass}>
            Website
          </label>
          <input
            id="recruiter-profile-website"
            name="websiteUrl"
            type="url"
            defaultValue={profile.website_url ?? ""}
            inputMode="url"
            aria-invalid={Boolean(errors.websiteUrl)}
            aria-describedby={errors.websiteUrl ? "recruiter-profile-website-error" : undefined}
            className={fieldClass}
            placeholder="https://example.com"
          />
          <FieldError id="recruiter-profile-website-error" message={errors.websiteUrl} />
        </div>
      </div>

      <div>
        <label htmlFor="recruiter-profile-avatar" className={labelClass}>
          Profile image URL
        </label>
        <input
          id="recruiter-profile-avatar"
          name="avatarUrl"
          type="url"
          defaultValue={profile.avatar_url ?? ""}
          inputMode="url"
          aria-invalid={Boolean(errors.avatarUrl)}
          aria-describedby={errors.avatarUrl ? "recruiter-profile-avatar-error" : undefined}
          className={fieldClass}
          placeholder="https://example.com/avatar.png"
        />
        <FieldError id="recruiter-profile-avatar-error" message={errors.avatarUrl} />
      </div>

      <div>
        <label htmlFor="recruiter-profile-bio" className={labelClass}>
          About you
        </label>
        <textarea
          id="recruiter-profile-bio"
          name="bio"
          defaultValue={profile.bio ?? ""}
          rows={6}
          maxLength={BIO_MAX_LENGTH}
          aria-invalid={Boolean(errors.bio)}
          aria-describedby={errors.bio ? "recruiter-profile-bio-error" : undefined}
          className={fieldClass}
        />
        <FieldError id="recruiter-profile-bio-error" message={errors.bio} />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:opacity-60"
      >
        {isPending ? "Saving…" : "Save recruiter profile"}
      </button>
    </form>
  );
}
