import { Check } from "lucide-react";

import { ProofMark } from "@/components/ui/proof-mark";
import { heroRecord } from "@/content/landing";

export function EvidenceSheet() {
  const { candidate, project, workLog, note } = heroRecord;

  return (
    <aside
      aria-label="Illustrative candidate work record preview"
      className="relative border border-line bg-surface"
    >
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-accent" />

      <div className="border-b border-line px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
            {heroRecord.recordId}
          </p>
          <p className="font-mono text-[10px] tracking-[0.16em] text-accent uppercase">
            Illustrative
          </p>
        </div>
      </div>

      <div className="px-5 py-5">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center border border-line-strong font-mono text-xs text-ink">
            {candidate.initials}
          </span>
          <div>
            <p className="text-sm font-medium text-ink">{candidate.name}</p>
            <p className="mt-0.5 text-xs text-muted">
              {candidate.handle} · {candidate.role}
            </p>
            <p className="mt-1 font-mono text-[10px] tracking-[0.12em] text-faint uppercase">
              {candidate.track}
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-line px-5 py-5">
        <div className="flex items-center justify-between gap-4">
          <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
            {project.label}
          </p>
          <ProofMark label="Verified" />
        </div>
        <p className="mt-3 font-display text-xl leading-tight text-ink">{project.title}</p>
        <p className="mt-2 font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
          {project.stack}
        </p>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
          {project.verification.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.1em] text-muted uppercase"
            >
              <Check aria-hidden="true" className="size-3 text-verified" />
              {item}
            </span>
          ))}
        </div>
      </div>

      <div className="border-t border-line px-5 py-5">
        <div className="flex items-center justify-between gap-4">
          <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
            {workLog.label}
          </p>
          <p className="font-mono text-[10px] tracking-[0.12em] text-verified uppercase">
            {workLog.status}
          </p>
        </div>
        <p className="mt-3 text-sm text-ink">{workLog.title}</p>
        <p className="mt-1 font-mono text-[10px] tracking-[0.12em] text-faint uppercase">
          {workLog.date}
        </p>
      </div>

      <div className="border-t border-line px-5 py-5">
        <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">{note.label}</p>
        <p className="mt-3 border-l-2 border-accent pl-3 font-display text-base leading-snug text-ink italic">
          “{note.text}”
        </p>
      </div>

      <div className="border-t border-line px-5 py-3">
        <p className="font-mono text-[9px] tracking-[0.12em] text-faint uppercase">
          Illustrative profile. Names, links and data are fictional.
        </p>
      </div>
    </aside>
  );
}
