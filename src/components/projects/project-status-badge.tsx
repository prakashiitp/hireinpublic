import { cn } from "@/lib/cn";
import { formatProjectStatus } from "@/lib/projects/format";
import type { ProjectStatus } from "@/lib/supabase/database.types";

const statusStyles: Record<ProjectStatus, string> = {
  planned: "border-line-strong bg-raised text-muted",
  in_progress: "border-warning/40 bg-warning/10 text-warning",
  done: "border-verified/40 bg-verified/10 text-verified",
};

export function ProjectStatusBadge({
  status,
  className,
}: {
  status: ProjectStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "shrink-0 border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase",
        statusStyles[status],
        className,
      )}
    >
      {formatProjectStatus(status)}
    </span>
  );
}
