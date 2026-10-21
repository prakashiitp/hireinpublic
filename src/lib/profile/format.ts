import type {
  AvailabilityStatus,
  CareerTrack,
  ExperienceLevel,
  WorkMode,
} from "@/lib/supabase/database.types";
import type { TargetRole } from "@/lib/validation/profile";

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

export const experienceLevelLabels: Record<ExperienceLevel, string> = {
  student: "Student",
  intern: "Internship",
  entry: "Entry level",
  mid: "Mid level",
  senior: "Senior",
};

export const workModeLabels: Record<WorkMode, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "Onsite",
};

export const targetRoleLabels: Record<TargetRole, string> = {
  frontend_engineering: "Frontend engineering",
  backend_engineering: "Backend engineering",
  full_stack_engineering: "Full-stack engineering",
  mobile_engineering: "Mobile engineering",
  ai_ml_engineering: "AI / ML engineering",
  data_science: "Data science",
  data_engineering: "Data engineering",
  cloud_devops: "Cloud / DevOps",
  security_engineering: "Security engineering",
  product_management: "Product management",
  product_design: "Product design",
  research: "Research",
  other: "Other",
};

/**
 * Turns a stored target-role slug into a readable label. The fallback keeps
 * older or admin-seeded values readable even if the role catalogue changes.
 */
export function formatTargetRole(value: string): string {
  const label = targetRoleLabels[value as TargetRole];

  if (label) return label;

  const readable = value.replace(/[_-]+/g, " ").trim();

  return readable ? readable.replace(/\b\w/g, (character) => character.toUpperCase()) : "Role";
}

export function formatTrack(value: CareerTrack | null): string | null {
  return value ? careerTrackLabels[value] : null;
}

export function formatAvailability(value: AvailabilityStatus | null): string | null {
  return value ? availabilityLabels[value] : null;
}

export function formatExperienceLevel(value: ExperienceLevel | null): string | null {
  return value ? experienceLevelLabels[value] : null;
}

/**
 * Joins the stored work modes into one readable line, for example
 * "Remote · Hybrid". Returns null when the candidate has not set any.
 */
export function formatWorkModes(values: readonly WorkMode[] | null | undefined): string | null {
  if (!values || values.length === 0) return null;

  return values.map((value) => workModeLabels[value]).join(" · ");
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
