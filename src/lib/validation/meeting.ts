import {
  hasForbiddenTextCharacters,
  validateSingleLine,
  validateWebsiteUrl,
} from "@/lib/validation/profile";

export const MEETING_TITLE_MIN_LENGTH = 3;
export const MEETING_TITLE_MAX_LENGTH = 120;
export const MEETING_AGENDA_MAX_LENGTH = 1000;
export const MEETING_AGENDA_MAX_NEWLINES = 12;

/** The durations the product offers. The database allows any quarter hour. */
export const MEETING_DURATIONS = [15, 30, 45, 60, 90] as const;

export type MeetingDuration = (typeof MEETING_DURATIONS)[number];

export const DEFAULT_MEETING_DURATION: MeetingDuration = 30;

/** A request can be sent up to a year ahead, matching the database guard. */
export const MEETING_MAX_DAYS_AHEAD = 365;

/** Without this, a request could be "proposed" for a time that already passed. */
export const MEETING_MIN_LEAD_MINUTES = 5;

export type MeetingProposalInput = {
  title: string;
  agenda: string;
  startsAt: string;
  durationMinutes: string | number;
  locationUrl: string;
};

export type MeetingProposal = {
  title: string;
  agenda: string | null;
  /** Normalized ISO-8601 instant in UTC. */
  startsAt: string;
  durationMinutes: MeetingDuration;
  locationUrl: string | null;
};

export type MeetingFieldErrors = Partial<Record<keyof MeetingProposalInput, string>>;

export type MeetingScheduleInput = {
  startsAt: string;
  durationMinutes: string | number;
};

export type MeetingSchedule = {
  /** Normalized ISO-8601 instant in UTC. */
  startsAt: string;
  durationMinutes: MeetingDuration;
};

export type MeetingScheduleErrors = Partial<Record<keyof MeetingScheduleInput, string>>;

export type MeetingValidationResult =
  { ok: true; value: MeetingProposal } | { ok: false; errors: MeetingFieldErrors; message: string };

function normalizeMultiline(value: string): string {
  return value.replace(/\r\n?/g, "\n").trim();
}

function parseDuration(value: string | number): MeetingDuration | null {
  const parsed = typeof value === "number" ? value : Number.parseInt(value, 10);

  return MEETING_DURATIONS.find((duration) => duration === parsed) ?? null;
}

function parseStartsAt(
  raw: string,
  now: Date,
): { value: string; error: null } | { value: null; error: string } {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { value: null, error: "Choose a date and time." };
  }

  const timestamp = Date.parse(trimmed);

  if (Number.isNaN(timestamp)) {
    return { value: null, error: "Enter a valid date and time." };
  }

  const earliest = now.getTime() + MEETING_MIN_LEAD_MINUTES * 60 * 1000;
  const latest = now.getTime() + MEETING_MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000;

  if (timestamp < earliest) {
    return {
      value: null,
      error: `Choose a time at least ${MEETING_MIN_LEAD_MINUTES} minutes from now.`,
    };
  }

  if (timestamp > latest) {
    return {
      value: null,
      error: `Choose a time within the next ${MEETING_MAX_DAYS_AHEAD} days.`,
    };
  }

  return { value: new Date(timestamp).toISOString(), error: null };
}

/**
 * Validates just the time and duration. Used both by the proposal form and by a
 * recruiter rescheduling an existing request.
 */
export function validateMeetingSchedule(
  input: MeetingScheduleInput,
  now: Date = new Date(),
): { value: MeetingSchedule | null; errors: MeetingScheduleErrors } {
  const errors: MeetingScheduleErrors = {};

  const startsAt = parseStartsAt(input.startsAt, now);
  if (startsAt.error) errors.startsAt = startsAt.error;

  const durationMinutes = parseDuration(input.durationMinutes);
  if (durationMinutes === null) errors.durationMinutes = "Choose a valid duration.";

  if (startsAt.value === null || durationMinutes === null) {
    return { value: null, errors };
  }

  return { value: { startsAt: startsAt.value, durationMinutes }, errors };
}

/**
 * Validates the proposal form before it reaches PostgREST. The database repeats
 * every rule, so a client that skips this still cannot store a bad meeting.
 */
export function validateMeetingProposal(
  input: MeetingProposalInput,
  now: Date = new Date(),
): MeetingValidationResult {
  const errors: MeetingFieldErrors = {};

  const title = input.title.trim();

  if (!title) {
    errors.title = "Add a short subject.";
  } else if (Array.from(title).length < MEETING_TITLE_MIN_LENGTH) {
    errors.title = `Use at least ${MEETING_TITLE_MIN_LENGTH} characters.`;
  } else {
    const titleError = validateSingleLine(title, "Subject", MEETING_TITLE_MAX_LENGTH);
    if (titleError) errors.title = titleError;
  }

  const agenda = normalizeMultiline(input.agenda);

  if (Array.from(agenda).length > MEETING_AGENDA_MAX_LENGTH) {
    errors.agenda = `Keep the agenda to ${MEETING_AGENDA_MAX_LENGTH} characters or fewer.`;
  } else if (hasForbiddenTextCharacters(agenda)) {
    errors.agenda = "The agenda contains unsupported characters.";
  } else if (agenda.split("\n").length - 1 > MEETING_AGENDA_MAX_NEWLINES) {
    errors.agenda = `Use ${MEETING_AGENDA_MAX_NEWLINES} line breaks or fewer.`;
  }

  const schedule = validateMeetingSchedule(input, now);
  Object.assign(errors, schedule.errors);

  const rawLocation = input.locationUrl.trim();
  const locationUrl = rawLocation || null;

  if (locationUrl) {
    const urlError = validateWebsiteUrl(locationUrl, "Meeting link");
    if (urlError) errors.locationUrl = urlError;
  }

  if (Object.keys(errors).length > 0 || !schedule.value) {
    return {
      ok: false,
      errors,
      message: "Check the highlighted fields and try again.",
    };
  }

  return {
    ok: true,
    value: {
      title,
      agenda: agenda || null,
      startsAt: schedule.value.startsAt,
      durationMinutes: schedule.value.durationMinutes,
      locationUrl,
    },
  };
}
