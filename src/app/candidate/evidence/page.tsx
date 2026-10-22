import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AchievementForm } from "@/app/candidate/evidence/achievement-form";
import {
  DeleteAchievementForm,
  DeleteSkillForm,
} from "@/app/candidate/evidence/delete-evidence-form";
import { SkillForm } from "@/app/candidate/evidence/skill-form";
import {
  saveSkillEvidence,
  toggleAchievementVisibility,
  toggleSkillVisibility,
} from "@/app/candidate/evidence/actions";
import { EvidenceSourceBadge } from "@/components/evidence/source-badge";
import { Eyebrow } from "@/components/ui/eyebrow";
import { getOwnAchievements, getOwnSkillEvidence, getOwnSkills } from "@/lib/evidence/queries";
import { formatPublishedDate, formatWebsiteLabel } from "@/lib/profile/format";
import { getOwnProfile } from "@/lib/profile/queries";
import { getOwnProjects } from "@/lib/projects/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Skills and achievements — HireInPublic",
  robots: { index: false, follow: false },
};

const statusMessages: Record<string, string> = {
  "skill-public": "Skill is now public.",
  "skill-private": "Skill is now private.",
  "skill-deleted": "Skill deleted.",
  "achievement-public": "Achievement is now public.",
  "achievement-private": "Achievement is now private.",
  "achievement-deleted": "Achievement deleted.",
  "evidence-saved": "Evidence links saved.",
};

