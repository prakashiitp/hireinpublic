import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import type { ReactNode } from "react";

import { EvidenceSourceBadge } from "@/components/evidence/source-badge";
import { MeetingPanel } from "@/components/meetings/meeting-panel";
import { ProfileHeader } from "@/components/profile/profile-header";
import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { ShortlistPanel } from "@/components/recruiter/shortlist-panel";
import { TaskStatusBadge } from "@/components/tasks/task-status-badge";
import {
  getPublicAchievements,
  getPublicSkillEvidence,
  getPublicSkills,
  type PublicSkillEvidence,
} from "@/lib/evidence/queries";
import { getActiveMeetingWithHandle } from "@/lib/meetings/queries";
import {
  formatAvailability,
  formatExperienceLevel,
  formatPublishedDate,
  formatTrack,
  formatWebsiteLabel,
  formatWorkModes,
} from "@/lib/profile/format";
import { getOwnProfile, getPublicProfile, getShortlistEntry } from "@/lib/profile/queries";
import { getPublicProjects } from "@/lib/projects/queries";
import { createClient } from "@/lib/supabase/server";
import { getPublicTasks } from "@/lib/tasks/queries";
import { isValidHandle, normalizeHandle } from "@/lib/validation/profile";

type PublicProfilePageProps = {
  params: Promise<{ handle: string }>;
};

function groupEvidenceBySkill(evidence: PublicSkillEvidence[]): Map<string, PublicSkillEvidence[]> {
  const grouped = new Map<string, PublicSkillEvidence[]>();

  for (const item of evidence) {
    const existing = grouped.get(item.skill_id);

    if (existing) {
      existing.push(item);
    } else {
      grouped.set(item.skill_id, [item]);
    }
  }

  return grouped;
}

async function resolveHandle(params: PublicProfilePageProps["params"]) {
  const { handle: raw } = await params;
  const handle = normalizeHandle(raw);

  return {
    handle,
    valid: isValidHandle(handle),
    changed: raw !== handle,
  };
}

