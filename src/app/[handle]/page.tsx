import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { ProfileHeader } from "@/components/profile/profile-header";
import { Eyebrow } from "@/components/ui/eyebrow";
import { formatWebsiteLabel } from "@/lib/profile/format";
import { getPublicProfile } from "@/lib/profile/queries";
import { formatProjectStatus } from "@/lib/projects/format";
import { getPublicProjects } from "@/lib/projects/queries";
import type { ProjectStatus } from "@/lib/supabase/database.types";
import { isValidHandle, normalizeHandle } from "@/lib/validation/profile";

type PublicProfilePageProps = {
  params: Promise<{ handle: string }>;
};

const projectStatusStyles: Record<ProjectStatus, string> = {
  planned: "border-line-strong bg-raised text-muted",
  in_progress: "border-warning/40 bg-warning/10 text-warning",
  done: "border-verified/40 bg-verified/10 text-verified",
};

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

  const [profile, projects] = await Promise.all([
    getPublicProfile(handle),
    getPublicProjects(handle),
  ]);

  if (!profile) {
    notFound();
  }

  return (
    <section className="border-b border-line">
      <div className="shell py-16 sm:py-20">
        <div className="max-w-4xl">
          <ProfileHeader profile={profile} />

          {profile.bio ? (
            <div className="mt-10 border-t border-line pt-8">
              <Eyebrow>About</Eyebrow>
              <p className="mt-5 text-base leading-8 whitespace-pre-line text-muted">
                {profile.bio}
              </p>
            </div>
          ) : null}

          {projects.length > 0 ? (
            <div className="mt-10 border-t border-line pt-8">
              <Eyebrow>Projects</Eyebrow>
              <div className="mt-6 grid gap-4">
                {projects.map((project) => (
                  <article key={project.id} className="border border-line bg-surface p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <h2 className="font-display text-2xl leading-snug text-ink">
                        {project.title}
                      </h2>
                      <span
                        className={`shrink-0 border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase ${projectStatusStyles[project.status]}`}
                      >
                        {formatProjectStatus(project.status)}
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-7 whitespace-pre-line text-muted">
                      {project.summary}
                    </p>

                    {project.repository_url || project.demo_url ? (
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
