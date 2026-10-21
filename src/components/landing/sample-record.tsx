import { Check, Play } from "lucide-react";

import { ProofMark } from "@/components/ui/proof-mark";
import { SectionHeading } from "@/components/ui/section-heading";
import { sampleRecord } from "@/content/landing";
import { cn } from "@/lib/cn";

const heatmapWeeks = 20;

const heatmapLevels = Array.from({ length: heatmapWeeks }, (_, weekIndex) =>
  Array.from({ length: 7 }, (_, dayIndex) => {
    const seed = (weekIndex * 7 + dayIndex * 5) % 13;

    if (seed < 3) return 0;
    if (seed < 6) return 1;
    if (seed < 9) return 2;
    return 3;
  }),
);

const heatmapClasses = ["bg-line", "bg-verified/25", "bg-verified/55", "bg-verified/85"];

const workLogStatusStyles: Record<string, string> = {
  done: "border-verified/40 bg-verified/10 text-verified",
  in_progress: "border-warning/40 bg-warning/10 text-warning",
  planned: "border-line-strong bg-raised text-muted",
};

const workLogStatusLabels: Record<string, string> = {
  done: "Done",
  in_progress: "In progress",
  planned: "Planned",
};

export function SampleRecord() {
  const { candidate, contribution, project, video, workLogs, achievements, skills, recruiterNote } =
    sampleRecord;

  return (
    <section id="sample-record" className="scroll-mt-24 border-b border-line bg-canvas-soft">
      <div className="shell py-20 sm:py-24 lg:py-32">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHeading
            eyebrow={sampleRecord.eyebrow}
            title={sampleRecord.heading}
            description={sampleRecord.intro}
          />
          <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
            {sampleRecord.label}
          </p>
        </div>

        <article className="relative mt-12 border border-line bg-surface">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-accent" />

          <header className="border-b border-line p-5 sm:p-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <span className="grid size-12 place-items-center border border-line-strong font-mono text-sm text-ink">
                  {candidate.initials}
                </span>
                <div>
                  <h3 className="text-lg font-medium text-ink">{candidate.name}</h3>
                  <p className="mt-1 text-sm text-muted">
                    {candidate.handle} · {candidate.role}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:items-end">
                <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-verified uppercase">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-verified" />
                  {candidate.status}
                </span>
                <span className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                  {candidate.track} · {candidate.location}
                </span>
                <span className="flex flex-wrap gap-3 font-mono text-[11px] text-muted">
                  {candidate.links.map((link) => (
                    <span key={link}>
                      {link} <span aria-hidden="true">↗</span>
                    </span>
                  ))}
                </span>
              </div>
            </div>
          </header>

          <div className="grid lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]">
            <div className="divide-y divide-line">
              <div className="p-5 sm:p-7">
                <div className="flex items-center justify-between gap-4">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                    {contribution.label}
                  </p>
                  <span className="font-mono text-[10px] tracking-[0.12em] text-faint uppercase">
                    Illustrative
                  </span>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <div role="img" aria-label={contribution.label} className="flex gap-1">
                    {heatmapLevels.map((week, weekIndex) => (
                      <div key={weekIndex} className="flex flex-col gap-1">
                        {week.map((level, dayIndex) => (
                          <span key={dayIndex} className={cn("size-2.5", heatmapClasses[level])} />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-md text-xs leading-6 text-muted">{contribution.note}</p>
                  <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] text-faint uppercase">
                    <span>{contribution.legendLow}</span>
                    <span className="flex gap-1">
                      {heatmapClasses.map((className, index) => (
                        <span key={index} className={cn("size-2.5", className)} />
                      ))}
                    </span>
                    <span>{contribution.legendHigh}</span>
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-7">
                <div className="flex items-center justify-between gap-4">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                    {project.label}
                  </p>
                  <ProofMark label="Verified" />
                </div>

                <h4 className="mt-5 font-display text-2xl leading-tight text-ink sm:text-3xl">
                  {project.title}
                </h4>
                <p className="mt-3 text-sm leading-7 text-muted">{project.description}</p>
                <p className="mt-2 font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
                  {project.stack}
                </p>

                <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
                  {project.verification.map((item) => (
                    <li
                      key={item}
                      className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] text-muted uppercase"
                    >
                      <Check aria-hidden="true" className="size-3 text-verified" />
                      {item}
                    </li>
                  ))}
                </ul>

                <div className="mt-6 border border-line bg-raised">
                  <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                    <span className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                      rate-limit.ts
                    </span>
                    <span className="font-mono text-[10px] text-faint">TypeScript</span>
                  </div>
                  <pre
                    tabIndex={0}
                    aria-label="Rate limit middleware code excerpt"
                    className="overflow-x-auto p-4 font-mono text-[12px] leading-6 text-muted sm:text-[13px]"
                  >
                    <code>
                      <span className="text-faint">
                        {"// token bucket: 100 requests / minute\n"}
                      </span>
                      {"if (!bucket.take(userId)) {\n"}
                      <span className="text-accent">
                        {'  return res.status(429).json({ error: "rate_limited" });\n'}
                      </span>
                      {"}"}
                    </code>
                  </pre>
                </div>

                <div className="mt-6 border-l-2 border-accent/70 pl-4">
                  <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                    Explanation excerpt
                  </p>
                  <p className="mt-2 font-display text-xl leading-snug text-ink italic">
                    “{project.explanation}”
                  </p>
                </div>

                <div className="mt-6 flex flex-col gap-4 border border-line bg-raised p-4 sm:flex-row sm:items-center">
                  <span className="grid size-10 shrink-0 place-items-center border border-accent/50 bg-accent/10 text-accent">
                    <Play aria-hidden="true" className="size-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                      {video.label}
                    </p>
                    <p className="mt-1 text-sm text-ink">{video.title}</p>
                    <p className="mt-1 text-xs leading-6 text-muted">{video.note}</p>
                  </div>
                  <span className="font-mono text-[10px] tracking-[0.12em] text-faint uppercase sm:ml-auto">
                    Illustrative
                  </span>
                </div>
              </div>

              <div className="p-5 sm:p-7">
                <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                  {workLogs.label}
                </p>

                <ol className="mt-4">
                  {workLogs.items.map((log) => (
                    <li
                      key={`${log.date}-${log.title}`}
                      className="border-b border-line py-5 first:pt-0 last:border-b-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              "inline-flex border px-2 py-1 font-mono text-[10px] tracking-[0.12em] uppercase",
                              workLogStatusStyles[log.status] ?? workLogStatusStyles.planned,
                            )}
                          >
                            {workLogStatusLabels[log.status] ?? "Planned"}
                          </span>
                          <span className="font-mono text-[10px] tracking-[0.12em] text-faint uppercase">
                            {log.date}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
                          {log.project}
                        </span>
                      </div>
                      <h4 className="mt-3 text-sm font-medium text-ink">{log.title}</h4>
                      <p className="mt-1 text-sm leading-7 text-muted">{log.body}</p>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="p-5 sm:p-7">
                <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                  {achievements.label}
                </p>

                <ul className="mt-4">
                  {achievements.items.map((achievement) => (
                    <li
                      key={achievement.title}
                      className="flex flex-col gap-1 border-b border-line py-4 first:pt-0 last:border-b-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                    >
                      <div>
                        <p className="text-sm font-medium text-ink">{achievement.title}</p>
                        <p className="mt-1 text-sm text-muted">{achievement.issuer}</p>
                      </div>
                      <span className="font-mono text-[10px] tracking-[0.12em] text-faint uppercase">
                        {achievement.date}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-5 sm:p-7">
                <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                  Skill evidence
                </p>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[420px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-line font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                        <th scope="col" className="pr-4 pb-3 font-normal">
                          Skill
                        </th>
                        <th scope="col" className="pr-4 pb-3 font-normal">
                          Evidence
                        </th>
                        <th scope="col" className="pb-3 text-right font-normal">
                          Last activity
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {skills.map((skill) => (
                        <tr key={skill.name} className="border-b border-line last:border-b-0">
                          <td className="py-3 pr-4 text-sm font-medium text-ink">{skill.name}</td>
                          <td className="py-3 pr-4 text-sm text-muted">{skill.evidence}</td>
                          <td className="py-3 text-right font-mono text-[10px] tracking-[0.1em] text-faint uppercase">
                            {skill.lastActivity}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <aside className="border-t border-line p-5 sm:p-7 lg:border-t-0 lg:border-l">
              <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                Recruiter note
              </p>
              <blockquote className="mt-5 border-l-2 border-accent pl-4 font-display text-xl leading-snug text-ink italic">
                “{recruiterNote.text}”
              </blockquote>
              <p className="mt-4 font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                {recruiterNote.context}
              </p>

              <div className="mt-8 border-t border-line pt-5">
                <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                  Profile details
                </p>
                <dl className="mt-3 space-y-3 text-sm">
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-muted">Track</dt>
                    <dd className="text-right text-ink">{candidate.track}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-muted">Availability</dt>
                    <dd className="text-right text-ink">{candidate.status}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-muted">Links</dt>
                    <dd className="text-right text-ink">{candidate.links.join(" · ")}</dd>
                  </div>
                </dl>
              </div>

              <div className="mt-8 border-t border-line pt-5">
                <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                  Why it matters
                </p>
                <p className="mt-3 text-sm leading-7 text-muted">
                  Every claim links to a project, work log or achievement. Recruiters can inspect
                  the evidence before they request a meeting.
                </p>
              </div>

              <p className="mt-8 font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                {sampleRecord.disclaimer}
              </p>
            </aside>
          </div>
        </article>
      </div>
    </section>
  );
}
