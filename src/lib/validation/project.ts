import type { ProjectStatus } from "@/lib/supabase/database.types";
import {
  hasForbiddenTextCharacters,
  validateSingleLine,
  validateWebsiteUrl,
} from "@/lib/validation/profile";

export const PROJECT_TITLE_MIN_LENGTH = 3;
export const PROJECT_TITLE_MAX_LENGTH = 120;
export const PROJECT_SUMMARY_MAX_LENGTH = 600;
export const PROJECT_SUMMARY_MAX_NEWLINES = 12;

export const PROJECT_STATUSES = [
  "planned",
  "in_progress",
  "done",
] as const satisfies readonly ProjectStatus[];

export type ProjectInput = {
  title: string;
  summary: string;
  repositoryUrl: string;
  demoUrl: string;
  videoUrl: string;
  status: string;
};

export type NormalizedProject = {
  title: string | null;
  summary: string | null;
  repositoryUrl: string | null;
  demoUrl: string | null;
  videoUrl: string | null;
  status: ProjectStatus;
};

export type ProjectFieldErrors = Partial<Record<keyof ProjectInput, string>>;

export type ProjectValidationResult = {
  errors: ProjectFieldErrors;
  values: NormalizedProject;
};

export type ProjectDbError = {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
};

function isProjectStatus(value: string): value is ProjectStatus {
  return (PROJECT_STATUSES as readonly string[]).includes(value);
}

export function validateProject(input: ProjectInput): ProjectValidationResult {
  const errors: ProjectFieldErrors = {};

  const title = input.title.trim();
  if (!title) {
    errors.title = "Project title is required.";
  } else if (Array.from(title).length < PROJECT_TITLE_MIN_LENGTH) {
    errors.title = `Project title must be at least ${PROJECT_TITLE_MIN_LENGTH} characters.`;
  } else {
    const error = validateSingleLine(title, "Project title", PROJECT_TITLE_MAX_LENGTH);
    if (error) errors.title = error;
  }

  const summary = input.summary.replace(/\r\n?/g, "\n").trim();
  if (!summary) {
    errors.summary = "Project summary is required.";
  } else if (Array.from(summary).length > PROJECT_SUMMARY_MAX_LENGTH) {
    errors.summary = `Project summary must be ${PROJECT_SUMMARY_MAX_LENGTH} characters or fewer.`;
  } else if ((summary.match(/\n/g) ?? []).length > PROJECT_SUMMARY_MAX_NEWLINES) {
    errors.summary = `Project summary must have at most ${PROJECT_SUMMARY_MAX_NEWLINES} line breaks.`;
  } else if (hasForbiddenTextCharacters(summary)) {
    errors.summary = "Project summary contains unsupported characters.";
  }

  const repositoryUrl = input.repositoryUrl.trim();
  if (repositoryUrl) {
    const error = validateWebsiteUrl(repositoryUrl, "Repository URL");
    if (error) errors.repositoryUrl = error;
  }

  const demoUrl = input.demoUrl.trim();
  if (demoUrl) {
    const error = validateWebsiteUrl(demoUrl, "Demo URL");
    if (error) errors.demoUrl = error;
  }

  const videoUrl = input.videoUrl.trim();
  if (videoUrl) {
    const error = validateWebsiteUrl(videoUrl, "Video URL");
    if (error) errors.videoUrl = error;
  }

  const status = input.status.trim();
  if (status && !isProjectStatus(status)) {
    errors.status = "Choose a valid project status.";
  }

  return {
    errors,
    values: {
      title: title || null,
      summary: summary || null,
      repositoryUrl: repositoryUrl || null,
      demoUrl: demoUrl || null,
      videoUrl: videoUrl || null,
      status: isProjectStatus(status) ? status : "in_progress",
    },
  };
}

/**
 * Maps database failures to user-facing project errors. The application
 * validator catches normal input mistakes; these messages cover constraints,
 * RLS, and a missing M3 migration.
 */
export function mapProjectError(error: ProjectDbError): {
  fieldErrors?: ProjectFieldErrors;
  message: string;
} {
  const code = error.code ?? "";
  const text = `${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();

  if (code === "23514") {
    if (text.includes("projects_urls")) {
      return { message: "Check the repository, demo and video URLs and try again." };
    }

    if (text.includes("projects_text_format")) {
      return { message: "Project text contains unsupported characters or line breaks." };
    }

    if (text.includes("projects_text_limits")) {
      return { message: "Project title or summary is outside the allowed length." };
    }

    return { message: "Some project details are not valid." };
  }

  if (code === "42501") {
    return { message: "You do not have permission to change that project." };
  }

  if (code === "23503") {
    return { message: "Your account is not ready yet. Sign in again and retry." };
  }

  if (code === "42P01") {
    return {
      message: "Project records are not available yet. The database migration may not be applied.",
    };
  }

  return { message: "Could not save the project. Please try again." };
}
