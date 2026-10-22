import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DeleteTaskForm } from "@/app/candidate/tasks/delete-task-form";
import { TaskForm } from "@/app/candidate/tasks/task-form";
import { setTaskStatus, toggleTaskVisibility } from "@/app/candidate/tasks/actions";
import { TaskStatusBadge } from "@/components/tasks/task-status-badge";
import { Eyebrow } from "@/components/ui/eyebrow";
import { careerTrackLabels, formatPublishedDate, formatWebsiteLabel } from "@/lib/profile/format";
import { getOwnProfile } from "@/lib/profile/queries";
import { TASK_STATUS_ORDER } from "@/lib/tasks/format";
import { getOwnTasks, type OwnTask } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import type { TaskStatus } from "@/lib/supabase/database.types";

export const metadata: Metadata = {
  title: "Tasks — HireInPublic",
  robots: { index: false, follow: false },
};

const statusMessages: Record<string, string> = {
  created: "Task added to your work log.",
  updated: "Task updated.",
  deleted: "Task deleted.",
  "status-todo": "Task moved back to To do.",
  "status-in_progress": "Task moved to In progress.",
  "status-completed": "Task marked complete.",
  "task-public": "Task is now shown in your public work log.",
  "task-private": "Task is now hidden from your public work log.",
};

const errorMessages: Record<string, string> = {
  invalid: "That task could not be identified. Try again from this page.",
  "not-found": "That task could not be found, or you do not have permission to change it.",
  status: "The task status could not be changed. Please try again.",
  toggle: "The task visibility could not be changed. Please try again.",
  delete: "The task could not be deleted. Please try again.",
};

