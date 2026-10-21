import type {
  AvailabilityStatus,
  CareerTrack,
  ExperienceLevel,
  WorkMode,
} from "@/lib/supabase/database.types";

export const HANDLE_MIN_LENGTH = 3;
export const HANDLE_MAX_LENGTH = 30;
export const DISPLAY_NAME_MAX_LENGTH = 80;
export const HEADLINE_MAX_LENGTH = 120;
export const BIO_MAX_LENGTH = 600;
export const BIO_MAX_NEWLINES = 12;
export const LOCATION_MAX_LENGTH = 80;
export const WEBSITE_URL_MAX_LENGTH = 200;
export const TARGET_ROLE_MAX_COUNT = 5;
export const INTEREST_MAX_COUNT = 6;
export const INTEREST_MAX_LENGTH = 40;

export const CAREER_TRACKS = [
  "software",
  "ai_ml",
  "data_science",
  "research",
  "cloud_devops",
  "security",
  "design",
  "other",
] as const satisfies readonly CareerTrack[];

export const AVAILABILITY_STATUSES = [
  "open",
  "open_to_opportunities",
  "not_looking",
] as const satisfies readonly AvailabilityStatus[];

/**
 * Self-declared experience level. Kept deliberately simple: a recruiter filters
 * by seniority band, not by job titles. Keep in sync with experienceLevelLabels
 * in profile/format.ts.
 */
export const EXPERIENCE_LEVELS = [
  "student",
  "intern",
  "entry",
  "mid",
  "senior",
] as const satisfies readonly ExperienceLevel[];

/**
 * Work arrangements a candidate is open to. Recruiters filter discovery by
 * remote / hybrid / onsite. Keep in sync with workModeLabels in
 * profile/format.ts.
 */
export const WORK_MODES = ["remote", "hybrid", "onsite"] as const satisfies readonly WorkMode[];

export const WORK_MODE_MAX_COUNT = WORK_MODES.length;

/**
 * Target roles are intentionally narrower than career tracks. A candidate can
 * be on the software track while targeting frontend, backend or full-stack
 * roles. Keep this list in sync with targetRoleLabels in profile/format.ts.
 */
export const TARGET_ROLES = [
  "frontend_engineering",
  "backend_engineering",
  "full_stack_engineering",
  "mobile_engineering",
  "ai_ml_engineering",
  "data_science",
  "data_engineering",
  "cloud_devops",
  "security_engineering",
  "product_management",
  "product_design",
  "research",
  "other",
] as const;

export type TargetRole = (typeof TARGET_ROLES)[number];

/**
 * Lowercase ASCII handle: 3–30 characters, starts and ends alphanumeric,
 * contains only a-z, 0-9, dot, underscore and hyphen, and never repeats a
 * separator. The database enforces the same contract; this is the fast client
 * and server-side explanation.
 */
export const HANDLE_PATTERN = /^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/;

const HANDLE_CHARACTERS = /^[a-z0-9._-]+$/;
const FORBIDDEN_TEXT_CHARACTERS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\u202A-\u202E\u2066-\u2069\uFEFF]/;

export type ProfileInput = {
  handle: string;
  displayName: string;
  headline: string;
  bio: string;
  location: string;
  websiteUrl: string;
  avatarUrl: string;
  primaryTrack: string;
  availability: string;
  targetRoles: string[];
  interests: string;
  experienceLevel: string;
  workModes: string[];
};

export type NormalizedProfile = {
  handle: string | null;
  displayName: string | null;
  headline: string | null;
  bio: string | null;
  location: string | null;
  websiteUrl: string | null;
  avatarUrl: string | null;
  primaryTrack: CareerTrack | null;
  availability: AvailabilityStatus | null;
  targetRoles: TargetRole[];
  interests: string[];
  experienceLevel: ExperienceLevel | null;
  workModes: WorkMode[];
};

export type ProfileFieldErrors = Partial<Record<keyof ProfileInput, string>>;

export type ProfileValidationResult = {
  errors: ProfileFieldErrors;
  values: NormalizedProfile;
};

export type ProfileDbError = {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
};

export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@/, "").toLowerCase();
}

