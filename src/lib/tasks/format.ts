import type { TaskStatus } from "@/lib/supabase/database.types";

export const taskStatusLabels: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  completed: "Completed",
};

export const TASK_STATUS_ORDER = ["todo", "in_progress", "completed"] as const;

export function formatTaskStatus(value: TaskStatus): string {
  return taskStatusLabels[value];
}
