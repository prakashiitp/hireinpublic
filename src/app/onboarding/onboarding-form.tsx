"use client";

import { useActionState, useState } from "react";

import {
  completeOnboarding,
  skipOnboarding,
  type OnboardingFormState,
} from "@/app/onboarding/actions";
import type { OwnProfile } from "@/lib/profile/queries";
import { availabilityLabels, careerTrackLabels, targetRoleLabels } from "@/lib/profile/format";
import {
  AVAILABILITY_STATUSES,
  CAREER_TRACKS,
  DISPLAY_NAME_MAX_LENGTH,
  HANDLE_MAX_LENGTH,
  HEADLINE_MAX_LENGTH,
  INTEREST_MAX_COUNT,
  INTEREST_MAX_LENGTH,
  TARGET_ROLES,
  TARGET_ROLE_MAX_COUNT,
} from "@/lib/validation/profile";
import { SKILL_NAME_MAX_LENGTH } from "@/lib/validation/evidence";

const initialState: OnboardingFormState = { status: "idle" };

const fieldClass =
  "mt-2 w-full rounded-xs border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-faint focus:border-accent disabled:opacity-60";

const labelClass = "block text-sm font-medium text-ink";

type OnboardingValues = {
  displayName: string;
  handle: string;
  headline: string;
  primaryTrack: string;
  availability: string;
  targetRoles: string[];
  skills: string;
  interests: string;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} className="mt-2 text-sm text-accent">
      {message}
    </p>
  );
}

