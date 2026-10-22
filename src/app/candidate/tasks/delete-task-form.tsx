"use client";

import type { FormEvent } from "react";

import { deleteTask } from "@/app/candidate/tasks/actions";

const buttonClass =
  "inline-flex min-h-9 items-center justify-center rounded-xs border border-accent/40 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/10";

function confirmDelete(message: string, event: FormEvent<HTMLFormElement>) {
  if (!window.confirm(message)) {
    event.preventDefault();
  }
}

export function DeleteTaskForm({ taskId }: { taskId: string }) {
  return (
    <form
      action={deleteTask}
      onSubmit={(event) => confirmDelete("Delete this task? This cannot be undone.", event)}
    >
      <input type="hidden" name="id" value={taskId} />
      <button type="submit" className={buttonClass}>
        Delete
      </button>
    </form>
  );
}
