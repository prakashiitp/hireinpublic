import { cache } from "react";

import { getOwnProfile } from "@/lib/profile/queries";
import { createClient } from "@/lib/supabase/server";
import type { MeetingStatus, UserRole } from "@/lib/supabase/database.types";

const MEETING_SELECT =
  "id, recruiter_id, candidate_handle, title, agenda, location_url, starts_at, duration_minutes, status, responded_at, created_at, updated_at";

export type MeetingRecord = {
  id: string;
  recruiterId: string;
  candidateHandle: string;
  title: string;
  agenda: string | null;
  locationUrl: string | null;
  startsAt: string;
  durationMinutes: number;
  status: MeetingStatus;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MeetingCounterparty = {
  id: string;
  handle: string | null;
  displayName: string | null;
  headline: string | null;
  avatarUrl: string | null;
  role: UserRole;
};

export type MeetingView = MeetingRecord & {
  /** `outgoing` when the signed-in user sent the request. */
  direction: "incoming" | "outgoing";
  counterparty: MeetingCounterparty | null;
};

type MeetingRow = {
  id: string;
  recruiter_id: string;
  candidate_handle: string;
  title: string;
  agenda: string | null;
  location_url: string | null;
  starts_at: string;
  duration_minutes: number;
  status: MeetingStatus;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
};

function toMeetingRecord(row: MeetingRow): MeetingRecord {
  return {
    id: row.id,
    recruiterId: row.recruiter_id,
    candidateHandle: row.candidate_handle,
    title: row.title,
    agenda: row.agenda,
    locationUrl: row.location_url,
    startsAt: row.starts_at,
    durationMinutes: row.duration_minutes,
    status: row.status,
    respondedAt: row.responded_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * The minimal identity of everyone the caller shares a meeting with. The view is
 * authenticated-only and filtered by auth.uid(), so this never widens access.
 */
async function getCounterparties(): Promise<Map<string, MeetingCounterparty>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("meeting_participants")
    .select("id, handle, display_name, headline, avatar_url, role");

  if (error || !data) return new Map();

  return new Map(
    data.map((row) => [
      row.id,
      {
        id: row.id,
        handle: row.handle,
        displayName: row.display_name,
        headline: row.headline,
        avatarUrl: row.avatar_url,
        role: row.role,
      },
    ]),
  );
}

function resolveCounterparty(
  meeting: MeetingRecord,
  direction: MeetingView["direction"],
  counterparties: Map<string, MeetingCounterparty>,
): MeetingCounterparty | null {
  if (direction === "incoming") {
    return counterparties.get(meeting.recruiterId) ?? null;
  }

  for (const participant of counterparties.values()) {
    if (participant.handle && participant.handle === meeting.candidateHandle) {
      return participant;
    }
  }

  return null;
}

/**
 * Every meeting the signed-in user is part of, soonest first. RLS already limits
 * the result to the two participants; the direction is derived from who sent it.
 */
export const getMyMeetings = cache(async (): Promise<MeetingView[]> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from("meetings")
    .select(MEETING_SELECT)
    .order("starts_at", { ascending: true });

  if (error || !data) return [];

  const counterparties = await getCounterparties();

  return (data as MeetingRow[]).map((row) => {
    const meeting = toMeetingRecord(row);
    const direction: MeetingView["direction"] =
      meeting.recruiterId === user.id ? "outgoing" : "incoming";

    return {
      ...meeting,
      direction,
      counterparty: resolveCounterparty(meeting, direction, counterparties),
    };
  });
});

/**
 * The open request (proposed or accepted) a recruiter already has with a
 * candidate, so the profile page shows its state instead of a second form.
 */
export const getActiveMeetingWithHandle = cache(
  async (candidateHandle: string): Promise<MeetingRecord | null> => {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const { data, error } = await supabase
      .from("meetings")
      .select(MEETING_SELECT)
      .eq("recruiter_id", user.id)
      .eq("candidate_handle", candidateHandle)
      .in("status", ["proposed", "accepted"])
      .order("starts_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;

    return toMeetingRecord(data as MeetingRow);
  },
);

/**
 * Counts used by the account hub. `awaitingResponse` is the number of requests
 * addressed to this candidate that are still unanswered.
 */
export const getMeetingCounts = cache(
  async (): Promise<{ awaitingResponse: number; acceptedUpcoming: number }> => {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { awaitingResponse: 0, acceptedUpcoming: 0 };

    const profile = await getOwnProfile();
    const now = new Date().toISOString();
    const ownHandle = profile?.handle ?? "";

    const [awaiting, accepted] = await Promise.all([
      supabase
        .from("meetings")
        .select("id", { count: "exact", head: true })
        .eq("candidate_handle", ownHandle)
        .eq("status", "proposed"),
      supabase
        .from("meetings")
        .select("id", { count: "exact", head: true })
        .eq("status", "accepted")
        .gte("starts_at", now),
    ]);

    return {
      awaitingResponse: awaiting.count ?? 0,
      acceptedUpcoming: accepted.count ?? 0,
    };
  },
);