export function isValidHandle(raw: string): boolean {
  const handle = normalizeHandle(raw);
  const length = Array.from(handle).length;

  return (
    length >= HANDLE_MIN_LENGTH &&
    length <= HANDLE_MAX_LENGTH &&
    HANDLE_PATTERN.test(handle) &&
    /[a-z]/.test(handle) &&
    !/[._-]{2,}/.test(handle)
  );
}

export function validateHandle(raw: string): string | null {
  const handle = normalizeHandle(raw);
  const length = Array.from(handle).length;

  if (!handle) return "Enter a handle.";
  if (length < HANDLE_MIN_LENGTH) {
    return `Handle must be at least ${HANDLE_MIN_LENGTH} characters.`;
  }
  if (length > HANDLE_MAX_LENGTH) {
    return `Handle must be ${HANDLE_MAX_LENGTH} characters or fewer.`;
  }
  if (!/^[a-z0-9]/.test(handle) || !/[a-z0-9]$/.test(handle)) {
    return "Handle must start and end with a letter or number.";
  }
  if (!HANDLE_CHARACTERS.test(handle)) {
    return "Use lowercase letters, numbers, dots, hyphens or underscores.";
  }
  if (!/[a-z]/.test(handle)) {
    return "Handle must include at least one letter.";
  }
  if (/[._-]{2,}/.test(handle)) {
    return "Do not repeat dots, hyphens or underscores.";
  }

  return null;
}

export function hasForbiddenTextCharacters(value: string): boolean {
  return FORBIDDEN_TEXT_CHARACTERS.test(value);
}

export function validateSingleLine(value: string, label: string, maxLength: number): string | null {
  if (/[\r\n]/.test(value)) return `${label} must be on one line.`;
  if (hasForbiddenTextCharacters(value)) return `${label} contains unsupported characters.`;
  if (Array.from(value).length > maxLength) {
    return `${label} must be ${maxLength} characters or fewer.`;
  }

  return null;
}

function isValidWebsiteHostname(hostname: string): boolean {
  if (hostname.startsWith("[") || hostname.endsWith("]")) {
    return /^\[[0-9a-f:.]+\]$/i.test(hostname);
  }

  return hostname !== "" && !/^[._-]+$/.test(hostname);
}

