"use client";

import { useActionState } from "react";

import { submitMeetingAction, type MeetingFormState } from "@/app/account/meetings/actions";
import { MeetingTimeField } from "@/components/meetings/meeting-time-field";
import { formatMeetingDuration } from "@/lib/meetings/format";
import type { MeetingStatus } from "@/lib/supabase/database.types";
import { MEETING_DURATIONS } from "@/lib/validation/meeting";

const initialState: MeetingFormState = { status: "idle" };

const secondaryButton =
  "inline-flex min-h-9 items-center justify-center rounded-xs border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-60";

const dangerButton =
  "inline-flex min-h-9 items-center justify-center rounded-xs border border-accent/50 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-60";

function StateMessage({ state }: { state: MeetingFormState }) {
  if (!state.message) return null;

  return (
    <p
      role={state.status === "error" ? "alert" : "status"}
      className={
        state.status === "error"
          ? "mt-3 border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-ink"
          : "mt-3 border border-verified/40 bg-verified/10 px-3 py-2 text-sm text-ink"
      }
    >
      {state.message}
    </p>
  );
}

/**
 * The controls each side gets on a meeting. The database enforces the same
 * rules, so a forged request cannot accept on the candidate's behalf or move an
 * accepted meeting without a fresh response.
 */
export function MeetingActionForm({
  meetingId,
  direction,
  status,
  durationMinutes,
}: {
  meetingId: string;
  direction: "incoming" | "outgoing";
  status: MeetingStatus;
  durationMinutes: number;
}) {
  const [responseState, responseAction, responsePending] = useActionState(
    submitMeetingAction,
    initialState,
  );
  const [rescheduleState, rescheduleAction, reschedulePending] = useActionState(
    submitMeetingAction,
    initialState,
  );

  const canRespond = direction === "incoming" && status === "proposed";
  const canCancel = status === "proposed" || status === "accepted";
  const canReschedule = direction === "outgoing" && status !== "cancelled";

  if (!canRespond && !canCancel && !canReschedule) return null;

  const durations = (MEETING_DURATIONS as readonly number[]).includes(durationMinutes)
    ? [...MEETING_DURATIONS]
    : [...MEETING_DURATIONS, durationMinutes].sort((a, b) => a - b);

  return (
    <div className="mt-4">
      {canRespond || canCancel ? (
        <form action={responseAction}>
          <input type="hidden" name="meetingId" value={meetingId} />

          <div className="flex flex-wrap items-center gap-2">
            {canRespond ? (
              <>
                <button
                  type="submit"
                  name="intent"
                  value="accept"
                  disabled={responsePending}
                  className="inline-flex min-h-9 items-center justify-center rounded-xs bg-accent px-4 py-1.5 text-xs font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Accept
                </button>
                <button
                  type="submit"
                  name="intent"
                  value="decline"
                  disabled={responsePending}
                  className={secondaryButton}
                >
                  Decline
                </button>
              </>
            ) : null}

            {canCancel ? (
              <button
                type="submit"
                name="intent"
                value="cancel"
                disabled={responsePending}
                className={dangerButton}
              >
                Cancel meeting
              </button>
            ) : null}
          </div>

          <StateMessage state={responseState} />
        </form>
      ) : null}

      {canReschedule ? (
        <details className="mt-3 border-t border-line pt-3">
          <summary className="cursor-pointer text-xs font-medium text-muted transition-colors hover:text-accent">
            {status === "proposed" ? "Change the proposed time" : "Propose another time"}
          </summary>

          <form action={rescheduleAction} className="mt-3 space-y-3">
            <input type="hidden" name="meetingId" value={meetingId} />

            <div className="grid gap-3 sm:grid-cols-2">
              <MeetingTimeField
                id={`reschedule-${meetingId}`}
                error={rescheduleState.errors?.startsAt}
              />

              <div>
                <label
                  htmlFor={`reschedule-duration-${meetingId}`}
                  className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase"
                >
                  Length
                </label>
                <select
                  id={`reschedule-duration-${meetingId}`}
                  name="durationMinutes"
                  defaultValue={String(durationMinutes)}
                  className="mt-2 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink focus:border-accent"
                >
                  {durations.map((duration) => (
                    <option key={duration} value={duration}>
                      {formatMeetingDuration(duration)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                name="intent"
                value="reschedule"
                disabled={reschedulePending}
                className={secondaryButton}
              >
                {reschedulePending ? "Sending…" : "Send new time"}
              </button>
              <p className="text-xs leading-5 text-faint">
                Changing an accepted meeting clears the confirmation until it is accepted again.
              </p>
            </div>

            <StateMessage state={rescheduleState} />
          </form>
        </details>
      ) : null}
    </div>
  );
}
