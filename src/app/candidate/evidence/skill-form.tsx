"use client";

import { useActionState, useEffect, useRef } from "react";

import { saveSkill, type SkillFormState } from "@/app/candidate/evidence/actions";
import { SKILL_NAME_MAX_LENGTH } from "@/lib/validation/evidence";

const initialState: SkillFormState = { status: "idle" };

const fieldClass =
  "mt-2 w-full rounded-xs border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-faint focus:border-accent disabled:opacity-60";

const labelClass = "block text-sm font-medium text-ink";

export function SkillForm() {
  const [state, formAction, isPending] = useActionState(saveSkill, initialState);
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
        <label htmlFor="skill-name" className={labelClass}>
          Skill <span className="text-accent">*</span>
        </label>
        <input
          id="skill-name"
          name="name"
          type="text"
          maxLength={SKILL_NAME_MAX_LENGTH}
          required
          aria-invalid={Boolean(state.fieldErrors?.name)}
          aria-describedby={state.fieldErrors?.name ? "skill-name-error" : "skill-name-hint"}
          className={fieldClass}
          placeholder="TypeScript"
        />
        <p id="skill-name-hint" className="mt-2 text-sm text-muted">
          One skill at a time, up to {SKILL_NAME_MAX_LENGTH} characters.
        </p>
        {state.fieldErrors?.name ? (
          <p id="skill-name-error" className="mt-2 text-sm text-accent">
            {state.fieldErrors.name}
          </p>
        ) : null}
      </div>

      <label
        htmlFor="skill-public"
        className="flex cursor-pointer items-start gap-3 border border-line bg-surface p-4"
      >
        <input
          id="skill-public"
          name="isPublic"
          type="checkbox"
          defaultChecked
          className="mt-1 size-4 accent-[var(--color-accent)]"
        />
        <span>
          <span className="block text-sm font-medium text-ink">Show on my public profile</span>
          <span className="mt-1 block text-sm leading-6 text-muted">
            The skill appears only while your profile itself is published.
          </span>
        </span>
      </label>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Adding…" : "Add skill"}
      </button>
    </form>
  );
}