export function OnboardingForm({ profile }: { profile: OwnProfile }) {
  const [state, formAction, isPending] = useActionState(completeOnboarding, initialState);
  const [values, setValues] = useState<OnboardingValues>({
    displayName: profile.display_name ?? "",
    handle: profile.handle ?? "",
    headline: profile.headline ?? "",
    primaryTrack: profile.primary_track ?? "",
    availability: profile.availability ?? "",
    targetRoles: profile.target_roles ?? [],
    skills: "",
    interests: (profile.interests ?? []).join(", "),
  });

  function update<K extends keyof OnboardingValues>(key: K, value: OnboardingValues[K]) {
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

  return (
    <div className="mt-10 space-y-10">
      <form action={formAction} className="space-y-8">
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
            <label htmlFor="onboarding-handle" className={labelClass}>
              Handle <span className="text-accent">*</span>
            </label>
            <input
              id="onboarding-handle"
              name="handle"
              type="text"
              value={values.handle}
              onChange={(event) => update("handle", event.target.value)}
              maxLength={HANDLE_MAX_LENGTH}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              aria-invalid={Boolean(state.fieldErrors?.handle)}
              aria-describedby={
                state.fieldErrors?.handle ? "onboarding-handle-error" : "onboarding-handle-hint"
              }
              className={fieldClass}
              placeholder="ananya-rao"
            />
            <p id="onboarding-handle-hint" className="mt-2 text-sm text-muted">
              This becomes your public profile URL. Lowercase letters, numbers, dots, hyphens or
              underscores.
            </p>
            <FieldError id="onboarding-handle-error" message={state.fieldErrors?.handle} />
          </div>

          <div>
            <label htmlFor="onboarding-display-name" className={labelClass}>
              Display name <span className="text-accent">*</span>
            </label>
            <input
              id="onboarding-display-name"
              name="displayName"
              type="text"
              value={values.displayName}
              onChange={(event) => update("displayName", event.target.value)}
              maxLength={DISPLAY_NAME_MAX_LENGTH}
              required
              aria-invalid={Boolean(state.fieldErrors?.displayName)}
              aria-describedby={
                state.fieldErrors?.displayName ? "onboarding-display-name-error" : undefined
              }
              className={fieldClass}
              placeholder="Your full name"
            />
            <FieldError
              id="onboarding-display-name-error"
              message={state.fieldErrors?.displayName}
            />
          </div>
        </div>

        <div>
          <label htmlFor="onboarding-headline" className={labelClass}>
            Headline
          </label>
          <input
            id="onboarding-headline"
            name="headline"
            type="text"
            value={values.headline}
            onChange={(event) => update("headline", event.target.value)}
            maxLength={HEADLINE_MAX_LENGTH}
            aria-invalid={Boolean(state.fieldErrors?.headline)}
            aria-describedby={state.fieldErrors?.headline ? "onboarding-headline-error" : undefined}
            className={fieldClass}
            placeholder="Early-career software engineer building useful tools"
          />
          <FieldError id="onboarding-headline-error" message={state.fieldErrors?.headline} />
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="onboarding-track" className={labelClass}>
              Primary track
            </label>
            <select
              id="onboarding-track"
              name="primaryTrack"
              value={values.primaryTrack}
              onChange={(event) => update("primaryTrack", event.target.value)}
              aria-invalid={Boolean(state.fieldErrors?.primaryTrack)}
              className={fieldClass}
            >
              <option value="">Choose a track</option>
              {CAREER_TRACKS.map((track) => (
                <option key={track} value={track}>
                  {careerTrackLabels[track]}
                </option>
              ))}
            </select>
            <FieldError id="onboarding-track-error" message={state.fieldErrors?.primaryTrack} />
          </div>

          <div>
            <label htmlFor="onboarding-availability" className={labelClass}>
              Availability
            </label>
            <select
              id="onboarding-availability"
              name="availability"
              value={values.availability}
              onChange={(event) => update("availability", event.target.value)}
              aria-invalid={Boolean(state.fieldErrors?.availability)}
              className={fieldClass}
            >
              <option value="">Not specified</option>
              {AVAILABILITY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {availabilityLabels[status]}
                </option>
              ))}
            </select>
            <FieldError
              id="onboarding-availability-error"
              message={state.fieldErrors?.availability}
            />
          </div>
        </div>

        <fieldset
          aria-describedby={
            state.fieldErrors?.targetRoles ? "onboarding-roles-error" : "onboarding-roles-hint"
          }
        >
          <legend className={labelClass}>
            Target roles <span className="text-accent">*</span>
          </legend>
          <p id="onboarding-roles-hint" className="mt-2 text-sm text-muted">
            Choose up to {TARGET_ROLE_MAX_COUNT} roles. You can change these later.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {TARGET_ROLES.map((role) => {
              const checked = values.targetRoles.includes(role);

              return (
                <label
                  key={role}
                  className="flex cursor-pointer items-start gap-3 border border-line bg-surface p-3 text-sm text-ink"
                >
                  <input
                    type="checkbox"
                    name="targetRoles"
                    value={role}
                    checked={checked}
                    disabled={!checked && values.targetRoles.length >= TARGET_ROLE_MAX_COUNT}
                    onChange={(event) => toggleTargetRole(role, event.target.checked)}
                    className="mt-0.5 size-4 accent-[var(--color-accent)]"
                  />
                  <span>{targetRoleLabels[role]}</span>
                </label>
              );
            })}
          </div>
          <FieldError id="onboarding-roles-error" message={state.fieldErrors?.targetRoles} />
        </fieldset>

        <div>
          <label htmlFor="onboarding-skills" className={labelClass}>
            Skills <span className="text-accent">*</span>
          </label>
          <textarea
            id="onboarding-skills"
            name="skills"
            rows={3}
            value={values.skills}
            onChange={(event) => update("skills", event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.skills)}
            aria-describedby={
              state.fieldErrors?.skills ? "onboarding-skills-error" : "onboarding-skills-hint"
            }
            className={fieldClass}
            placeholder="TypeScript, React, PostgreSQL"
          />
          <p id="onboarding-skills-hint" className="mt-2 text-sm text-muted">
            Comma-separated. You can link each skill to a project or achievement from the evidence
            manager. Each skill can be up to {SKILL_NAME_MAX_LENGTH} characters.
          </p>
          <FieldError id="onboarding-skills-error" message={state.fieldErrors?.skills} />
        </div>

        <div>
          <label htmlFor="onboarding-interests" className={labelClass}>
            Interests
          </label>
          <input
            id="onboarding-interests"
            name="interests"
            type="text"
            value={values.interests}
            onChange={(event) => update("interests", event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.interests)}
            aria-describedby={
              state.fieldErrors?.interests
                ? "onboarding-interests-error"
                : "onboarding-interests-hint"
            }
            className={fieldClass}
            placeholder="Developer tools, distributed systems, open source"
          />
          <p id="onboarding-interests-hint" className="mt-2 text-sm text-muted">
            Comma-separated, up to {INTEREST_MAX_COUNT} interests and {INTEREST_MAX_LENGTH}{" "}
            characters each.
          </p>
          <FieldError id="onboarding-interests-error" message={state.fieldErrors?.interests} />
        </div>

        <div className="border-t border-line pt-6">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Saving…" : "Finish setup"}
          </button>
        </div>
      </form>

      <form action={skipOnboarding} className="border-t border-line pt-6">
        <button
          type="submit"
          className="text-sm text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
        >
          Skip for now and finish later
        </button>
      </form>
    </div>
  );
}
