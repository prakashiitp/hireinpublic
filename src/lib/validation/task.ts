import type { CareerTrack, TaskStatus } from "@/lib/supabase/database.types";
import {
  CAREER_TRACKS,
  hasForbiddenTextCharacters,
  validateSingleLine,
  validateWebsiteUrl,
} from "@/lib/validation/profile";

export const TASK_TITLE_MIN_LENGTH = 3;
export const TASK_TITLE_MAX_LENGTH = 120;
export const TASK_DESCRIPTION_MAX_LENGTH = 1000;
export const TASK_DESCRIPTION_MAX_NEWLINES = 12;
export const TASK_REFLECTION_MAX_LENGTH = 1000;
export const TASK_REFLECTION_MAX_NEWLINES = 8;

export const TASK_STATUSES = [
  "todo",
  "in_progress",
  "completed",
] as const satisfies readonly TaskStatus[];

const TASK_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TASK_DATE_MIN = "1900-01-01";
const TASK_DATE_MAX = "2100-12-31";

export type TaskInput = {
  title: string;
  description: string;
  status: string;
  careerTrack: string;
  targetDate: string;
  evidenceUrl: string;
  reflection: string;
  isPublic: boolean;
};

export type NormalizedTask = {
  title: string | null;
  description: string | null;
  status: TaskStatus;
  careerTrack: CareerTrack | null;
  targetDate: string | null;
  evidenceUrl: string | null;
  reflection: string | null;
  isPublic: boolean;
};

export type TaskFieldErrors = Partial<Record<keyof TaskInput, string>>;

export type TaskValidationResult = {
  errors: TaskFieldErrors;
  values: NormalizedTask;
};

export type TaskDbError = {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
};

function isTaskStatus(value: string): value is TaskStatus {
  return (TASK_STATUSES as readonly string[]).includes(value);
}

function isCareerTrack(value: string): value is CareerTrack {
  return (CAREER_TRACKS as readonly string[]).includes(value);
}

function isCalendarDate(value: string): boolean {
  if (!TASK_DATE_PATTERN.test(value)) return false;
  if (value < TASK_DATE_MIN || value > TASK_DATE_MAX) return false;

  const date = new Date(`${value}T00:00:00Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateTask(input: TaskInput): TaskValidationResult {
  const errors: TaskFieldErrors = {};

  const title = input.title.trim();
  if (!title) {
    errors.title = "Task title is required.";
  } else if (Array.from(title).length < TASK_TITLE_MIN_LENGTH) {
    errors.title = `Task title must be at least ${TASK_TITLE_MIN_LENGTH} characters.`;
  } else {
    const error = validateSingleLine(title, "Task title", TASK_TITLE_MAX_LENGTH);
    if (error) errors.title = error;
  }

  const description = input.description.replace(/\r\n?/g, "\n").trim();
  if (description) {
    if (Array.from(description).length > TASK_DESCRIPTION_MAX_LENGTH) {
      errors.description = `Description must be ${TASK_DESCRIPTION_MAX_LENGTH} characters or fewer.`;
    } else if ((description.match(/\n/g) ?? []).length > TASK_DESCRIPTION_MAX_NEWLINES) {
      errors.description = `Description must have at most ${TASK_DESCRIPTION_MAX_NEWLINES} line breaks.`;
    } else if (hasForbiddenTextCharacters(description)) {
      errors.description = "Description contains unsupported characters.";
    }
  }

  const reflection = input.reflection.replace(/\r\n?/g, "\n").trim();
  if (reflection) {
    if (Array.from(reflection).length > TASK_REFLECTION_MAX_LENGTH) {
      errors.reflection = `Reflection must be ${TASK_REFLECTION_MAX_LENGTH} characters or fewer.`;
    } else if ((reflection.match(/\n/g) ?? []).length > TASK_REFLECTION_MAX_NEWLINES) {
      errors.reflection = `Reflection must have at most ${TASK_REFLECTION_MAX_NEWLINES} line breaks.`;
    } else if (hasForbiddenTextCharacters(reflection)) {
      errors.reflection = "Reflection contains unsupported characters.";
    }
  }

  const evidenceUrl = input.evidenceUrl.trim();
  if (evidenceUrl) {
    const error = validateWebsiteUrl(evidenceUrl, "Evidence URL");
    if (error) errors.evidenceUrl = error;
  }

  const targetDate = input.targetDate.trim();
  if (targetDate && !isCalendarDate(targetDate)) {
    errors.targetDate = "Enter a valid target date between 1900 and 2100.";
  }

  const status = input.status.trim();
  if (status && !isTaskStatus(status)) {
    errors.status = "Choose a valid task status.";
  }

  const careerTrack = input.careerTrack.trim();
  if (careerTrack && !isCareerTrack(careerTrack)) {
    errors.careerTrack = "Choose a valid career track.";
  }

  return {
    errors,
    values: {
      title: title || null,
      description: description || null,
      status: isTaskStatus(status) ? status : "todo",
      careerTrack: isCareerTrack(careerTrack) ? careerTrack : null,
      targetDate: targetDate || null,
      evidenceUrl: evidenceUrl || null,
      reflection: reflection || null,
      isPublic: input.isPublic,
    },
  };
}

/**
 * Maps database failures to user-facing task errors. The application validator
 * catches normal input mistakes; these messages cover constraints, RLS and a
 * missing M5 migration.
 */
export function mapTaskError(error: TaskDbError): {
  fieldErrors?: TaskFieldErrors;
  message: string;
} {
  const code = error.code ?? "";
  const text = `${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();

  if (code === "23514") {
    if (text.includes("tasks_evidence_url")) {
      return { message: "Enter a valid https:// evidence URL." };
    }

    if (text.includes("tasks_text_format")) {
      return { message: "Task text contains unsupported characters or line breaks." };
    }

    if (text.includes("tasks_text_limits")) {
      return { message: "Task title, description or reflection is outside the allowed length." };
    }

    if (text.includes("tasks_target_date")) {
      return { message: "Enter a target date between 1900 and 2100." };
    }

    return { message: "Some task details are not valid." };
  }

  if (code === "42501") {
    return { message: "You do not have permission to change that task." };
  }

  if (code === "23503") {
    return { message: "Your account is not ready yet. Sign in again and retry." };
  }

  if (code === "42P01") {
    return {
      message: "Tasks are not available yet. The database migration may not be applied.",
    };
  }

  return { message: "Could not save the task. Please try again." };
}