const statusHeadings: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  completed: "Completed",
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function StatusControls({ task, label }: { task: OwnTask; label: TaskStatus }) {
  return (
    <form action={setTaskStatus}>
      <input type="hidden" name="id" value={task.id} />
      <input type="hidden" name="status" value={label} />
      <button
        type="submit"
        className="inline-flex min-h-9 items-center justify-center rounded-xs border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent"
      >
        {label === "todo" ? "Reopen" : label === "in_progress" ? "Start" : "Mark complete"}
      </button>
    </form>
  );
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const [profile, tasks, parameters] = await Promise.all([
    getOwnProfile(),
    getOwnTasks(),
    searchParams,
  ]);

  if (profile && !profile.onboarding_completed_at) {
    redirect("/onboarding");
  }

  const status = first(parameters.status);
  const error = first(parameters.error);
  const statusMessage = status ? statusMessages[status] : undefined;
  const errorMessage = error ? errorMessages[error] : undefined;

  if (!profile) {
    return (
      <section className="border-b border-line">
        <div className="shell py-20">
          <div className="max-w-2xl">
            <Eyebrow>Tasks</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Profile unavailable
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              Your account is signed in, but its profile row could not be loaded. Sign out and sign
              back in, or contact support if this continues.
            </p>
            <Link
              href="/candidate"
              className="mt-8 inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to account
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const tasksByStatus = new Map<TaskStatus, OwnTask[]>(
    TASK_STATUS_ORDER.map((value) => [value, [] as OwnTask[]]),
  );

  for (const task of tasks) {
    tasksByStatus.get(task.status)?.push(task);
  }

  const publicCount = tasks.filter((task) => task.is_public).length;

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-3xl">
            <Eyebrow>Work log</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">Tasks</h1>
            <p className="mt-5 text-base leading-7 text-muted">
              Track what you are working on from To do to Completed. Tasks are public by default and
              appear in your profile work log while the profile is published. Untick{" "}
              <span className="text-ink">Show in my public work log</span> to hide one.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {profile.is_public && profile.handle ? (
              <Link
                href={`/${profile.handle}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                View public profile
              </Link>
            ) : null}

            <Link
              href="/candidate"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to account
            </Link>
          </div>
        </div>

        {statusMessage ? (
          <p
            role="status"
            className="mt-8 max-w-3xl border border-verified/40 bg-verified/10 px-4 py-3 text-sm text-ink"
          >
            {statusMessage}
          </p>
        ) : null}

        {errorMessage ? (
          <p
            role="alert"
            className="mt-8 max-w-3xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-ink"
          >
            {errorMessage}
          </p>
        ) : null}

        {!profile.is_public ? (
          <p className="mt-8 max-w-3xl border border-line-strong bg-raised px-4 py-3 text-sm text-muted">
            Your profile is still a draft. Public tasks will stay hidden until you publish the
            profile.
          </p>
        ) : null}

        <section
          aria-labelledby="new-task-heading"
          className="mt-10 border border-line bg-surface p-6"
        >
          <h2 id="new-task-heading" className="text-xl font-medium text-ink">
            Add a task
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Keep tasks small enough to finish and specific enough to show real progress.
          </p>
          <div className="mt-6 max-w-3xl">
            <TaskForm submitLabel="Add task" />
          </div>
        </section>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-medium text-ink">Your work log</h2>
          <span className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
            {tasks.length} {tasks.length === 1 ? "task" : "tasks"} · {publicCount} public
          </span>
        </div>

        {tasks.length === 0 ? (
          <p className="mt-5 border border-line bg-surface p-5 text-sm leading-6 text-muted">
            No tasks yet. Add one above to start your public work log.
          </p>
        ) : (
          <div className="mt-5 space-y-10">
            {TASK_STATUS_ORDER.map((statusValue) => {
              const group = tasksByStatus.get(statusValue) ?? [];

              if (group.length === 0) return null;

              return (
                <section key={statusValue} aria-labelledby={`tasks-${statusValue}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 id={`tasks-${statusValue}`} className="text-lg font-medium text-ink">
                      {statusHeadings[statusValue]}
                    </h3>
                    <span className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                      {group.length}
                    </span>
                  </div>

                  <div className="mt-4 space-y-4">
                    {group.map((task) => {
                      const track = task.career_track ? careerTrackLabels[task.career_track] : null;
                      const target = formatPublishedDate(task.target_date);
                      const meta = [track, target ? `Target ${target}` : null]
                        .filter(Boolean)
                        .join(" · ");

                      return (
                        <article
                          key={task.id}
                          id={`task-${task.id}`}
                          className="scroll-mt-24 border border-line bg-surface p-5 sm:p-6"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                              <div className="flex flex-wrap items-center gap-3">
                                <h4 className="font-display text-2xl leading-snug text-ink">
                                  {task.title}
                                </h4>
                                <TaskStatusBadge status={task.status} />
                              </div>
                              <p className="mt-2 text-xs text-muted">
                                {meta || "No track or target date"}
                                {" · "}
                                {task.is_public ? "Public" : "Private"}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <form action={toggleTaskVisibility}>
                                <input type="hidden" name="id" value={task.id} />
                                <input
                                  type="hidden"
                                  name="isPublic"
                                  value={task.is_public ? "false" : "true"}
                                />
                                <button
                                  type="submit"
                                  className="inline-flex min-h-9 items-center justify-center rounded-xs border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                                >
                                  {task.is_public ? "Make private" : "Make public"}
                                </button>
                              </form>
                              <DeleteTaskForm taskId={task.id} />
                            </div>
                          </div>

                          {task.description ? (
                            <p className="mt-4 text-sm leading-7 whitespace-pre-line text-muted">
                              {task.description}
                            </p>
                          ) : null}

                          {task.reflection ? (
                            <div className="mt-4 border-l-2 border-line pl-4">
                              <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                                Reflection
                              </p>
                              <p className="mt-1 text-sm leading-7 whitespace-pre-line text-muted">
                                {task.reflection}
                              </p>
                            </div>
                          ) : null}

                          {task.evidence_url ? (
                            <a
                              href={task.evidence_url}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="mt-4 inline-flex max-w-full items-center gap-2 border border-line-strong px-3 py-2 text-xs break-all text-ink transition-colors hover:border-accent hover:text-accent"
                            >
                              <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                              Evidence: {formatWebsiteLabel(task.evidence_url)}
                            </a>
                          ) : null}

                          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                            {task.status !== "in_progress" && task.status !== "completed" ? (
                              <StatusControls task={task} label="in_progress" />
                            ) : null}

                            {task.status !== "completed" ? (
                              <StatusControls task={task} label="completed" />
                            ) : null}

                            {task.status !== "todo" ? (
                              <StatusControls task={task} label="todo" />
                            ) : null}

                            <details className="w-full">
                              <summary className="cursor-pointer text-sm font-medium text-ink">
                                Edit task
                              </summary>
                              <div className="mt-5 max-w-3xl border-t border-line pt-5">
                                <TaskForm task={task} submitLabel="Save changes" />
                              </div>
                            </details>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        <p className="mt-10 max-w-3xl border-t border-line pt-5 text-xs leading-6 text-faint">
          Tasks and their statuses are public by default. To hide everything at once, keep your
          profile as a draft or make individual tasks private.
        </p>
      </div>
    </section>
  );
}