export function validateWebsiteUrl(value: string, label = "Website URL"): string | null {
  if (Array.from(value).length > WEBSITE_URL_MAX_LENGTH) {
    return `${label} must be ${WEBSITE_URL_MAX_LENGTH} characters or fewer.`;
  }

  if (!value.startsWith("https://")) {
    return `${label} must start with https://.`;
  }

  if (/\s/.test(value) || hasForbiddenTextCharacters(value)) {
    return "Enter a valid https:// URL without spaces.";
  }

  const afterScheme = value.slice("https://".length);
  const authorityEnd = afterScheme.search(/[/?#]/);
  const authority = authorityEnd === -1 ? afterScheme : afterScheme.slice(0, authorityEnd);

  if (!authority) {
    return "Enter a valid https:// URL.";
  }

  if (authority.includes("@")) {
    return `${label} cannot include a username or password.`;
  }

  if (authority.includes("%")) {
    return "Enter a valid https:// URL.";
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return "Enter a valid https:// URL.";
  }

  if (url.protocol !== "https:") {
    return `${label} must start with https://.`;
  }

  if (url.username || url.password) {
    return `${label} cannot include a username or password.`;
  }

  if (!isValidWebsiteHostname(url.hostname)) {
    return "Enter a valid https:// URL.";
  }

  return null;
}

function isCareerTrack(value: string): value is CareerTrack {
  return (CAREER_TRACKS as readonly string[]).includes(value);
}

function isAvailabilityStatus(value: string): value is AvailabilityStatus {
  return (AVAILABILITY_STATUSES as readonly string[]).includes(value);
}

function isExperienceLevel(value: string): value is ExperienceLevel {
  return (EXPERIENCE_LEVELS as readonly string[]).includes(value);
}

function isWorkMode(value: string): value is WorkMode {
  return (WORK_MODES as readonly string[]).includes(value);
}

/**
 * De-duplicates and validates the work-mode set. Unknown values are rejected
 * rather than dropped so a stale form cannot silently save an empty set.
 */
export function validateWorkModes(raw: readonly string[]): {
  values: WorkMode[];
  error: string | null;
} {
  const values: WorkMode[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    const value = item.trim();

    if (!value || seen.has(value)) continue;

    if (!isWorkMode(value)) {
      return { values: [], error: "Choose valid work modes." };
    }

    seen.add(value);
    values.push(value);
  }

  if (values.length > WORK_MODE_MAX_COUNT) {
    return { values: [], error: `Choose up to ${WORK_MODE_MAX_COUNT} work modes.` };
  }

  return { values, error: null };
}

export function isTargetRole(value: string): value is TargetRole {
  return (TARGET_ROLES as readonly string[]).includes(value);
}

export function validateTargetRoles(raw: readonly string[]): {
  values: TargetRole[];
  error: string | null;
} {
  const values: TargetRole[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    const value = item.trim();

    if (!value || seen.has(value)) continue;

    if (!isTargetRole(value)) {
      return { values: [], error: "Choose valid target roles." };
    }

    seen.add(value);
    values.push(value);
  }

  if (values.length > TARGET_ROLE_MAX_COUNT) {
    return {
      values: [],
      error: `Choose up to ${TARGET_ROLE_MAX_COUNT} target roles.`,
    };
  }

  return { values, error: null };
}

export function parseInterests(raw: string): {
  values: string[];
  error: string | null;
} {
  const values: string[] = [];
  const seen = new Set<string>();
  const parts = raw
    .split(/[,\n]/)
    .map((part) => part.trim())
    .filter(Boolean);

  for (const interest of parts) {
    const key = interest.toLocaleLowerCase("en");

    if (seen.has(key)) continue;

    const error = validateSingleLine(interest, "Interest", INTEREST_MAX_LENGTH);

    if (error) return { values: [], error };

    seen.add(key);
    values.push(interest);
  }

  if (values.length > INTEREST_MAX_COUNT) {
    return {
      values: [],
      error: `Choose up to ${INTEREST_MAX_COUNT} interests.`,
    };
  }

  return { values, error: null };
}

/**
 * Validates and normalizes a profile form payload. Empty optional fields become
 * null so the database sees a clean value rather than an empty string.
 */
export function validateProfile(input: ProfileInput): ProfileValidationResult {
  const errors: ProfileFieldErrors = {};

  const handle = normalizeHandle(input.handle);
  if (handle) {
    const error = validateHandle(handle);
    if (error) errors.handle = error;
  }

  const displayName = input.displayName.trim();
  if (!displayName) {
    errors.displayName = "Display name is required.";
  } else {
    const error = validateSingleLine(displayName, "Display name", DISPLAY_NAME_MAX_LENGTH);
    if (error) errors.displayName = error;
  }

  const headline = input.headline.trim();
  if (headline) {
    const error = validateSingleLine(headline, "Headline", HEADLINE_MAX_LENGTH);
    if (error) errors.headline = error;
  }

  const bio = input.bio.replace(/\r\n?/g, "\n").trim();
  if (bio) {
    if (Array.from(bio).length > BIO_MAX_LENGTH) {
      errors.bio = `Bio must be ${BIO_MAX_LENGTH} characters or fewer.`;
    } else if ((bio.match(/\n/g) ?? []).length > BIO_MAX_NEWLINES) {
      errors.bio = `Bio must have at most ${BIO_MAX_NEWLINES} line breaks.`;
    } else if (hasForbiddenTextCharacters(bio)) {
      errors.bio = "Bio contains unsupported characters.";
    }
  }

  const location = input.location.trim();
  if (location) {
    const error = validateSingleLine(location, "Location", LOCATION_MAX_LENGTH);
    if (error) errors.location = error;
  }

  const websiteUrl = input.websiteUrl.trim();
  if (websiteUrl) {
    const error = validateWebsiteUrl(websiteUrl);
    if (error) errors.websiteUrl = error;
  }

  const avatarUrl = input.avatarUrl.trim();
  if (avatarUrl) {
    const error = validateWebsiteUrl(avatarUrl, "Profile image URL");
    if (error) errors.avatarUrl = error;
  }

  const targetRoles = validateTargetRoles(input.targetRoles);
  if (targetRoles.error) errors.targetRoles = targetRoles.error;

  const interests = parseInterests(input.interests);
  if (interests.error) errors.interests = interests.error;

  const primaryTrack = input.primaryTrack.trim();
  if (primaryTrack && !isCareerTrack(primaryTrack)) {
    errors.primaryTrack = "Choose a valid career track.";
  }

  const availability = input.availability.trim();
  if (availability && !isAvailabilityStatus(availability)) {
    errors.availability = "Choose a valid availability status.";
  }

  const experienceLevel = input.experienceLevel.trim();
  if (experienceLevel && !isExperienceLevel(experienceLevel)) {
    errors.experienceLevel = "Choose a valid experience level.";
  }

  const workModes = validateWorkModes(input.workModes);
  if (workModes.error) errors.workModes = workModes.error;

  return {
    errors,
    values: {
      handle: handle || null,
      displayName: displayName || null,
      headline: headline || null,
      bio: bio || null,
      location: location || null,
      websiteUrl: websiteUrl || null,
      avatarUrl: avatarUrl || null,
      primaryTrack: primaryTrack && isCareerTrack(primaryTrack) ? primaryTrack : null,
      availability: availability && isAvailabilityStatus(availability) ? availability : null,
      targetRoles: targetRoles.values,
      interests: interests.values,
      experienceLevel:
        experienceLevel && isExperienceLevel(experienceLevel) ? experienceLevel : null,
      workModes: workModes.values,
    },
  };
}

export function validatePublishReadiness(profile: {
  handle: string | null;
  displayName: string | null;
}): string | null {
  if (!profile.handle) return "Claim a handle before publishing.";
  if (validateHandle(profile.handle)) return "Fix your handle before publishing.";
  if (!profile.displayName?.trim()) return "Add a display name before publishing.";

  return null;
}

/**
 * Maps database failures to user-facing field errors without duplicating the
 * reserved-handle list on the client. The database remains the authority.
 */
export function mapProfileError(error: ProfileDbError): {
  fieldErrors?: ProfileFieldErrors;
  message: string;
} {
  const code = error.code ?? "";
  const text = `${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();

  if (code === "23505") {
    return {
      fieldErrors: { handle: "That handle is already taken." },
      message: "That handle is already taken.",
    };
  }

  if (code === "23514") {
    if (text.includes("reserved")) {
      return {
        fieldErrors: { handle: "That handle is reserved." },
        message: "That handle is reserved.",
      };
    }

    if (text.includes("profiles_publishable")) {
      return {
        message: "Add a display name and claim a handle before publishing.",
      };
    }

    if (text.includes("profiles_handle_format")) {
      return {
        fieldErrors: { handle: "Check the handle format and try again." },
        message: "Check the handle format and try again.",
      };
    }

    if (text.includes("profiles_text_format")) {
      return {
        message: "One or more profile fields contain unsupported characters or line breaks.",
      };
    }

    if (text.includes("profiles_website_url_format")) {
      return {
        fieldErrors: { websiteUrl: "Enter a valid https:// URL." },
        message: "Enter a valid https:// URL.",
      };
    }

    if (text.includes("profiles_avatar_url_format")) {
      return {
        fieldErrors: { avatarUrl: "Enter a valid https:// image URL." },
        message: "Enter a valid https:// image URL.",
      };
    }

    if (text.includes("profiles_target_roles")) {
      return {
        fieldErrors: { targetRoles: "Choose valid target roles." },
        message: "Choose valid target roles.",
      };
    }

    if (text.includes("profiles_interests")) {
      return {
        fieldErrors: { interests: "Check your interests and try again." },
        message: "Check your interests and try again.",
      };
    }

    if (text.includes("profiles_work_modes")) {
      return {
        fieldErrors: { workModes: "Choose valid work modes." },
        message: "Choose valid work modes.",
      };
    }

    if (text.includes("profiles_text_limits")) {
      return {
        message: "One or more profile fields are too long. Check the limits and try again.",
      };
    }

    return { message: "Some profile details are not valid." };
  }

  if (code === "22P02") {
    return { message: "One of the selected values is not valid. Reload and try again." };
  }

  if (code === "42501") {
    return { message: "You do not have permission to change that field." };
  }

  if (code === "23503") {
    return { message: "Your account is not ready yet. Sign in again and retry." };
  }

  return { message: "Could not save your profile. Please try again." };
}
