import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

export function ProofMark({
  label = "Verified",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-medium tracking-[0.16em] text-verified uppercase",
        className,
      )}
    >
      <span className="flex size-4 items-center justify-center border border-verified/40 bg-verified/10">
        <Check aria-hidden="true" className="size-3" strokeWidth={2.5} />
      </span>
      {label}
    </span>
  );
}
