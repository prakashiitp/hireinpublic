import Link from "next/link";
import type { ReactNode } from "react";

import { Eyebrow } from "@/components/ui/eyebrow";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  points: readonly string[];
  children: ReactNode;
};

export function AuthShell({ eyebrow, title, description, points, children }: AuthShellProps) {
  return (
    <section className="border-b border-line">
      <div className="shell grid min-h-[calc(100vh-5rem)] gap-12 py-14 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-20">
        <div className="max-w-2xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">{title}</h1>
          <p className="mt-5 max-w-xl text-sm leading-7 text-muted sm:text-base">{description}</p>

          <ul className="mt-9 grid gap-3 sm:grid-cols-2">
            {points.map((point) => (
              <li
                key={point}
                className="flex gap-3 border border-line bg-surface/70 px-4 py-3 text-sm leading-6 text-ink"
              >
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 bg-accent" />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="mt-10 border-l-2 border-accent/60 pl-5">
            <p className="font-display text-2xl leading-snug text-ink">
              Skills are easy to claim. Harder to prove.
            </p>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted">
              HireInPublic keeps the proof next to the person: projects, work logs, skills and the
              evidence that connects them.
            </p>
          </div>
        </div>

        <div className="w-full max-w-md lg:justify-self-end">{children}</div>
      </div>
    </section>
  );
}

export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="border border-line bg-surface p-6 shadow-[0_24px_80px_-40px_rgba(0,0,0,0.55)] sm:p-8">
      {children}
    </div>
  );
}

export function AuthDivider({ label = "or" }: { label?: string }) {
  return (
    <div className="my-6 flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      <span className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">{label}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

export function AuthFooterLink({
  prompt,
  href,
  label,
}: {
  prompt: string;
  href: string;
  label: string;
}) {
  return (
    <p className="mt-6 text-center text-sm text-muted">
      {prompt}{" "}
      <Link
        href={href}
        className="font-medium text-ink underline-offset-4 transition-colors hover:text-accent hover:underline"
      >
        {label}
      </Link>
    </p>
  );
}