const errorMessages: Record<string, string> = {
  invalid: "That item could not be identified. Try again from this page.",
  "not-found": "That item could not be found, or you do not have permission to change it.",
  "skill-toggle": "The skill visibility could not be changed. Please try again.",
  "skill-delete": "The skill could not be deleted. Please try again.",
  "achievement-toggle": "The achievement visibility could not be changed. Please try again.",
  "achievement-delete": "The achievement could not be deleted. Please try again.",
  "evidence-invalid": "One or more selected evidence links were not valid. Try again.",
  "evidence-save": "The evidence links could not be saved. Please try again.",
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

type EvidenceSelection = {
  projectIds: Set<string>;
  achievementIds: Set<string>;
};

export default async function EvidencePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const [profile, skills, achievements, projects, evidence, parameters] = await Promise.all([
    getOwnProfile(),
    getOwnSkills(),
    getOwnAchievements(),
    getOwnProjects(),
    getOwnSkillEvidence(),
    searchParams,
  ]);

  if (profile && !profile.onboarding_completed_at) {
    redirect("/onboarding");
  }

  const status = first(parameters.status);
  const error = first(parameters.error);
  const statusMessage = status ? statusMessages[status] : undefined;
  const errorMessage = error ? errorMessages[error] : undefined;

  const evidenceBySkill = new Map<string, EvidenceSelection>();

  for (const item of evidence) {
    let selection = evidenceBySkill.get(item.skill_id);

    if (!selection) {
      selection = { projectIds: new Set<string>(), achievementIds: new Set<string>() };
      evidenceBySkill.set(item.skill_id, selection);
    }

    if (item.project_id) selection.projectIds.add(item.project_id);
    if (item.achievement_id) selection.achievementIds.add(item.achievement_id);
  }

  if (!profile) {
    return (
      <section className="border-b border-line">
        <div className="shell py-20">
          <div className="max-w-2xl">
            <Eyebrow>Evidence</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Profile unavailable
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              Your account is signed in, but its profile row could not be loaded. Sign out and sign
              back in, or contact support if this continues.
            </p>
            <Link
              href="/candidate"
              className="mt-8 inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to account
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-3xl">
            <Eyebrow>Work evidence</Eyebrow>
            <h1 className="mt-6 font-display text-4xl leading-tight text-ink sm:text-5xl">
              Skills and achievements
            </h1>
            <p className="mt-5 text-base leading-7 text-muted">
              Add the skills you can demonstrate, then link each one to a project or achievement.
              Public evidence appears on your profile only while the profile itself is published.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {profile.is_public && profile.handle ? (
              <Link
                href={`/${profile.handle}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                View public profile
              </Link>
            ) : null}

            <Link
              href="/candidate"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to account
            </Link>
          </div>
        </div>

        {statusMessage ? (
          <p
            role="status"
            className="mt-8 max-w-3xl border border-verified/40 bg-verified/10 px-4 py-3 text-sm text-ink"
          >
            {statusMessage}
          </p>
        ) : null}

        {errorMessage ? (
          <p
            role="alert"
            className="mt-8 max-w-3xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-ink"
          >
            {errorMessage}
          </p>
        ) : null}

        {!profile.is_public ? (
          <p className="mt-8 max-w-3xl border border-line-strong bg-raised px-4 py-3 text-sm text-muted">
            Your profile is still a draft. Public skills and achievements will stay hidden until you
            publish the profile.
          </p>
        ) : null}

        <div className="mt-10 grid gap-6 lg:grid-cols-2 lg:items-start">
          <section
            aria-labelledby="new-skill-heading"
            className="border border-line bg-surface p-6"
          >
            <h2 id="new-skill-heading" className="text-xl font-medium text-ink">
              Add a skill
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Name the skill exactly as you would want a recruiter to read it.
            </p>
            <div className="mt-6">
              <SkillForm />
            </div>
          </section>

          <section
            aria-labelledby="new-achievement-heading"
            className="border border-line bg-surface p-6"
          >
            <h2 id="new-achievement-heading" className="text-xl font-medium text-ink">
              Add an achievement
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Awards, certifications, shipped milestones or other public proof of work.
            </p>
            <div className="mt-6">
              <AchievementForm />
            </div>
          </section>
        </div>

        <section aria-labelledby="skills-heading" className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="skills-heading" className="text-2xl font-medium text-ink">
              Your skills
            </h2>
            <span className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
              {skills.length} {skills.length === 1 ? "skill" : "skills"}
            </span>
          </div>

          {skills.length === 0 ? (
            <p className="mt-5 border border-line bg-surface p-5 text-sm leading-6 text-muted">
              No skills yet. Add one above, then link the work that supports it.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {skills.map((skill) => {
                const selection = evidenceBySkill.get(skill.id);
                const evidenceCount =
                  (selection?.projectIds.size ?? 0) + (selection?.achievementIds.size ?? 0);

                return (
                  <article
                    key={skill.id}
                    id={`skill-${skill.id}`}
                    className="scroll-mt-24 border border-line bg-surface p-5 sm:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="font-display text-2xl leading-snug text-ink">
                            {skill.name}
                          </h3>
                          <EvidenceSourceBadge source={skill.source} />
                        </div>
                        <p className="mt-2 text-xs text-muted">
                          {skill.is_public ? "Public" : "Private"} · {evidenceCount}{" "}
                          {evidenceCount === 1 ? "evidence link" : "evidence links"}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <form action={toggleSkillVisibility}>
                          <input type="hidden" name="id" value={skill.id} />
                          <input
                            type="hidden"
                            name="isPublic"
                            value={skill.is_public ? "false" : "true"}
                          />
                          <button
                            type="submit"
                            className="inline-flex min-h-9 items-center justify-center rounded-xs border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                          >
                            {skill.is_public ? "Make private" : "Make public"}
                          </button>
                        </form>
                        <DeleteSkillForm skillId={skill.id} />
                      </div>
                    </div>

                    <form action={saveSkillEvidence} className="mt-5 border-t border-line pt-4">
                      <input type="hidden" name="skillId" value={skill.id} />
                      <details>
                        <summary className="cursor-pointer text-sm font-medium text-ink">
                          Link evidence{" "}
                          <span className="font-normal text-muted">({evidenceCount} selected)</span>
                        </summary>

                        <div className="mt-4 grid gap-5 sm:grid-cols-2">
                          <fieldset>
                            <legend className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                              Projects
                            </legend>
                            {projects.length === 0 ? (
                              <p className="mt-3 text-sm text-muted">
                                No projects yet.{" "}
                                <Link
                                  href="/candidate/projects"
                                  className="text-ink underline underline-offset-4 hover:text-accent"
                                >
                                  Add one
                                </Link>
                                .
                              </p>
                            ) : (
                              <div className="mt-3 space-y-2">
                                {projects.map((project) => (
                                  <label
                                    key={project.id}
                                    className="flex cursor-pointer items-start gap-3 border border-line bg-canvas p-3 text-sm text-ink"
                                  >
                                    <input
                                      type="checkbox"
                                      name="projectIds"
                                      value={project.id}
                                      defaultChecked={selection?.projectIds.has(project.id)}
                                      className="mt-0.5 size-4 accent-[var(--color-accent)]"
                                    />
                                    <span>
                                      {project.title}
                                      <span className="mt-0.5 block text-xs text-muted">
                                        {project.is_public ? "Public" : "Private"}
                                      </span>
                                    </span>
                                  </label>
                                ))}
                              </div>
                            )}
                          </fieldset>

                          <fieldset>
                            <legend className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                              Achievements
                            </legend>
                            {achievements.length === 0 ? (
                              <p className="mt-3 text-sm text-muted">
                                No achievements yet. Add one above.
                              </p>
                            ) : (
                              <div className="mt-3 space-y-2">
                                {achievements.map((achievement) => (
                                  <label
                                    key={achievement.id}
                                    className="flex cursor-pointer items-start gap-3 border border-line bg-canvas p-3 text-sm text-ink"
                                  >
                                    <input
                                      type="checkbox"
                                      name="achievementIds"
                                      value={achievement.id}
                                      defaultChecked={selection?.achievementIds.has(achievement.id)}
                                      className="mt-0.5 size-4 accent-[var(--color-accent)]"
                                    />
                                    <span>
                                      {achievement.title}
                                      <span className="mt-0.5 block text-xs text-muted">
                                        {achievement.is_public ? "Public" : "Private"}
                                      </span>
                                    </span>
                                  </label>
                                ))}
                              </div>
                            )}
                          </fieldset>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-4">
                          <button
                            type="submit"
                            className="inline-flex min-h-9 items-center justify-center rounded-xs bg-accent px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent-soft"
                          >
                            Save evidence
                          </button>
                          <p className="text-xs leading-5 text-muted">
                            Private evidence can stay linked; it is hidden from the public profile.
                          </p>
                        </div>
                      </details>
                    </form>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section aria-labelledby="achievements-heading" className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="achievements-heading" className="text-2xl font-medium text-ink">
              Your achievements
            </h2>
            <span className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
              {achievements.length} {achievements.length === 1 ? "achievement" : "achievements"}
            </span>
          </div>

          {achievements.length === 0 ? (
            <p className="mt-5 border border-line bg-surface p-5 text-sm leading-6 text-muted">
              No achievements yet. Add one above to give your skills more evidence.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {achievements.map((achievement) => {
                const issued = formatPublishedDate(achievement.issued_on);

                return (
                  <article
                    key={achievement.id}
                    className="border border-line bg-surface p-5 sm:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="font-display text-2xl leading-snug text-ink">
                            {achievement.title}
                          </h3>
                          <EvidenceSourceBadge source={achievement.source} />
                        </div>
                        <p className="mt-2 text-xs text-muted">
                          {[achievement.issuer, issued].filter(Boolean).join(" · ") ||
                            "No issuer or date"}
                          {" · "}
                          {achievement.is_public ? "Public" : "Private"}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <form action={toggleAchievementVisibility}>
                          <input type="hidden" name="id" value={achievement.id} />
                          <input
                            type="hidden"
                            name="isPublic"
                            value={achievement.is_public ? "false" : "true"}
                          />
                          <button
                            type="submit"
                            className="inline-flex min-h-9 items-center justify-center rounded-xs border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                          >
                            {achievement.is_public ? "Make private" : "Make public"}
                          </button>
                        </form>
                        <DeleteAchievementForm achievementId={achievement.id} />
                      </div>
                    </div>

                    {achievement.description ? (
                      <p className="mt-4 text-sm leading-7 whitespace-pre-line text-muted">
                        {achievement.description}
                      </p>
                    ) : null}

                    {achievement.url ? (
                      <a
                        href={achievement.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="mt-4 inline-block max-w-full text-xs break-all text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
                      >
                        {formatWebsiteLabel(achievement.url)}
                      </a>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <p className="mt-10 max-w-3xl border-t border-line pt-5 text-xs leading-6 text-faint">
          Evidence is labelled by provenance. Skills and achievements you add here are
          self-reported. Imported and verified evidence will be labelled separately when those
          workflows are added.
        </p>
      </div>
    </section>
  );
}
