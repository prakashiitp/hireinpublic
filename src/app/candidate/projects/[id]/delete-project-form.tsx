"use client";

import { deleteProject } from "@/app/candidate/projects/actions";

export function DeleteProjectForm({ projectId }: { projectId: string }) {
  return (
    <form
      action={deleteProject}
      onSubmit={(event) => {
        if (!window.confirm("Delete this project? This cannot be undone.")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={projectId} />
      <button
        type="submit"
        className="inline-flex min-h-11 items-center justify-center rounded-xs border border-accent/50 px-5 py-3 text-sm font-medium text-accent transition-colors hover:bg-accent/10"
      >
        Delete project
      </button>
    </form>
  );
}
