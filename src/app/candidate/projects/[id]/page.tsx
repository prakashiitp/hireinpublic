import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { DeleteProjectForm } from "@/app/candidate/projects/[id]/delete-project-form";
import { ProjectForm } from "@/app/candidate/projects/project-form";
import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { Eyebrow } from "@/components/ui/eyebrow";
import { getOwnProject } from "@/lib/projects/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Edit project — HireInPublic",
  robots: { index: false, follow: false },
};

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const { id } = await params;
  const project = await getOwnProject(id);

  if (!project) {
    notFound();
  }

  return (
    <section className="border-b border-line">
      <div className="shell py-8 sm:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <Eyebrow>Work record</Eyebrow>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <h1 className="page-title">Edit project</h1>
              <ProjectStatusBadge status={project.status} />
            </div>
            <p className="mt-5 text-sm leading-6 text-muted">
              Update the project details or change whether it appears on your public profile.
            </p>
          </div>

          <Link href="/candidate/projects" className="button-secondary">
            Back to projects
          </Link>
        </div>

        <div className="mt-10 max-w-3xl">
          <ProjectForm project={project} submitLabel="Save changes" />

          <section
            aria-labelledby="delete-project-heading"
            className="mt-12 border border-accent/30 bg-accent/5 p-6"
          >
            <h2 id="delete-project-heading" className="text-xl font-medium text-ink">
              Delete project
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
              Deleting removes this project from your work record and from your public profile. This
              cannot be undone.
            </p>
            <div className="mt-5">
              <DeleteProjectForm projectId={project.id} />
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
