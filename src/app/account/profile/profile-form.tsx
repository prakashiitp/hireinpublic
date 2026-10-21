"use client";

import { useActionState, useState } from "react";

import { saveProfile, type ProfileFormState } from "@/app/account/profile/actions";
import type { OwnProfile } from "@/lib/profile/queries";
import { availabilityLabels, careerTrackLabels } from "@/lib/profile/format";
import {
  AVAILABILITY_STATUSES,
  BIO_MAX_LENGTH,
  CAREER_TRACKS,
  DISPLAY_NAME_MAX_LENGTH,
  HANDLE_MAX_LENGTH,
  HEADLINE_MAX_LENGTH,
  LOCATION_MAX_LENGTH,
  WEBSITE_URL_MAX_LENGTH,
  type ProfileInput,
} from "@/lib/validation/profile";

const initialState: ProfileFormState = { status: "idle" };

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

export function ProfileForm({ profile }: { profile: OwnProfile }) {
  const [state, formAction, isPending] = useActionState(saveProfile, initialState);
  const [values, setValues] = useState<ProfileInput>({
    handle: profile.handle ?? "",
    displayName: profile.display_name ?? "",
    headline: profile.headline ?? "",
    bio: profile.bio ?? "",
    location: profile.location ?? "",
    websiteUrl: profile.website_url ?? "",
    primaryTrack: profile.primary_track ?? "",
    availability: profile.availability ?? "",
  });

  function update<K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form action={formAction} className="mt-10 space-y-8">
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
          <label htmlFor="handle" className={labelClass}>
            Handle
          </label>
          <input
            id="handle"
            name="handle"
            type="text"
            value={values.handle}
            onChange={(event) => update("handle", event.target.value)}
            maxLength={HANDLE_MAX_LENGTH}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={Boolean(state.fieldErrors?.handle)}
            aria-describedby={state.fieldErrors?.handle ? "handle-error" : "handle-hint"}
            className={fieldClass}
            placeholder="ananya-rao"
          />
          <p id="handle-hint" className="mt-2 text-sm text-muted">
            Lowercase letters, numbers, dots, hyphens or underscores. 3–30 characters.
          </p>
          <FieldError id="handle-error" message={state.fieldErrors?.handle} />
        </div>

        <div>
          <label htmlFor="displayName" className={labelClass}>
            Display name <span className="text-accent">*</span>
          </label>
          <input
            id="displayName"
            name="displayName"
            type="text"
            value={values.displayName}
            onChange={(event) => update("displayName", event.target.value)}
            maxLength={DISPLAY_NAME_MAX_LENGTH}
            required
            aria-invalid={Boolean(state.fieldErrors?.displayName)}
            aria-describedby={state.fieldErrors?.displayName ? "displayName-error" : undefined}
            className={fieldClass}
            placeholder="Ananya Rao"
          />
          <FieldError id="displayName-error" message={state.fieldErrors?.displayName} />
        </div>
      </div>

      <div>
        <label htmlFor="headline" className={labelClass}>
          Headline
        </label>
        <input
          id="headline"
          name="headline"
          type="text"
          value={values.headline}
          onChange={(event) => update("headline", event.target.value)}
          maxLength={HEADLINE_MAX_LENGTH}
          aria-invalid={Boolean(state.fieldErrors?.headline)}
          aria-describedby={state.fieldErrors?.headline ? "headline-error" : "headline-hint"}
          className={fieldClass}
          placeholder="Early-career software engineer building useful tools"
        />
        <p id="headline-hint" className="mt-2 text-sm text-muted">
          One line. Up to {HEADLINE_MAX_LENGTH} characters.
        </p>
        <FieldError id="headline-error" message={state.fieldErrors?.headline} />
      </div>

      <div>
        <label htmlFor="bio" className={labelClass}>
          About
        </label>
        <textarea
          id="bio"
          name="bio"
          rows={8}
          value={values.bio}
          onChange={(event) => update("bio", event.target.value)}
          maxLength={BIO_MAX_LENGTH}
          aria-invalid={Boolean(state.fieldErrors?.bio)}
          aria-describedby={state.fieldErrors?.bio ? "bio-error" : "bio-hint"}
          className={fieldClass}
          placeholder="What are you working on, what are you learning, and what kind of work do you want to do?"
        />
        <p id="bio-hint" className="mt-2 text-sm text-muted">
          Plain text, up to {BIO_MAX_LENGTH} characters and 12 line breaks.
        </p>
        <FieldError id="bio-error" message={state.fieldErrors?.bio} />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="location" className={labelClass}>
            Location
          </label>
          <input
            id="location"
            name="location"
            type="text"
            value={values.location}
            onChange={(event) => update("location", event.target.value)}
            maxLength={LOCATION_MAX_LENGTH}
            aria-invalid={Boolean(state.fieldErrors?.location)}
            aria-describedby={state.fieldErrors?.location ? "location-error" : undefined}
            className={fieldClass}
            placeholder="Bengaluru, India"
          />
          <FieldError id="location-error" message={state.fieldErrors?.location} />
        </div>

        <div>
          <label htmlFor="websiteUrl" className={labelClass}>
            Website
          </label>
          <input
            id="websiteUrl"
            name="websiteUrl"
            type="url"
            value={values.websiteUrl}
            onChange={(event) => update("websiteUrl", event.target.value)}
            maxLength={WEBSITE_URL_MAX_LENGTH}
            aria-invalid={Boolean(state.fieldErrors?.websiteUrl)}
            aria-describedby={
              state.fieldErrors?.websiteUrl ? "websiteUrl-error" : "websiteUrl-hint"
            }
            className={fieldClass}
            placeholder="https://example.com"
          />
          <p id="websiteUrl-hint" className="mt-2 text-sm text-muted">
            Must start with https://.
          </p>
          <FieldError id="websiteUrl-error" message={state.fieldErrors?.websiteUrl} />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="primaryTrack" className={labelClass}>
            Primary track
          </label>
          <select
            id="primaryTrack"
            name="primaryTrack"
            value={values.primaryTrack}
            onChange={(event) => update("primaryTrack", event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.primaryTrack)}
            aria-describedby={state.fieldErrors?.primaryTrack ? "primaryTrack-error" : undefined}
            className={fieldClass}
          >
            <option value="">Choose a track</option>
            {CAREER_TRACKS.map((track) => (
              <option key={track} value={track}>
                {careerTrackLabels[track]}
              </option>
            ))}
          </select>
          <FieldError id="primaryTrack-error" message={state.fieldErrors?.primaryTrack} />
        </div>

        <div>
          <label htmlFor="availability" className={labelClass}>
            Availability
          </label>
          <select
            id="availability"
            name="availability"
            value={values.availability}
            onChange={(event) => update("availability", event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.availability)}
            aria-describedby={state.fieldErrors?.availability ? "availability-error" : undefined}
            className={fieldClass}
          >
            <option value="">Not specified</option>
            {AVAILABILITY_STATUSES.map((status) => (
              <option key={status} value={status}>
                {availabilityLabels[status]}
              </option>
            ))}
          </select>
          <FieldError id="availability-error" message={state.fieldErrors?.availability} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Saving…" : "Save changes"}
        </button>
        <p className="text-sm text-muted">
          Saving changes does not publish or unpublish your profile.
        </p>
      </div>
    </form>
  );
}
