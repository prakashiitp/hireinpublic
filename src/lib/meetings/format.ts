import type { MeetingStatus } from "@/lib/supabase/database.types";

export const meetingStatusLabels: Record<MeetingStatus, string> = {
  proposed: "Proposed",
  accepted: "Confirmed",
  declined: "Declined",
  cancelled: "Cancelled",
};

const utcFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

/**
 * Deterministic fallback used on the server and before the client hydrates.
 * The rendered `<time>` element upgrades itself to the viewer's local clock.
 */
export function formatMeetingTimeUtc(iso: string): string {
  return `${utcFormatter.format(new Date(iso))} UTC`;
}

export function formatMeetingDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

/**
 * Status wording that depends on which side of the request you are on. A
 * proposed meeting is never described as confirmed on either side.
 */
export function describeMeetingStatus(
  status: MeetingStatus,
  direction: "incoming" | "outgoing",
): string {
  if (status === "proposed") {
    return direction === "incoming" ? "Needs your response" : "Waiting for their response";
  }

  return meetingStatusLabels[status];
}

/** Only an accepted meeting is a real booking. */
export function isMeetingConfirmed(status: MeetingStatus): boolean {
  return status === "accepted";
}
