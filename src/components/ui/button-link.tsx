import type { AnchorHTMLAttributes } from "react";
import { ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/cn";

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: "primary" | "secondary";
  showArrow?: boolean;
};

const variants = {
  primary: "bg-accent text-canvas hover:bg-accent-soft",
  secondary:
    "border border-line-strong bg-transparent text-ink hover:border-accent hover:text-accent",
} as const;

export function ButtonLink({
  href,
  variant = "primary",
  showArrow = false,
  className,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <a
      href={href}
      className={cn(
        "group inline-flex min-h-11 items-center justify-center gap-2 rounded-xs px-5 py-3 text-center text-sm font-medium transition-colors duration-150",
        variants[variant],
        className,
      )}
      {...props}
    >
      {children}
      {showArrow ? (
        <ArrowUpRight
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        />
      ) : null}
    </a>
  );
}
