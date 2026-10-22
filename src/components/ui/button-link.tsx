import type { AnchorHTMLAttributes } from "react";
import { ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/cn";

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: "primary" | "secondary";
  showArrow?: boolean;
};

const variants = {
  primary: "button-primary",
  secondary: "button-secondary bg-transparent",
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
    <a href={href} className={cn("group text-center", variants[variant], className)} {...props}>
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
