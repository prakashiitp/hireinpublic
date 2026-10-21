import { cn } from "@/lib/cn";
import { formatTaskStatus } from "@/lib/tasks/format";
import type { TaskStatus } from "@/lib/supabase/database.types";

const statusStyles: Record<TaskStatus, string> = {
  todo: "border-line-strong bg-raised text-muted",
  in_progress: "border-warning/40 bg-warning/10 text-warning",
  completed: "border-verified/40 bg-verified/10 text-verified",
};

export function TaskStatusBadge({ status, className }: { status: TaskStatus; className?: string }) {
  return (
    <span
      className={cn(
        "shrink-0 border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase",
        statusStyles[status],
        className,
      )}
    >
      {formatTaskStatus(status)}
    </span>
  );
}
