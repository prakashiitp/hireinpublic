"use client";

import { useActionState, useState } from "react";

import { saveTask, type TaskFormState } from "@/app/candidate/tasks/actions";
import { careerTrackLabels } from "@/lib/profile/format";
import { taskStatusLabels } from "@/lib/tasks/format";
import type { OwnTask } from "@/lib/tasks/queries";
import { CAREER_TRACKS, WEBSITE_URL_MAX_LENGTH } from "@/lib/validation/profile";
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_DESCRIPTION_MAX_NEWLINES,
  TASK_REFLECTION_MAX_LENGTH,
  TASK_REFLECTION_MAX_NEWLINES,
  TASK_STATUSES,
  TASK_TITLE_MAX_LENGTH,
} from "@/lib/validation/task";

const initialState: TaskFormState = { status: "idle" };

const fieldClass =
  "mt-2 w-full rounded-xs border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-faint focus:border-accent disabled:opacity-60";

const labelClass = "block text-sm font-medium text-ink";

type TaskFormValues = {
  title: string;
  description: string;
  status: string;
  careerTrack: string;
  targetDate: string;
  evidenceUrl: string;
  reflection: string;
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

export function TaskForm({
  task,
  submitLabel = "Save task",
}: {
  task?: OwnTask;
  submitLabel?: string;
}) {
  const [state, formAction, isPending] = useActionState(saveTask, initialState);
  const [values, setValues] = useState<TaskFormValues>({
    title: task?.title ?? "",
    description: task?.description ?? "",
    status: task?.status ?? "todo",
    careerTrack: task?.career_track ?? "",
    targetDate: task?.target_date ?? "",
    evidenceUrl: task?.evidence_url ?? "",
    reflection: task?.reflection ?? "",
    isPublic: task?.is_public ?? true,
  });

  function update<K extends keyof TaskFormValues>(key: K, value: TaskFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form action={formAction} className="space-y-6">
      {task ? <input type="hidden" name="id" value={task.id} /> : null}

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
        <label htmlFor="task-title" className={labelClass}>
          Title <span className="text-accent">*</span>
        </label>
        <input
          id="task-title"
          name="title"
          type="text"
          value={values.title}
          onChange={(event) => update("title", event.target.value)}
          maxLength={TASK_TITLE_MAX_LENGTH}
          required
          aria-invalid={Boolean(state.fieldErrors?.title)}
          aria-describedby={state.fieldErrors?.title ? "task-title-error" : "task-title-hint"}
          className={fieldClass}
          placeholder="Add pagination to the projects API"
        />
        <p id="task-title-hint" className="mt-2 text-sm text-muted">
          One line, {TASK_TITLE_MAX_LENGTH} characters or fewer.
        </p>
        <FieldError id="task-title-error" message={state.fieldErrors?.title} />
      </div>

      <div>
        <label htmlFor="task-description" className={labelClass}>
          Description
        </label>
        <textarea
          id="task-description"
          name="description"
          rows={4}
          value={values.description}
          onChange={(event) => update("description", event.target.value)}
          maxLength={TASK_DESCRIPTION_MAX_LENGTH}
          aria-invalid={Boolean(state.fieldErrors?.description)}
          aria-describedby={
            state.fieldErrors?.description ? "task-description-error" : "task-description-hint"
          }
          className={fieldClass}
          placeholder="What are you going to do, and what does done look like?"
        />
        <p id="task-description-hint" className="mt-2 text-sm text-muted">
          Optional. Up to {TASK_DESCRIPTION_MAX_LENGTH} characters and{" "}
          {TASK_DESCRIPTION_MAX_NEWLINES} line breaks.
        </p>
        <FieldError id="task-description-error" message={state.fieldErrors?.description} />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="task-track" className={labelClass}>
            Career track
          </label>
          <select
            id="task-track"
            name="careerTrack"
            value={values.careerTrack}
            onChange={(event) => update("careerTrack", event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.careerTrack)}
            className={fieldClass}
          >
            <option value="">No track</option>
            {CAREER_TRACKS.map((track) => (
              <option key={track} value={track}>
                {careerTrackLabels[track]}
              </option>
            ))}
          </select>
          <FieldError id="task-track-error" message={state.fieldErrors?.careerTrack} />
        </div>

        <div>
          <label htmlFor="task-target-date" className={labelClass}>
            Target date
          </label>
          <input
            id="task-target-date"
            name="targetDate"
            type="date"
            value={values.targetDate}
            onChange={(event) => update("targetDate", event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.targetDate)}
            className={fieldClass}
          />
          <FieldError id="task-target-date-error" message={state.fieldErrors?.targetDate} />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="task-status" className={labelClass}>
            Status
          </label>
          <select
            id="task-status"
            name="status"
            value={values.status}
            onChange={(event) => update("status", event.target.value)}
            aria-invalid={Boolean(state.fieldErrors?.status)}
            className={fieldClass}
          >
            {TASK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {taskStatusLabels[status]}
              </option>
            ))}
          </select>
          <FieldError id="task-status-error" message={state.fieldErrors?.status} />
        </div>

        <div>
          <label htmlFor="task-evidence" className={labelClass}>
            Evidence URL
          </label>
          <input
            id="task-evidence"
            name="evidenceUrl"
            type="url"
            value={values.evidenceUrl}
            onChange={(event) => update("evidenceUrl", event.target.value)}
            maxLength={WEBSITE_URL_MAX_LENGTH}
            aria-invalid={Boolean(state.fieldErrors?.evidenceUrl)}
            aria-describedby={
              state.fieldErrors?.evidenceUrl ? "task-evidence-error" : "task-evidence-hint"
            }
            className={fieldClass}
            placeholder="https://github.com/you/project/pull/12"
          />
          <p id="task-evidence-hint" className="mt-2 text-sm text-muted">
            Optional. Must start with https://.
          </p>
          <FieldError id="task-evidence-error" message={state.fieldErrors?.evidenceUrl} />
        </div>
      </div>

      <div>
        <label htmlFor="task-reflection" className={labelClass}>
          Reflection
        </label>
        <textarea
          id="task-reflection"
          name="reflection"
          rows={3}
          value={values.reflection}
          onChange={(event) => update("reflection", event.target.value)}
          maxLength={TASK_REFLECTION_MAX_LENGTH}
          aria-invalid={Boolean(state.fieldErrors?.reflection)}
          aria-describedby={
            state.fieldErrors?.reflection ? "task-reflection-error" : "task-reflection-hint"
          }
          className={fieldClass}
          placeholder="What did you learn, and what would you do differently?"
        />
        <p id="task-reflection-hint" className="mt-2 text-sm text-muted">
          Optional. Up to {TASK_REFLECTION_MAX_LENGTH} characters and {TASK_REFLECTION_MAX_NEWLINES}{" "}
          line breaks.
        </p>
        <FieldError id="task-reflection-error" message={state.fieldErrors?.reflection} />
      </div>

      <label
        htmlFor="task-public"
        className="flex cursor-pointer items-start gap-3 border border-line bg-surface p-4"
      >
        <input
          id="task-public"
          name="isPublic"
          type="checkbox"
          checked={values.isPublic}
          onChange={(event) => update("isPublic", event.target.checked)}
          className="mt-1 size-4 accent-[var(--color-accent)]"
        />
        <span>
          <span className="block text-sm font-medium text-ink">Show in my public work log</span>
          <span className="mt-1 block text-sm leading-6 text-muted">
            Tasks are public by default. Untick this to hide a task, or keep the profile as a draft
            to hide every task at once.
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
