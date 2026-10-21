import type { ProjectStatus } from "@/lib/supabase/database.types";

export const projectStatusLabels: Record<ProjectStatus, string> = {
  planned: "Planned",
  in_progress: "In progress",
  done: "Done",
};

export function formatProjectStatus(value: ProjectStatus): string {
  return projectStatusLabels[value];
}
