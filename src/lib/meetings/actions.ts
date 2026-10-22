"use server";

import { revalidatePath } from "next/cache";
import type { PostgrestError } from "@supabase/supabase-js";

import { getActionActor, actorHasRole } from "@/lib/auth/authorization";
import type { MeetingStatus } from "@/lib/supabase/database.types";
import { isUuid } from "@/lib/validation/id";
import {
  validateMeetingProposal,
  validateMeetingSchedule,
  type MeetingFieldErrors,
} from "@/lib/validation/meeting";
import { isValidHandle, normalizeHandle } from "@/lib/validation/profile";

export type MeetingFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  errors?: MeetingFieldErrors;
};

/**
 * Messages the database guard raises on purpose. Anything else is replaced with
 * a generic sentence so internal constraint names never reach the UI.
 */
const SAFE_DATABASE_MESSAGES = new Set([
  "A meeting request must be sent from your own account.",
  "A new meeting request starts as proposed.",
  "A new meeting request cannot carry a response.",
  "Choose a time in the future.",
  "Choose a time within the next year.",
  "That profile could not be found.",
  "That profile cannot receive meeting requests.",
  "Only recruiter accounts can request meetings.",
  "That candidate is not accepting meeting requests.",
  "You cannot request a meeting with yourself.",
  "A meeting cannot be reassigned.",
  "Candidates can only accept, decline or cancel a meeting.",
  "A candidate can only accept, decline or cancel a meeting.",
  "That meeting is already closed.",
  "An accepted meeting can only be cancelled.",
  "That meeting is already in that state.",
  "Only the candidate can accept or decline a meeting.",
  "Change the time or details to send a new request.",
  "Changing an accepted meeting requires a new request.",
  "You are not part of this meeting.",
]);

function readString(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function mapMeetingError(error: PostgrestError | null, fallback: string): string {
  if (!error) return fallback;
  if (SAFE_DATABASE_MESSAGES.has(error.message)) return error.message;

  switch (error.code) {
    case "23505":
      return "You already have an open request for that exact time. Pick another slot.";
    case "23503":
      return "That profile could not be found.";
    case "23514":
    case "42501":
      return fallback;
    default:
      return fallback;
  }
}

function revalidateMeetingSurfaces(candidateHandle: string) {
  revalidatePath("/candidate/meetings");
  revalidatePath("/recruiter/meetings");
  revalidatePath("/candidate");
  revalidatePath("/recruiter");
  revalidatePath("/candidates");
  revalidatePath(`/${candidateHandle}`);
}

/**
 * Sends a new meeting request. The row always starts as `proposed`; the
 * database refuses anything else, so this can never book a slot on its own.
 */
export async function proposeMeeting(
  previousState: MeetingFormState,
  formData: FormData,
): Promise<MeetingFormState> {
  void previousState;

  const actor = await getActionActor();

  if (!actor) {
    return {
      status: "error",
      message: "Your session has expired. Sign in again and retry.",
    };
  }

  if (!actorHasRole(actor, "recruiter")) {
    return {
      status: "error",
      message: "Only recruiter accounts can request meetings.",
    };
  }

  const { supabase, userId } = actor;

  const handle = normalizeHandle(readString(formData, "handle"));

  if (!isValidHandle(handle)) {
    return { status: "error", message: "That candidate could not be found." };
  }

  const validation = validateMeetingProposal({
    title: readString(formData, "title"),
    agenda: readString(formData, "agenda"),
    startsAt: readString(formData, "startsAt"),
    durationMinutes: readString(formData, "durationMinutes"),
    locationUrl: readString(formData, "locationUrl"),
  });

  if (!validation.ok) {
    return {
      status: "error",
      message: validation.message,
      errors: validation.errors,
    };
  }

  const { value } = validation;

  const { error } = await supabase.from("meetings").insert({
    recruiter_id: userId,
    candidate_handle: handle,
    title: value.title,
    agenda: value.agenda,
    location_url: value.locationUrl,
    starts_at: value.startsAt,
    duration_minutes: value.durationMinutes,
  });

  if (error) {
    return {
      status: "error",
      message: mapMeetingError(
        error,
        "Your request could not be sent. Refresh the page and try again.",
      ),
    };
  }

  revalidateMeetingSurfaces(handle);

  return {
    status: "success",
    message:
      "Request sent. It is not confirmed yet - the candidate has to accept before the meeting exists.",
  };
}

/**
 * Accept, decline, cancel or reschedule an existing meeting. The database is the
 * authority on who may do what: a recruiter can never accept on the candidate's
 * behalf, and a change to an accepted meeting forces a fresh request.
 */
export async function submitMeetingAction(
  previousState: MeetingFormState,
  formData: FormData,
): Promise<MeetingFormState> {
  void previousState;

  const actor = await getActionActor();

  if (!actor) {
    return {
      status: "error",
      message: "Your session has expired. Sign in again and retry.",
    };
  }

  const { supabase } = actor;
  const isCandidate = actorHasRole(actor, "candidate");
  const isRecruiter = actorHasRole(actor, "recruiter");

  if (!isCandidate && !isRecruiter) {
    return {
      status: "error",
      message: "Finish account setup before managing meetings.",
    };
  }

  const meetingId = readString(formData, "meetingId");
  const intent = readString(formData, "intent");

  if (isCandidate && !["accept", "decline", "cancel"].includes(intent)) {
    return {
      status: "error",
      message: "Candidates can only accept, decline or cancel a meeting.",
    };
  }

  if (isRecruiter && !["cancel", "reschedule"].includes(intent)) {
    return {
      status: "error",
      message: "Only the candidate can accept or decline a meeting.",
    };
  }

  if (!isUuid(meetingId)) {
    return { status: "error", message: "That request could not be found." };
  }

  const { data: meeting, error: readError } = await supabase
    .from("meetings")
    .select("candidate_handle")
    .eq("id", meetingId)
    .maybeSingle();

  if (readError || !meeting) {
    return { status: "error", message: "That request could not be found." };
  }

  let update: {
    status?: MeetingStatus;
    starts_at?: string;
    duration_minutes?: number;
  };
  let successMessage: string;

  switch (intent) {
    case "accept":
      update = { status: "accepted" };
      successMessage = "Meeting confirmed. It is now on both of your lists.";
      break;

    case "decline":
      update = { status: "declined" };
      successMessage = "Meeting declined. The recruiter can propose a different time.";
      break;

    case "cancel":
      update = { status: "cancelled" };
      successMessage = "Meeting cancelled. Nobody is booked for that slot.";
      break;

    case "reschedule": {
      const schedule = validateMeetingSchedule({
        startsAt: readString(formData, "startsAt"),
        durationMinutes: readString(formData, "durationMinutes"),
      });

      if (!schedule.value) {
        return {
          status: "error",
          message: "Check the new time and try again.",
          errors: schedule.errors,
        };
      }

      update = {
        status: "proposed",
        starts_at: schedule.value.startsAt,
        duration_minutes: schedule.value.durationMinutes,
      };
      successMessage =
        "New time proposed. The meeting is unconfirmed until the candidate accepts again.";
      break;
    }

    default:
      return { status: "error", message: "That action is not supported." };
  }

  const { error } = await supabase.from("meetings").update(update).eq("id", meetingId);

  if (error) {
    return {
      status: "error",
      message: mapMeetingError(error, "That change could not be saved. Please try again."),
    };
  }

  revalidateMeetingSurfaces(meeting.candidate_handle);

  return { status: "success", message: successMessage };
}
