"use server";

import { currentUserHasRole } from "@/lib/auth/authorization";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import {
  mapProjectError,
  validateProject,
  type ProjectDbError,
  type ProjectFieldErrors,
  type ProjectInput,
} from "@/lib/validation/project";

export type ProjectFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: ProjectFieldErrors;
};

type ServerClient = Awaited<ReturnType<typeof createClient>>;

const PROJECT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readField(formData: FormData, name: keyof ProjectInput): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function projectInputFromFormData(formData: FormData): ProjectInput {
  return {
    title: readField(formData, "title"),
    summary: readField(formData, "summary"),
    repositoryUrl: readField(formData, "repositoryUrl"),
    demoUrl: readField(formData, "demoUrl"),
    videoUrl: readField(formData, "videoUrl"),
    status: readField(formData, "status"),
  };
}

function readProjectId(formData: FormData): string {
  const value = formData.get("id");

  return typeof value === "string" ? value.trim() : "";
}

function isPublicChecked(formData: FormData): boolean {
  return formData.get("isPublic") === "on";
}

function errorState(error: ProjectDbError): ProjectFormState {
  const mapped = mapProjectError(error);

  return {
    status: "error",
    message: mapped.message,
    fieldErrors: mapped.fieldErrors,
  };
}

async function revalidateProjectSurfaces(
  supabase: ServerClient,
  userId: string,
  projectId?: string,
) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("handle")
    .eq("id", userId)
    .maybeSingle();

  revalidatePath("/candidate");
  revalidatePath("/candidate/projects");
  revalidatePath("/candidate/evidence");

  if (projectId) {
    revalidatePath(`/candidate/projects/${projectId}`);
  }

  if (profile?.handle) {
    revalidatePath(`/${profile.handle}`);
  }
}

export async function saveProject(
  previousState: ProjectFormState,
  formData: FormData,
): Promise<ProjectFormState> {
  void previousState;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "error",
      message: "Your session has expired. Sign in again and retry.",
    };
  }

  if (!(await currentUserHasRole("candidate"))) {
    return {
      status: "error",
      message: "Only candidate accounts can manage candidate work.",
    };
  }

  const projectId = readProjectId(formData);

  if (projectId && !PROJECT_ID_PATTERN.test(projectId)) {
    return {
      status: "error",
      message: "That project could not be found. Go back to your projects and try again.",
    };
  }

  const { errors, values } = validateProject(projectInputFromFormData(formData));

  if (Object.keys(errors).length > 0) {
    return {
      status: "error",
      message: "Fix the highlighted fields and try again.",
      fieldErrors: errors,
    };
  }

  if (!values.title || !values.summary) {
    return {
      status: "error",
      message: "A project title and summary are required.",
    };
  }

  const payload = {
    title: values.title,
    summary: values.summary,
    repository_url: values.repositoryUrl,
    demo_url: values.demoUrl,
    video_url: values.videoUrl,
    status: values.status,
    is_public: isPublicChecked(formData),
  };

  if (projectId) {
    const { data, error } = await supabase
      .from("projects")
      .update(payload)
      .eq("id", projectId)
      .eq("profile_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) {
      return errorState(error);
    }

    if (!data) {
      return {
        status: "error",
        message: "That project could not be found, or you do not have permission to edit it.",
      };
    }

    await revalidateProjectSurfaces(supabase, user.id, projectId);
    redirect("/candidate/projects?status=updated");
  }

  const { data, error } = await supabase
    .from("projects")
    .insert({ profile_id: user.id, ...payload })
    .select("id")
    .maybeSingle();

  if (error) {
    return errorState(error);
  }

  if (!data) {
    return {
      status: "error",
      message: "The project could not be saved. Sign in again and retry.",
    };
  }

  await revalidateProjectSurfaces(supabase, user.id);
  redirect("/candidate/projects?status=created");
}

export async function deleteProject(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  if (!(await currentUserHasRole("candidate"))) {
    redirect("/account?error=role");
  }

  const projectId = readProjectId(formData);

  if (!PROJECT_ID_PATTERN.test(projectId)) {
    redirect("/candidate/projects?error=invalid");
  }

  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("profile_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    redirect("/candidate/projects?error=delete");
  }

  if (!data) {
    redirect("/candidate/projects?error=not-found");
  }

  await revalidateProjectSurfaces(supabase, user.id, projectId);
  redirect("/candidate/projects?status=deleted");
}