function ProfileSection({
  id,
  label,
  title,
  count,
  children,
}: {
  id?: string;
  label: string;
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 border border-line bg-surface p-5 sm:p-8"
      aria-labelledby={id ? `${id}-heading` : undefined}
    >
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">{label}</p>
          <h2
            id={id ? `${id}-heading` : undefined}
            className="mt-1 font-display text-2xl leading-tight text-ink sm:text-3xl"
          >
            {title}
          </h2>
        </div>
        {typeof count === "number" ? (
          <span className="border border-line-strong px-2 py-1 font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
            {count} public
          </span>
        ) : null}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function DetailRow({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;

  return (
    <div className="flex gap-4 py-3 text-sm">
      <dt className="w-28 shrink-0 text-faint">{label}</dt>
      <dd className="min-w-0 text-ink">{value}</dd>
    </div>
  );
}

export async function generateMetadata({ params }: PublicProfilePageProps): Promise<Metadata> {
  const { handle, valid } = await resolveHandle(params);

  if (!valid) {
    return {
      title: "Profile not found — HireInPublic",
      robots: { index: false, follow: false },
    };
  }

  const profile = await getPublicProfile(handle);

  if (!profile) {
    return {
      title: "Profile not found — HireInPublic",
      robots: { index: false, follow: false },
    };
  }

  const name = profile.display_name ?? `@${handle}`;
  const description =
    profile.headline?.trim() ||
    profile.bio?.replace(/\s+/g, " ").trim().slice(0, 160) ||
    `View ${name}'s public profile on HireInPublic.`;

  return {
    title: `${name} — HireInPublic`,
    description,
    alternates: { canonical: `/${handle}` },
    openGraph: {
      title: `${name} — HireInPublic`,
      description,
      type: "profile",
      url: `/${handle}`,
    },
    robots: { index: true, follow: true },
  };
}

export default async function PublicProfilePage({ params }: PublicProfilePageProps) {
  const { handle, valid, changed } = await resolveHandle(params);

  if (!valid) {
    notFound();
  }

  if (changed) {
    permanentRedirect(`/${handle}`);
  }

  const [profile, projects, tasks, skills, achievements, evidence] = await Promise.all([
    getPublicProfile(handle),
    getPublicProjects(handle),
    getPublicTasks(handle),
    getPublicSkills(handle),
    getPublicAchievements(handle),
    getPublicSkillEvidence(handle),
  ]);

  if (!profile) {
    notFound();
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const ownProfile = user ? await getOwnProfile() : null;
  const isOwnProfile = ownProfile?.handle === handle;
  // Recruiter tools are for signed-out visitors (who see a sign-in prompt) and
  // signed-in recruiters. A signed-in candidate must never see shortlist or
  // meeting controls, even on another candidate's page.
  const canRecruit =
    !user ||
    Boolean(
      ownProfile?.role === "recruiter" &&
      ownProfile.role_selected_at &&
      ownProfile.onboarding_completed_at &&
      !isOwnProfile,
    );
  const shortlistEntry = canRecruit ? await getShortlistEntry(handle) : null;
  const activeMeeting = canRecruit ? await getActiveMeetingWithHandle(handle) : null;
  const displayName = profile.display_name ?? `@${handle}`;
  const evidenceBySkill = groupEvidenceBySkill(evidence);
  const track = formatTrack(profile.primary_track);
  const experienceLevel = formatExperienceLevel(profile.experience_level);
  const availability = formatAvailability(profile.availability);
  const workModes = formatWorkModes(profile.work_modes);
  const published = formatPublishedDate(profile.published_at);
  const interests = profile.interests ?? [];

  return (
    <section className="border-b border-line">
      <div className="shell py-6 sm:py-8">
        <div className="mx-auto max-w-6xl">
          <div className="overflow-hidden border border-line bg-surface">
            <div className="relative h-20 overflow-hidden border-b border-line bg-raised sm:h-28">
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[linear-gradient(120deg,color-mix(in_oklab,var(--color-accent)_22%,transparent),transparent_55%,color-mix(in_oklab,var(--color-verified)_14%,transparent))]"
              />
              <div aria-hidden="true" className="hero-grid absolute inset-0 opacity-50" />
            </div>
            <div className="px-5 pb-6 sm:px-8 sm:pb-8">
              <div className="-mt-12 sm:-mt-14">
                <ProfileHeader profile={profile} />
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
            <div className="min-w-0 space-y-6">
              {profile.bio ? (
                <ProfileSection id="about" label="About" title="The work behind the profile">
                  <p className="text-base leading-8 whitespace-pre-line text-muted">
                    {profile.bio}
                  </p>
                </ProfileSection>
              ) : null}

              {projects.length > 0 ? (
                <ProfileSection
                  id="projects"
                  label="Selected work"
                  title="Projects"
                  count={projects.length}
                >
                  <div className="grid gap-4">
                    {projects.map((project) => (
                      <article
                        key={project.id}
                        id={`project-${project.id}`}
                        className="scroll-mt-24 border border-line bg-raised p-5 sm:p-6"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <h3 className="font-display text-2xl leading-snug text-ink">
                            {project.title}
                          </h3>
                          <ProjectStatusBadge status={project.status} />
                        </div>

                        <p className="mt-3 text-sm leading-7 whitespace-pre-line text-muted">
                          {project.summary}
                        </p>

                        {project.repository_url || project.demo_url || project.video_url ? (
                          <div className="mt-5 flex flex-wrap gap-3">
                            {project.repository_url ? (
                              <a
                                href={project.repository_url}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="inline-flex max-w-full items-center gap-2 border border-line-strong px-3 py-2 text-xs break-all text-ink transition-colors hover:border-accent hover:text-accent"
                              >
                                <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                                Repository: {formatWebsiteLabel(project.repository_url)}
                              </a>
                            ) : null}

                            {project.demo_url ? (
                              <a
                                href={project.demo_url}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="inline-flex max-w-full items-center gap-2 border border-line-strong px-3 py-2 text-xs break-all text-ink transition-colors hover:border-accent hover:text-accent"
                              >
                                <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                                Demo: {formatWebsiteLabel(project.demo_url)}
                              </a>
                            ) : null}

                            {project.video_url ? (
                              <a
                                href={project.video_url}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="inline-flex max-w-full items-center gap-2 border border-line-strong px-3 py-2 text-xs break-all text-ink transition-colors hover:border-accent hover:text-accent"
                              >
                                <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                                Video: {formatWebsiteLabel(project.video_url)}
                              </a>
                            ) : null}
                          </div>
                        ) : null}
                      </article>
                    ))}
                  </div>
                </ProfileSection>
              ) : null}

              {skills.length > 0 ? (
                <ProfileSection
                  id="skills"
                  label="Skills and evidence"
                  title="What they can show"
                  count={skills.length}
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    {skills.map((skill) => {
                      const links = evidenceBySkill.get(skill.id) ?? [];

                      return (
                        <article key={skill.id} className="border border-line bg-raised p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <h3 className="font-display text-2xl leading-snug text-ink">
                              {skill.name}
                            </h3>
                            <EvidenceSourceBadge source={skill.source} />
                          </div>

                          {links.length > 0 ? (
                            <ul className="mt-4 space-y-2 border-t border-line pt-4 text-sm leading-6">
                              {links.map((link) => (
                                <li
                                  key={`${link.skill_id}-${link.project_id ?? link.achievement_id}`}
                                >
                                  {link.project_id ? (
                                    <a
                                      href={`#project-${link.project_id}`}
                                      className="text-ink underline-offset-4 transition-colors hover:text-accent hover:underline"
                                    >
                                      Project: {link.project_title ?? "Public project"}
                                    </a>
                                  ) : link.achievement_id ? (
                                    <a
                                      href={`#achievement-${link.achievement_id}`}
                                      className="text-ink underline-offset-4 transition-colors hover:text-accent hover:underline"
                                    >
                                      Achievement: {link.achievement_title ?? "Public achievement"}
                                    </a>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-4 border-t border-line pt-4 text-sm leading-6 text-muted">
                              No public evidence linked yet.
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </ProfileSection>
              ) : null}

              {tasks.length > 0 ? (
                <ProfileSection
                  id="work-log"
                  label="Work log"
                  title="Recent progress"
                  count={tasks.length}
                >
                  <ol className="space-y-4">
                    {tasks.map((task) => {
                      const completed = formatPublishedDate(task.completed_at);
                      const target = formatPublishedDate(task.target_date);
                      const taskTrack = formatTrack(task.career_track);
                      const meta = [
                        taskTrack,
                        task.status === "completed" && completed ? `Completed ${completed}` : null,
                        task.status !== "completed" && target ? `Target ${target}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ");

                      return (
                        <li key={task.id} className="border border-line bg-raised p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <h3 className="font-display text-2xl leading-snug text-ink">
                              {task.title}
                            </h3>
                            <TaskStatusBadge status={task.status} />
                          </div>

                          {meta ? (
                            <p className="mt-2 text-sm leading-6 text-muted">{meta}</p>
                          ) : null}

                          {task.description ? (
                            <p className="mt-3 text-sm leading-7 whitespace-pre-line text-muted">
                              {task.description}
                            </p>
                          ) : null}

                          {task.reflection ? (
                            <div className="mt-4 border-l-2 border-line pl-4">
                              <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                                Reflection
                              </p>
                              <p className="mt-1 text-sm leading-7 whitespace-pre-line text-muted">
                                {task.reflection}
                              </p>
                            </div>
                          ) : null}

                          {task.evidence_url ? (
                            <a
                              href={task.evidence_url}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="mt-4 inline-flex max-w-full items-center gap-2 border border-line-strong px-3 py-2 text-xs break-all text-ink transition-colors hover:border-accent hover:text-accent"
                            >
                              <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                              Evidence: {formatWebsiteLabel(task.evidence_url)}
                            </a>
                          ) : null}
                        </li>
                      );
                    })}
                  </ol>
                </ProfileSection>
              ) : null}

              {achievements.length > 0 ? (
                <ProfileSection
                  id="achievements"
                  label="Achievements"
                  title="Recognised work"
                  count={achievements.length}
                >
                  <div className="grid gap-4">
                    {achievements.map((achievement) => {
                      const issued = formatPublishedDate(achievement.issued_on);
                      const context = [achievement.issuer, issued].filter(Boolean).join(" · ");

                      return (
                        <article
                          key={achievement.id}
                          id={`achievement-${achievement.id}`}
                          className="scroll-mt-24 border border-line bg-raised p-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h3 className="font-display text-2xl leading-snug text-ink">
                                {achievement.title}
                              </h3>
                              {context ? (
                                <p className="mt-2 text-sm leading-6 text-muted">{context}</p>
                              ) : null}
                            </div>
                            <EvidenceSourceBadge source={achievement.source} />
                          </div>

                          {achievement.description ? (
                            <p className="mt-3 text-sm leading-7 whitespace-pre-line text-muted">
                              {achievement.description}
                            </p>
                          ) : null}

                          {achievement.url ? (
                            <a
                              href={achievement.url}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="mt-4 inline-flex max-w-full items-center gap-2 border border-line-strong px-3 py-2 text-xs break-all text-ink transition-colors hover:border-accent hover:text-accent"
                            >
                              <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                              Evidence: {formatWebsiteLabel(achievement.url)}
                            </a>
                          ) : null}
                        </article>
                      );
                    })}
                  </div>
                </ProfileSection>
              ) : null}

              {!profile.bio &&
              projects.length === 0 &&
              skills.length === 0 &&
              tasks.length === 0 &&
              achievements.length === 0 ? (
                <div className="border border-line bg-surface p-8 text-center">
                  <p className="font-display text-2xl text-ink">No public work yet</p>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
                    {displayName} has published their profile but has not made any work public yet.
                  </p>
                </div>
              ) : null}
            </div>

            <aside className="space-y-6 lg:sticky lg:top-24">
              <section className="border border-line bg-surface p-6">
                <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
                  Profile details
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 border-b border-line pb-4">
                  <div>
                    <p className="font-display text-2xl text-ink">{profile.project_count ?? 0}</p>
                    <p className="mt-1 text-[10px] tracking-[0.1em] text-faint uppercase">
                      Projects
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-2xl text-ink">{profile.skill_count ?? 0}</p>
                    <p className="mt-1 text-[10px] tracking-[0.1em] text-faint uppercase">Skills</p>
                  </div>
                  <div>
                    <p className="font-display text-2xl text-ink">{profile.task_count ?? 0}</p>
                    <p className="mt-1 text-[10px] tracking-[0.1em] text-faint uppercase">
                      Updates
                    </p>
                  </div>
                </div>

                <dl className="divide-y divide-line">
                  <DetailRow label="Track" value={track} />
                  <DetailRow label="Experience" value={experienceLevel} />
                  <DetailRow label="Availability" value={availability} />
                  <DetailRow label="Arrangement" value={workModes} />
                  <DetailRow label="Location" value={profile.location} />
                  <DetailRow
                    label="Website"
                    value={profile.website_url ? formatWebsiteLabel(profile.website_url) : null}
                  />
                  <DetailRow label="Published" value={published} />
                </dl>

                {interests.length > 0 ? (
                  <div className="border-t border-line pt-4">
                    <p className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
                      Interests
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {interests.map((interest) => (
                        <span
                          key={interest}
                          className="border border-line bg-raised px-2.5 py-1 text-xs text-ink"
                        >
                          {interest}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>

              {canRecruit ? (
                <ShortlistPanel
                  handle={handle}
                  displayName={profile.display_name ?? `@${handle}`}
                  signedIn={Boolean(user)}
                  entry={shortlistEntry}
                />
              ) : null}

              {canRecruit ? (
                <MeetingPanel
                  handle={handle}
                  displayName={displayName}
                  signedIn={Boolean(user)}
                  isOwnProfile={isOwnProfile}
                  active={activeMeeting}
                />
              ) : null}
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}
