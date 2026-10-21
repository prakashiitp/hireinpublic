import { cn } from "@/lib/cn";

export type StatusTagValue = "live" | "soon";

const styles: Record<StatusTagValue, string> = {
  live: "border-verified/40 bg-verified/10 text-verified",
  soon: "border-line-strong bg-raised text-muted",
};

const labels: Record<StatusTagValue, string> = {
  live: "Live",
  soon: "Next",
};

export function StatusTag({ status, className }: { status: StatusTagValue; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 border px-2 py-1 font-mono text-[10px] tracking-[0.14em] uppercase",
        styles[status],
        className,
      )}
    >
      {labels[status]}
    </span>
  );
}
