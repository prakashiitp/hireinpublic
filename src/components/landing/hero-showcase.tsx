import { Check, TrendingUp } from "lucide-react";

import { cn } from "@/lib/cn";
import { heroShowcase } from "@/content/landing";

const workLogStatusStyles: Record<string, string> = {
  completed: "border-verified/40 bg-verified/10 text-verified",
  in_progress: "border-warning/40 bg-warning/10 text-warning",
};

const workLogStatusLabels: Record<string, string> = {
  completed: "Completed",
  in_progress: "In progress",
};

export function HeroShowcase() {
  const { url, candidate, stats, workLog, skills, badges } = heroShowcase;

  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-8 rounded-[2rem] bg-[radial-gradient(60%_60%_at_70%_20%,color-mix(in_oklab,var(--color-accent)_26%,transparent),transparent_72%)] blur-2xl"
      />

      <div className="relative overflow-hidden rounded-2xl border border-line bg-surface/90 shadow-2xl backdrop-blur">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-accent via-accent-soft to-verified"
        />

        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <span aria-hidden="true" className="size-2.5 rounded-full bg-line-strong" />
          <span aria-hidden="true" className="size-2.5 rounded-full bg-line-strong" />
          <span aria-hidden="true" className="size-2.5 rounded-full bg-line-strong" />
          <span className="ml-2 min-w-0 flex-1 truncate rounded-full border border-line bg-raised px-3 py-1 font-mono text-[10px] text-muted">
            {url}
          </span>
          <span className="hidden font-mono text-[9px] tracking-[0.14em] text-faint uppercase sm:inline">
            Preview
          </span>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-soft font-mono text-xs font-semibold text-canvas">
              {candidate.initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">{candidate.name}</p>
              <p className="truncate text-xs text-muted">
                {candidate.handle} · {candidate.role}
              </p>
            </div>
            <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-verified/40 bg-verified/10 px-2.5 py-1 text-[10px] font-medium text-verified">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-verified" />
              Open
            </span>
          </div>

          <div className="grid grid-cols-4 gap-px overflow-hidden rounded-xl border border-line bg-line">
            {stats.map((stat) => (
              <div key={stat.label} className="bg-surface px-1 py-3 text-center">
                <p className="font-display text-lg leading-none text-ink">{stat.value}</p>
                <p className="mt-1 font-mono text-[9px] tracking-[0.1em] text-faint uppercase">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                Work log
              </p>
              <span className="inline-flex items-center gap-1.5 font-mono text-[9px] tracking-[0.12em] text-accent uppercase">
                <span
                  aria-hidden="true"
                  className="size-1.5 animate-pulse rounded-full bg-accent"
                />
                Live
              </span>
            </div>
            <ul className="mt-2 space-y-2">
              {workLog.map((item) => (
                <li
                  key={item.title}
                  className="flex items-center gap-3 rounded-lg border border-line bg-raised/60 px-3 py-2"
                >
                  <span
                    className={cn(
                      "shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] tracking-[0.08em] uppercase",
                      workLogStatusStyles[item.status] ?? workLogStatusStyles.completed,
                    )}
                  >
                    {workLogStatusLabels[item.status] ?? "Completed"}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs text-ink">{item.title}</span>
                  <span className="shrink-0 font-mono text-[9px] text-faint">{item.date}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
              Skill evidence
            </p>
            <ul className="mt-2 space-y-3">
              {skills.map((skill) => (
                <li key={skill.name}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-xs font-medium text-ink">{skill.name}</span>
                    <span className="font-mono text-[9px] text-faint">{skill.evidence}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-accent to-accent-soft"
                      style={{ width: `${skill.level}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {badges.map((badge, index) => (
        <div
          key={badge.label}
          className={cn(
            "absolute hidden items-center gap-2.5 rounded-xl border border-line bg-surface/95 px-3 py-2 shadow-xl backdrop-blur sm:flex",
            index === 0 ? "top-24 -left-5" : "-right-5 bottom-20",
          )}
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
            {index === 0 ? (
              <Check aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
            ) : (
              <TrendingUp aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
            )}
          </span>
          <span>
            <span className="block font-display text-sm leading-none text-ink">{badge.value}</span>
            <span className="mt-0.5 block font-mono text-[9px] tracking-[0.1em] text-faint uppercase">
              {badge.label}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}
