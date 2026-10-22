"use server";

import { currentUserHasRole } from "@/lib/auth/authorization";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation/id";
import {
  TASK_STATUSES,
  mapTaskError,
  validateTask,
  type TaskDbError,
  type TaskFieldErrors,
  type TaskInput,
} from "@/lib/validation/task";
import type { TaskStatus } from "@/lib/supabase/database.types";

export type TaskFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: TaskFieldErrors;
};

type ServerClient = Awaited<ReturnType<typeof createClient>>;

function readField(formData: FormData, name: keyof TaskInput): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function taskInputFromFormData(formData: FormData): TaskInput {
  return {
    title: readField(formData, "title"),
    description: readField(formData, "description"),
    status: readField(formData, "status"),
    careerTrack: readField(formData, "careerTrack"),
    targetDate: readField(formData, "targetDate"),
    evidenceUrl: readField(formData, "evidenceUrl"),
    reflection: readField(formData, "reflection"),
    isPublic: formData.get("isPublic") === "on",
  };
}

function readTaskId(formData: FormData): string {
  const value = formData.get("id");

  return typeof value === "string" ? value.trim() : "";
}

function isTaskStatus(value: string): value is TaskStatus {
  return (TASK_STATUSES as readonly string[]).includes(value);
}

function errorState(error: TaskDbError): TaskFormState {
  const mapped = mapTaskError(error);

  return {
    status: "error",
    message: mapped.message,
    fieldErrors: mapped.fieldErrors,
  };
}

async function revalidateTaskSurfaces(supabase: ServerClient, userId: string) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("handle")
    .eq("id", userId)
    .maybeSingle();

  revalidatePath("/candidate");
  revalidatePath("/candidate/tasks");

  if (profile?.handle) {
    revalidatePath(`/${profile.handle}`);
  }
}

export async function saveTask(
  previousState: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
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

  const taskId = readTaskId(formData);

  if (taskId && !isUuid(taskId)) {
    return {
      status: "error",
      message: "That task could not be found. Go back to your tasks and try again.",
    };
  }

  const { errors, values } = validateTask(taskInputFromFormData(formData));

  if (Object.keys(errors).length > 0) {
    return {
      status: "error",
      message: "Fix the highlighted fields and try again.",
      fieldErrors: errors,
    };
  }

  if (!values.title) {
    return {
      status: "error",
      message: "A task title is required.",
    };
  }

  const payload = {
    title: values.title,
    description: values.description,
    status: values.status,
    career_track: values.careerTrack,
    target_date: values.targetDate,
    evidence_url: values.evidenceUrl,
    reflection: values.reflection,
    is_public: values.isPublic,
  };

  if (taskId) {
    const { data, error } = await supabase
      .from("tasks")
      .update(payload)
      .eq("id", taskId)
      .eq("profile_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) {
      return errorState(error);
    }

    if (!data) {
      return {
        status: "error",
        message: "That task could not be found, or you do not have permission to edit it.",
      };
    }

    await revalidateTaskSurfaces(supabase, user.id);
    redirect("/candidate/tasks?status=updated");
  }

  const { data, error } = await supabase
    .from("tasks")
    .insert({ profile_id: user.id, ...payload })
    .select("id")
    .maybeSingle();

  if (error) {
    return errorState(error);
  }

  if (!data) {
    return {
      status: "error",
      message: "The task could not be saved. Sign in again and retry.",
    };
  }

  await revalidateTaskSurfaces(supabase, user.id);
  redirect("/candidate/tasks?status=created");
}

export async function setTaskStatus(formData: FormData) {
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

  const taskId = readTaskId(formData);

  if (!isUuid(taskId)) {
    redirect("/candidate/tasks?error=invalid");
  }

  const status = readField(formData, "status");

  if (!isTaskStatus(status)) {
    redirect("/candidate/tasks?error=invalid");
  }

  const { data, error } = await supabase
    .from("tasks")
    .update({ status })
    .eq("id", taskId)
    .eq("profile_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    redirect("/candidate/tasks?error=status");
  }

  if (!data) {
    redirect("/candidate/tasks?error=not-found");
  }

  await revalidateTaskSurfaces(supabase, user.id);
  redirect(`/candidate/tasks?status=status-${status}`);
}

export async function toggleTaskVisibility(formData: FormData) {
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

  const taskId = readTaskId(formData);

  if (!isUuid(taskId)) {
    redirect("/candidate/tasks?error=invalid");
  }

  const isPublic = formData.get("isPublic") === "true";
  const { data, error } = await supabase
    .from("tasks")
    .update({ is_public: isPublic })
    .eq("id", taskId)
    .eq("profile_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    redirect("/candidate/tasks?error=toggle");
  }

  if (!data) {
    redirect("/candidate/tasks?error=not-found");
  }

  await revalidateTaskSurfaces(supabase, user.id);
  redirect(`/candidate/tasks?status=${isPublic ? "task-public" : "task-private"}`);
}

export async function deleteTask(formData: FormData) {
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

  const taskId = readTaskId(formData);

  if (!isUuid(taskId)) {
    redirect("/candidate/tasks?error=invalid");
  }

  const { data, error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .eq("profile_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    redirect("/candidate/tasks?error=delete");
  }

  if (!data) {
    redirect("/candidate/tasks?error=not-found");
  }

  await revalidateTaskSurfaces(supabase, user.id);
  redirect("/candidate/tasks?status=deleted");
}
