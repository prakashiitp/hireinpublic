import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { EvidenceSourceBadge } from "@/components/evidence/source-badge";
import { MeetingPanel } from "@/components/meetings/meeting-panel";
import { ProfileHeader } from "@/components/profile/profile-header";
import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { ShortlistPanel } from "@/components/recruiter/shortlist-panel";
import { TaskStatusBadge } from "@/components/tasks/task-status-badge";
import { Eyebrow } from "@/components/ui/eyebrow";
import {
  getPublicAchievements,
  getPublicSkillEvidence,
  getPublicSkills,
  type PublicSkillEvidence,
} from "@/lib/evidence/queries";
import { getActiveMeetingWithHandle } from "@/lib/meetings/queries";
import { formatPublishedDate, formatTrack, formatWebsiteLabel } from "@/lib/profile/format";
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

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="max-w-4xl">
          <ProfileHeader profile={profile} />

          {canRecruit ? (
            <>
              <ShortlistPanel
                handle={handle}
                displayName={profile.display_name ?? `@${handle}`}
                signedIn={Boolean(user)}
                entry={shortlistEntry}
              />

              <MeetingPanel
                handle={handle}
                displayName={displayName}
                signedIn={Boolean(user)}
                isOwnProfile={isOwnProfile}
                active={activeMeeting}
              />
            </>
          ) : null}

          {profile.bio ? (
            <div className="mt-10 border-t border-line pt-8">
              <Eyebrow>About</Eyebrow>
              <p className="mt-5 text-base leading-8 whitespace-pre-line text-muted">
                {profile.bio}
              </p>
            </div>
          ) : null}

          {tasks.length > 0 ? (
            <div className="mt-10 border-t border-line pt-8">
              <Eyebrow>Work log</Eyebrow>
              <ol className="mt-6 space-y-4">
                {tasks.map((task) => {
                  const completed = formatPublishedDate(task.completed_at);
                  const target = formatPublishedDate(task.target_date);
                  const track = formatTrack(task.career_track);
                  const meta = [
                    track,
                    task.status === "completed" && completed ? `Completed ${completed}` : null,
                    task.status !== "completed" && target ? `Target ${target}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <li key={task.id} className="border border-line bg-surface p-5 sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <h2 className="font-display text-2xl leading-snug text-ink">
                          {task.title}
                        </h2>
                        <TaskStatusBadge status={task.status} />
                      </div>

                      {meta ? <p className="mt-2 text-sm leading-6 text-muted">{meta}</p> : null}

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
            </div>
          ) : null}

          {skills.length > 0 ? (
            <div className="mt-10 border-t border-line pt-8">
              <Eyebrow>Skills and evidence</Eyebrow>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {skills.map((skill) => {
                  const links = evidenceBySkill.get(skill.id) ?? [];

                  return (
                    <article key={skill.id} className="border border-line bg-surface p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <h2 className="font-display text-2xl leading-snug text-ink">
                          {skill.name}
                        </h2>
                        <EvidenceSourceBadge source={skill.source} />
                      </div>

                      {links.length > 0 ? (
                        <ul className="mt-4 space-y-2 border-t border-line pt-4 text-sm leading-6">
                          {links.map((link) => (
                            <li key={`${link.skill_id}-${link.project_id ?? link.achievement_id}`}>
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
            </div>
          ) : null}

          {achievements.length > 0 ? (
            <div className="mt-10 border-t border-line pt-8">
              <Eyebrow>Achievements</Eyebrow>
              <div className="mt-6 grid gap-4">
                {achievements.map((achievement) => {
                  const issued = formatPublishedDate(achievement.issued_on);
                  const context = [achievement.issuer, issued].filter(Boolean).join(" · ");

                  return (
                    <article
                      key={achievement.id}
                      id={`achievement-${achievement.id}`}
                      className="scroll-mt-24 border border-line bg-surface p-5 sm:p-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h2 className="font-display text-2xl leading-snug text-ink">
                            {achievement.title}
                          </h2>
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
            </div>
          ) : null}

          {projects.length > 0 ? (
            <div className="mt-10 border-t border-line pt-8">
              <Eyebrow>Projects</Eyebrow>
              <div className="mt-6 grid gap-4">
                {projects.map((project) => (
                  <article
                    key={project.id}
                    id={`project-${project.id}`}
                    className="scroll-mt-24 border border-line bg-surface p-5 sm:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <h2 className="font-display text-2xl leading-snug text-ink">
                        {project.title}
                      </h2>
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
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
