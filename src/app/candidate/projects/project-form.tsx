"use client";

import { useActionState, useState } from "react";

import { saveProject, type ProjectFormState } from "@/app/candidate/projects/actions";
import { projectStatusLabels } from "@/lib/projects/format";
import type { OwnProject } from "@/lib/projects/queries";
import { WEBSITE_URL_MAX_LENGTH } from "@/lib/validation/profile";
import {
  PROJECT_STATUSES,
  PROJECT_SUMMARY_MAX_LENGTH,
  PROJECT_SUMMARY_MAX_NEWLINES,
  PROJECT_TITLE_MAX_LENGTH,
} from "@/lib/validation/project";

const initialState: ProjectFormState = { status: "idle" };

const fieldClass =
  "mt-2 w-full rounded-xs border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-faint focus:border-accent disabled:opacity-60";

const labelClass = "block text-sm font-medium text-ink";

type ProjectFormValues = {
  title: string;
  summary: string;
  repositoryUrl: string;
  demoUrl: string;
  videoUrl: string;
  status: string;
  isPublic: boolean;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} className="mt-2 text-sm text-accent">
      {message}
    </p>
  );
}

export function ProjectForm({
  project,
  submitLabel = "Save project",
}: {
  project?: OwnProject;
  submitLabel?: string;
}) {
  const [state, formAction, isPending] = useActionState(saveProject, initialState);
  const [values, setValues] = useState<ProjectFormValues>({
    title: project?.title ?? "",
    summary: project?.summary ?? "",
    repositoryUrl: project?.repository_url ?? "",
    demoUrl: project?.demo_url ?? "",
    videoUrl: project?.video_url ?? "",
    status: project?.status ?? "in_progress",
    isPublic: project?.is_public ?? false,
  });

  function update<K extends keyof ProjectFormValues>(key: K, value: ProjectFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form action={formAction} className="space-y-6">
      {project ? <input type="hidden" name="id" value={project.id} /> : null}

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
        <label htmlFor="project-title" className={labelClass}>
          Title <span className="text-accent">*</span>
        </label>
        <input
          id="project-title"
          name="title"
          type="text"
          value={values.title}
          onChange={(event) => update("title", event.target.value)}
          maxLength={PROJECT_TITLE_MAX_LENGTH}
          required
          aria-invalid={Boolean(state.fieldErrors?.title)}
          aria-describedby={state.fieldErrors?.title ? "project-title-error" : "project-title-hint"}
          className={fieldClass}
          placeholder="Ledger API"
        />
        <p id="project-title-hint" className="mt-2 text-sm text-muted">
          One line, {PROJECT_TITLE_MAX_LENGTH} characters or fewer.
        </p>
        <FieldError id="project-title-error" message={state.fieldErrors?.title} />
      </div>

      <div>
        <label htmlFor="project-summary" className={labelClass}>
          Summary <span className="text-accent">*</span>
        </label>
        <textarea
          id="project-summary"
          name="summary"
          rows={7}
          value={values.summary}
          onChange={(event) => update("summary", event.target.value)}
          maxLength={PROJECT_SUMMARY_MAX_LENGTH}
          required
          aria-invalid={Boolean(state.fieldErrors?.summary)}
          aria-describedby={
            state.fieldErrors?.summary ? "project-summary-error" : "project-summary-hint"
          }
          className={fieldClass}
          placeholder="What did you build, what decisions did you make, and what did you learn?"
        />
        <p id="project-summary-hint" className="mt-2 text-sm text-muted">
          Plain text, up to {PROJECT_SUMMARY_MAX_LENGTH} characters and{" "}
          {PROJECT_SUMMARY_MAX_NEWLINES} line breaks.
        </p>
        <FieldError id="project-summary-error" message={state.fieldErrors?.summary} />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="project-repository" className={labelClass}>
            Repository URL
          </label>
          <input
            id="project-repository"
            name="repositoryUrl"
            type="url"
            value={values.repositoryUrl}
            onChange={(event) => update("repositoryUrl", event.target.value)}
            maxLength={WEBSITE_URL_MAX_LENGTH}
            aria-invalid={Boolean(state.fieldErrors?.repositoryUrl)}
            aria-describedby={
              state.fieldErrors?.repositoryUrl
                ? "project-repository-error"
                : "project-repository-hint"
            }
            className={fieldClass}
            placeholder="https://github.com/you/project"
          />
          <p id="project-repository-hint" className="mt-2 text-sm text-muted">
            Optional. Must start with https://.
          </p>
          <FieldError id="project-repository-error" message={state.fieldErrors?.repositoryUrl} />
        </div>

        <div>
          <label htmlFor="project-demo" className={labelClass}>
            Demo URL
          </label>
          <input
            id="project-demo"
            name="demoUrl"
            type="url"
            value={values.demoUrl}
            onChange={(event) => update("demoUrl", event.target.value)}
            maxLength={WEBSITE_URL_MAX_LENGTH}
            aria-invalid={Boolean(state.fieldErrors?.demoUrl)}
            aria-describedby={
              state.fieldErrors?.demoUrl ? "project-demo-error" : "project-demo-hint"
            }
            className={fieldClass}
            placeholder="https://your-demo.example.com"
          />
          <p id="project-demo-hint" className="mt-2 text-sm text-muted">
            Optional. Must start with https://.
          </p>
          <FieldError id="project-demo-error" message={state.fieldErrors?.demoUrl} />
        </div>
      </div>

      <div>
        <label htmlFor="project-video" className={labelClass}>
          Demo video URL
        </label>
        <input
          id="project-video"
          name="videoUrl"
          type="url"
          value={values.videoUrl}
          onChange={(event) => update("videoUrl", event.target.value)}
          maxLength={WEBSITE_URL_MAX_LENGTH}
          aria-invalid={Boolean(state.fieldErrors?.videoUrl)}
          aria-describedby={
            state.fieldErrors?.videoUrl ? "project-video-error" : "project-video-hint"
          }
          className={fieldClass}
          placeholder="https://www.youtube.com/watch?v=..."
        />
        <p id="project-video-hint" className="mt-2 text-sm text-muted">
          Optional. Link a hosted demo video. Must start with https://.
        </p>
        <FieldError id="project-video-error" message={state.fieldErrors?.videoUrl} />
      </div>

      <div>
        <label htmlFor="project-status" className={labelClass}>
          Status
        </label>
        <select
          id="project-status"
          name="status"
          value={values.status}
          onChange={(event) => update("status", event.target.value)}
          aria-invalid={Boolean(state.fieldErrors?.status)}
          aria-describedby={state.fieldErrors?.status ? "project-status-error" : undefined}
          className={fieldClass}
        >
          {PROJECT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {projectStatusLabels[status]}
            </option>
          ))}
        </select>
        <FieldError id="project-status-error" message={state.fieldErrors?.status} />
      </div>

      <label
        htmlFor="project-public"
        className="flex cursor-pointer items-start gap-3 border border-line bg-surface p-4"
      >
        <input
          id="project-public"
          name="isPublic"
          type="checkbox"
          checked={values.isPublic}
          onChange={(event) => update("isPublic", event.target.checked)}
          className="mt-1 size-4 accent-[var(--color-accent)]"
        />
        <span>
          <span className="block text-sm font-medium text-ink">Show on my public profile</span>
          <span className="mt-1 block text-sm leading-6 text-muted">
            Public projects appear on your profile only while the profile itself is published.
          </span>
        </span>
      </label>

      <div className="border-t border-line pt-6">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 items-center justify-center rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
