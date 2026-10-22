"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";

import { proposeMeeting, type MeetingFormState } from "@/app/account/meetings/actions";
import { MeetingTimeField } from "@/components/meetings/meeting-time-field";
import { formatMeetingDuration } from "@/lib/meetings/format";
import {
  DEFAULT_MEETING_DURATION,
  MEETING_AGENDA_MAX_LENGTH,
  MEETING_DURATIONS,
  MEETING_TITLE_MAX_LENGTH,
} from "@/lib/validation/meeting";

const initialState: MeetingFormState = { status: "idle" };

const inputClass =
  "mt-2 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent";

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-xs leading-5 text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Sends a meeting request. Submitting this form never books anything: it creates
 * a `proposed` row and the candidate decides whether it becomes a meeting.
 */
export function MeetingProposalForm({
  handle,
  candidateName,
}: {
  handle: string;
  candidateName: string;
}) {
  const [state, formAction, isPending] = useActionState(proposeMeeting, initialState);
  const prefix = `meeting-${handle}`;

  if (state.status === "success") {
    return (
      <div className="mt-5 border border-verified/40 bg-verified/10 px-4 py-4">
        <p className="text-sm leading-6 text-ink">{state.message}</p>
        <Link
          href="/account/meetings"
          className="mt-3 inline-flex min-h-9 items-center justify-center rounded-xs border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent"
        >
          Open your meetings
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-5 space-y-5">
      <input type="hidden" name="handle" value={handle} />

      <Field id={`${prefix}-title`} label="Subject" error={state.errors?.title}>
        <input
          id={`${prefix}-title`}
          name="title"
          type="text"
          required
          minLength={3}
          maxLength={MEETING_TITLE_MAX_LENGTH}
          placeholder={`A short subject for ${candidateName}`}
          className={inputClass}
        />
      </Field>

      <Field id={`${prefix}-agenda`} label="Agenda (optional)" error={state.errors?.agenda}>
        <textarea
          id={`${prefix}-agenda`}
          name="agenda"
          rows={4}
          maxLength={MEETING_AGENDA_MAX_LENGTH}
          placeholder="What you want to cover, and why their work caught your eye."
          className={inputClass}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <MeetingTimeField id={`${prefix}-starts-at`} error={state.errors?.startsAt} />

        <Field id={`${prefix}-duration`} label="Length" error={state.errors?.durationMinutes}>
          <select
            id={`${prefix}-duration`}
            name="durationMinutes"
            defaultValue={String(DEFAULT_MEETING_DURATION)}
            className={inputClass}
          >
            {MEETING_DURATIONS.map((duration) => (
              <option key={duration} value={duration}>
                {formatMeetingDuration(duration)}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field
        id={`${prefix}-location`}
        label="Meeting link (optional)"
        error={state.errors?.locationUrl}
      >
        <input
          id={`${prefix}-location`}
          name="locationUrl"
          type="url"
          inputMode="url"
          placeholder="https://meet.example.com/your-room"
          className={inputClass}
        />
      </Field>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Sending…" : "Send request"}
        </button>

        <p className="max-w-sm text-xs leading-5 text-faint">
          This is a request, not a booking. Nothing is confirmed until {candidateName} accepts.
        </p>
      </div>

      {state.status === "error" && state.message ? (
        <p role="alert" className="border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-ink">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
