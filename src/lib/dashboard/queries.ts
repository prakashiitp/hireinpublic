import { cache } from "react";

import { getMyMeetings, getMeetingCounts, type MeetingView } from "@/lib/meetings/queries";
import {
  getCandidateSummaries,
  getShortlist,
  type CandidateSummary,
  type ShortlistEntry,
} from "@/lib/profile/queries";
import { createClient } from "@/lib/supabase/server";

type Counts = {
  projects: number;
  publicProjects: number;
  skills: number;
  publicSkills: number;
  achievements: number;
  tasks: number;
  publicTasks: number;
};

async function countRows(
  table: "projects" | "skills" | "achievements" | "tasks",
  userId: string,
  publicOnly = false,
): Promise<number> {
  const supabase = await createClient();
  let query = supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("profile_id", userId);

  if (publicOnly) {
    query = query.eq("is_public", true);
  }

  const { count, error } = await query;

  return error ? 0 : (count ?? 0);
}

export type CandidateDashboard = {
  counts: Counts;
  meetings: { awaitingResponse: number; acceptedUpcoming: number };
};

export const getCandidateDashboard = cache(async (): Promise<CandidateDashboard> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      counts: {
        projects: 0,
        publicProjects: 0,
        skills: 0,
        publicSkills: 0,
        achievements: 0,
        tasks: 0,
        publicTasks: 0,
      },
      meetings: { awaitingResponse: 0, acceptedUpcoming: 0 },
    };
  }

  const [
    projects,
    publicProjects,
    skills,
    publicSkills,
    achievements,
    tasks,
    publicTasks,
    meetings,
  ] = await Promise.all([
    countRows("projects", user.id),
    countRows("projects", user.id, true),
    countRows("skills", user.id),
    countRows("skills", user.id, true),
    countRows("achievements", user.id),
    countRows("tasks", user.id),
    countRows("tasks", user.id, true),
    getMeetingCounts(),
  ]);

  return {
    counts: { projects, publicProjects, skills, publicSkills, achievements, tasks, publicTasks },
    meetings,
  };
});

export type RecruiterDashboard = {
  shortlist: ShortlistEntry[];
  notes: number;
  summaries: Map<string, CandidateSummary>;
  meetings: {
    proposed: number;
    acceptedUpcoming: number;
    next: MeetingView | null;
  };
};

export const getRecruiterDashboard = cache(async (): Promise<RecruiterDashboard> => {
  const [shortlist, allMeetings] = await Promise.all([getShortlist(), getMyMeetings()]);
  const summaries = await getCandidateSummaries(shortlist.map((entry) => entry.candidateHandle));

  const outgoing = allMeetings.filter((meeting) => meeting.direction === "outgoing");
  const proposed = outgoing.filter((meeting) => meeting.status === "proposed").length;
  const now = Date.now();
  const upcoming = outgoing
    .filter(
      (meeting) => meeting.status === "accepted" && new Date(meeting.startsAt).getTime() >= now,
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  return {
    shortlist,
    notes: shortlist.filter((entry) => Boolean(entry.note?.trim())).length,
    summaries,
    meetings: {
      proposed,
      acceptedUpcoming: upcoming.length,
      next: upcoming[0] ?? null,
    },
  };
});
