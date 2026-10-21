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
  status: string;
};

export type NormalizedProject = {
  title: string | null;
  summary: string | null;
  repositoryUrl: string | null;
  demoUrl: string | null;
  status: ProjectStatus;
};

export type ProjectFieldErrors = Partial<Record<keyof ProjectInput, string>>;

export type ProjectValidationResult = {
  errors: ProjectFieldErrors;
  values: NormalizedProject;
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
      status: isProjectStatus(status) ? status : "in_progress",
    },
  };
}
