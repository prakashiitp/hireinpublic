import type { AvailabilityStatus, CareerTrack } from "@/lib/supabase/database.types";

export const careerTrackLabels: Record<CareerTrack, string> = {
  software: "Software development",
  ai_ml: "AI / ML",
  data_science: "Data science",
  research: "Research",
  cloud_devops: "Cloud / DevOps",
  security: "Security",
  design: "Design",
  other: "Other",
};

export const availabilityLabels: Record<AvailabilityStatus, string> = {
  open: "Open to work",
  open_to_opportunities: "Open to opportunities",
  not_looking: "Not looking right now",
};

export function formatTrack(value: CareerTrack | null): string | null {
  return value ? careerTrackLabels[value] : null;
}

export function formatAvailability(value: AvailabilityStatus | null): string | null {
  return value ? availabilityLabels[value] : null;
}

/**
 * Two-letter monogram for the profile header. Uses the first and last word so
 * "Mary Jane Watson" becomes "MW" rather than "MJ".
 */
export function getInitials(displayName: string | null): string {
  const words = displayName?.trim().split(/\s+/).filter(Boolean) ?? [];

  if (words.length === 0) return "?";

  const first = Array.from(words[0])[0] ?? "";
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? "") : "";

  return `${first}${last}`.toUpperCase();
}

export function formatPublishedDate(value: string | null): string | null {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatWebsiteLabel(value: string): string {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return "Website";
  }

  if (url.protocol !== "https:" || !url.hostname) {
    return "Website";
  }

  const path = `${url.pathname.replace(/\/$/, "")}${url.search}${url.hash}`;

  return `${url.host}${path}`;
}
