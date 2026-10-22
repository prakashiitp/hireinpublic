"use client";

import { useActionState, useState } from "react";

import { saveProfile, type ProfileFormState } from "@/app/candidate/profile/actions";
import type { OwnProfile } from "@/lib/profile/queries";
import {
  availabilityLabels,
  careerTrackLabels,
  experienceLevelLabels,
  getInitials,
  targetRoleLabels,
  workModeLabels,
} from "@/lib/profile/format";
import {
  AVAILABILITY_STATUSES,
  BIO_MAX_LENGTH,
  CAREER_TRACKS,
  DISPLAY_NAME_MAX_LENGTH,
  EXPERIENCE_LEVELS,
  HANDLE_MAX_LENGTH,
  HEADLINE_MAX_LENGTH,
  INTEREST_MAX_COUNT,
  INTEREST_MAX_LENGTH,
  LOCATION_MAX_LENGTH,
  TARGET_ROLES,
  TARGET_ROLE_MAX_COUNT,
  WEBSITE_URL_MAX_LENGTH,
  WORK_MODES,
  WORK_MODE_MAX_COUNT,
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
    avatarUrl: profile.avatar_url ?? "",
    primaryTrack: profile.primary_track ?? "",
    availability: profile.availability ?? "",
    targetRoles: profile.target_roles ?? [],
    interests: (profile.interests ?? []).join(", "),
    experienceLevel: profile.experience_level ?? "",
    workModes: profile.work_modes ?? [],
  });

  function update<K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function toggleTargetRole(role: string, checked: boolean) {
    setValues((current) => ({
      ...current,
      targetRoles: checked
        ? [...current.targetRoles.filter((value) => value !== role), role]
        : current.targetRoles.filter((value) => value !== role),
    }));
  }

  function toggleWorkMode(mode: string, checked: boolean) {
    setValues((current) => ({
      ...current,
      workModes: checked
        ? [...current.workModes.filter((value) => value !== mode), mode]
        : current.workModes.filter((value) => value !== mode),
    }));
  }

  return (
    <form action={formAction} className="mt-6 space-y-8">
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

      <div className="flex flex-wrap items-center gap-5 border border-line bg-raised p-5">
        {values.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- validated external https URL.
          <img
            src={values.avatarUrl}
            alt=""
            width={64}
            height={64}
            referrerPolicy="no-referrer"
            className="size-16 shrink-0 border border-line-strong object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-16 shrink-0 place-items-center border border-accent/40 bg-accent/10 font-display text-2xl text-accent"
          >
            {getInitials(values.displayName || profile.handle)}
          </span>
        )}
        <div className="min-w-0">
          <p className="font-mono text-[9px] tracking-[0.14em] text-faint uppercase">
            Profile preview
          </p>
          <p className="mt-1 truncate font-display text-2xl text-ink">
            {values.displayName || "Your name"}
          </p>
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted">
            {values.headline || "Add a headline that names the work you do."}
          </p>
        </div>
        <span className="ml-auto border border-line-strong px-2 py-1 font-mono text-[9px] tracking-[0.12em] text-muted uppercase">
          {values.handle ? `@${values.handle}` : "No handle"}
        </span>
      </div>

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
            placeholder="your-handle"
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
            placeholder="Your full name"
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

      <div>
        <label htmlFor="avatarUrl" className={labelClass}>
          Profile image URL
        </label>
        <input
          id="avatarUrl"
          name="avatarUrl"
          type="url"
          value={values.avatarUrl}
          onChange={(event) => update("avatarUrl", event.target.value)}
          maxLength={WEBSITE_URL_MAX_LENGTH}
          aria-invalid={Boolean(state.fieldErrors?.avatarUrl)}
          aria-describedby={state.fieldErrors?.avatarUrl ? "avatarUrl-error" : "avatarUrl-hint"}
          className={fieldClass}
          placeholder="https://example.com/avatar.jpg"
        />
        <p id="avatarUrl-hint" className="mt-2 text-sm text-muted">
          Optional. A hosted https:// image. Your initials are shown when this is empty.
        </p>
        <FieldError id="avatarUrl-error" message={state.fieldErrors?.avatarUrl} />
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

        <div>
          <label htmlFor="experienceLevel" className={labelClass}>
            Experience level
          </label>
          <select
            id="experienceLevel"
            name="experienceLevel"
            value={values.experienceLevel}
            onChange={(event) => update("experienceLevel", event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.experienceLevel)}
            aria-describedby={
              state.fieldErrors?.experienceLevel ? "experienceLevel-error" : undefined
            }
            className={fieldClass}
          >
            <option value="">Not specified</option>
            {EXPERIENCE_LEVELS.map((level) => (
              <option key={level} value={level}>
                {experienceLevelLabels[level]}
              </option>
            ))}
          </select>
          <FieldError id="experienceLevel-error" message={state.fieldErrors?.experienceLevel} />
        </div>
      </div>

      <fieldset
        aria-describedby={state.fieldErrors?.workModes ? "workModes-error" : "workModes-hint"}
      >
        <legend className={labelClass}>Work arrangements</legend>
        <p id="workModes-hint" className="mt-2 text-sm text-muted">
          What you are open to. Choose up to {WORK_MODE_MAX_COUNT}. Recruiters filter discovery by
          this.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {WORK_MODES.map((mode) => (
            <label
              key={mode}
              className="flex cursor-pointer items-center gap-3 border border-line bg-surface p-3 text-sm text-ink"
            >
              <input
                type="checkbox"
                name="workModes"
                value={mode}
                checked={values.workModes.includes(mode)}
                onChange={(event) => toggleWorkMode(mode, event.target.checked)}
                className="size-4 accent-[var(--color-accent)]"
              />
              <span>{workModeLabels[mode]}</span>
            </label>
          ))}
        </div>
        <FieldError id="workModes-error" message={state.fieldErrors?.workModes} />
      </fieldset>

      <fieldset
        aria-describedby={state.fieldErrors?.targetRoles ? "targetRoles-error" : "targetRoles-hint"}
      >
        <legend className={labelClass}>Target roles</legend>
        <p id="targetRoles-hint" className="mt-2 text-sm text-muted">
          Choose up to {TARGET_ROLE_MAX_COUNT} roles. These are more specific than your primary
          track.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {TARGET_ROLES.map((role) => (
            <label
              key={role}
              className="flex cursor-pointer items-start gap-3 border border-line bg-surface p-3 text-sm text-ink"
            >
              <input
                type="checkbox"
                name="targetRoles"
                value={role}
                checked={values.targetRoles.includes(role)}
                onChange={(event) => toggleTargetRole(role, event.target.checked)}
                className="mt-0.5 size-4 accent-[var(--color-accent)]"
              />
              <span>{targetRoleLabels[role]}</span>
            </label>
          ))}
        </div>
        <FieldError id="targetRoles-error" message={state.fieldErrors?.targetRoles} />
      </fieldset>

      <div>
        <label htmlFor="interests" className={labelClass}>
          Interests
        </label>
        <input
          id="interests"
          name="interests"
          type="text"
          value={values.interests}
          onChange={(event) => update("interests", event.target.value)}
          aria-invalid={Boolean(state.fieldErrors?.interests)}
          aria-describedby={state.fieldErrors?.interests ? "interests-error" : "interests-hint"}
          className={fieldClass}
          placeholder="Developer tools, distributed systems, open source"
        />
        <p id="interests-hint" className="mt-2 text-sm text-muted">
          Comma-separated, up to {INTEREST_MAX_COUNT} interests and {INTEREST_MAX_LENGTH} characters
          each.
        </p>
        <FieldError id="interests-error" message={state.fieldErrors?.interests} />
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
