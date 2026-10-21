import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "flex items-center gap-3 font-mono text-[11px] leading-5 font-medium tracking-[0.18em] text-muted uppercase",
        className,
      )}
    >
      <span aria-hidden="true" className="size-1.5 shrink-0 bg-accent" />
      {children}
    </p>
  );
}
