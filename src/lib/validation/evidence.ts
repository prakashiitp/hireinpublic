import {
  hasForbiddenTextCharacters,
  validateSingleLine,
  validateWebsiteUrl,
} from "@/lib/validation/profile";

export const SKILL_NAME_MAX_LENGTH = 60;
export const SKILL_LIST_MAX_COUNT = 20;

export const ACHIEVEMENT_TITLE_MIN_LENGTH = 3;
export const ACHIEVEMENT_TITLE_MAX_LENGTH = 120;
export const ACHIEVEMENT_ISSUER_MAX_LENGTH = 120;
export const ACHIEVEMENT_DESCRIPTION_MAX_LENGTH = 600;
export const ACHIEVEMENT_DESCRIPTION_MAX_NEWLINES = 8;

const ACHIEVEMENT_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ACHIEVEMENT_DATE_MIN = "1900-01-01";
const ACHIEVEMENT_DATE_MAX = "2100-12-31";

export type SkillInput = {
  name: string;
  isPublic: boolean;
};

export type NormalizedSkill = {
  name: string;
  isPublic: boolean;
};

export type AchievementInput = {
  title: string;
  issuer: string;
  issuedOn: string;
  description: string;
  url: string;
  isPublic: boolean;
};

export type NormalizedAchievement = {
  title: string;
  issuer: string | null;
  issuedOn: string | null;
  description: string | null;
  url: string | null;
  isPublic: boolean;
};

export type SkillFieldErrors = Partial<Record<keyof SkillInput, string>>;
export type AchievementFieldErrors = Partial<Record<keyof AchievementInput, string>>;

export type EvidenceDbError = {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
};

function dedupeSkillNames(raw: readonly string[]): string[] {
  const values: string[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    const value = item.trim();
    const key = value.toLocaleLowerCase("en");

    if (!value || seen.has(key)) continue;

    seen.add(key);
    values.push(value);
  }

  return values;
}

/**
 * Parses the simple comma/newline-separated skill input used by onboarding.
 * Skill records themselves are added from the evidence manager.
 */
export function parseSkillNames(raw: string): {
  values: string[];
  error: string | null;
} {
  const parts = raw
    .split(/[,\n]/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length > SKILL_LIST_MAX_COUNT) {
    return {
      values: [],
      error: `Add up to ${SKILL_LIST_MAX_COUNT} skills at a time.`,
    };
  }

  const values = dedupeSkillNames(parts);

  for (const value of values) {
    const error = validateSingleLine(value, "Skill", SKILL_NAME_MAX_LENGTH);

    if (error) return { values: [], error };
  }

  return { values, error: null };
}

export function validateSkill(input: SkillInput): {
  errors: SkillFieldErrors;
  values: NormalizedSkill;
} {
  const errors: SkillFieldErrors = {};
  const name = input.name.trim();

  if (!name) {
    errors.name = "Skill name is required.";
  } else {
    const error = validateSingleLine(name, "Skill", SKILL_NAME_MAX_LENGTH);
    if (error) errors.name = error;
  }

  return {
    errors,
    values: {
      name,
      isPublic: input.isPublic,
    },
  };
}

function isCalendarDate(value: string): boolean {
  if (!ACHIEVEMENT_DATE_PATTERN.test(value)) return false;
  if (value < ACHIEVEMENT_DATE_MIN || value > ACHIEVEMENT_DATE_MAX) return false;

  const date = new Date(`${value}T00:00:00Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateAchievement(input: AchievementInput): {
  errors: AchievementFieldErrors;
  values: NormalizedAchievement;
} {
  const errors: AchievementFieldErrors = {};

  const title = input.title.trim();
  if (!title) {
    errors.title = "Achievement title is required.";
  } else if (Array.from(title).length < ACHIEVEMENT_TITLE_MIN_LENGTH) {
    errors.title = `Achievement title must be at least ${ACHIEVEMENT_TITLE_MIN_LENGTH} characters.`;
  } else {
    const error = validateSingleLine(title, "Achievement title", ACHIEVEMENT_TITLE_MAX_LENGTH);
    if (error) errors.title = error;
  }

  const issuer = input.issuer.trim();
  if (issuer) {
    const error = validateSingleLine(issuer, "Issuer", ACHIEVEMENT_ISSUER_MAX_LENGTH);
    if (error) errors.issuer = error;
  }

  const issuedOn = input.issuedOn.trim();
  if (issuedOn && !isCalendarDate(issuedOn)) {
    errors.issuedOn = "Enter a valid date between 1900 and 2100.";
  }

  const description = input.description.replace(/\r\n?/g, "\n").trim();
  if (description) {
    if (Array.from(description).length > ACHIEVEMENT_DESCRIPTION_MAX_LENGTH) {
      errors.description = `Description must be ${ACHIEVEMENT_DESCRIPTION_MAX_LENGTH} characters or fewer.`;
    } else if ((description.match(/\n/g) ?? []).length > ACHIEVEMENT_DESCRIPTION_MAX_NEWLINES) {
      errors.description = `Description must have at most ${ACHIEVEMENT_DESCRIPTION_MAX_NEWLINES} line breaks.`;
    } else if (hasForbiddenTextCharacters(description)) {
      errors.description = "Description contains unsupported characters.";
    }
  }

  const url = input.url.trim();
  if (url) {
    const error = validateWebsiteUrl(url, "Achievement URL");
    if (error) errors.url = error;
  }

  return {
    errors,
    values: {
      title,
      issuer: issuer || null,
      issuedOn: issuedOn || null,
      description: description || null,
      url: url || null,
      isPublic: input.isPublic,
    },
  };
}

export function mapSkillError(error: EvidenceDbError): {
  fieldErrors?: SkillFieldErrors;
  message: string;
} {
  const code = error.code ?? "";
  const text = `${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();

  if (code === "23505") {
    return {
      fieldErrors: { name: "You already added that skill." },
      message: "You already added that skill.",
    };
  }

  if (code === "23514") {
    if (text.includes("skills_text_format")) {
      return { message: "Skill names contain unsupported characters or line breaks." };
    }

    if (text.includes("skills_text_limits")) {
      return { message: "Skill name is outside the allowed length." };
    }

    return { message: "Some skill details are not valid." };
  }

  if (code === "42501") {
    return { message: "You do not have permission to change that skill." };
  }

  if (code === "42P01") {
    return {
      message: "Skills are not available yet. The database migration may not be applied.",
    };
  }

  return { message: "Could not save the skill. Please try again." };
}

export function mapAchievementError(error: EvidenceDbError): {
  fieldErrors?: AchievementFieldErrors;
  message: string;
} {
  const code = error.code ?? "";
  const text = `${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();

  if (code === "23514") {
    if (text.includes("achievements_url_format")) {
      return { message: "Enter a valid https:// achievement URL." };
    }

    if (text.includes("achievements_text_format")) {
      return { message: "Achievement text contains unsupported characters or line breaks." };
    }

    if (text.includes("achievements_text_limits")) {
      return { message: "Achievement title, issuer or description is outside the allowed length." };
    }

    if (text.includes("achievements_issued_on_range")) {
      return { message: "Enter a date between 1900 and 2100." };
    }

    return { message: "Some achievement details are not valid." };
  }

  if (code === "42501") {
    return { message: "You do not have permission to change that achievement." };
  }

  if (code === "42P01") {
    return {
      message: "Achievements are not available yet. The database migration may not be applied.",
    };
  }

  return { message: "Could not save the achievement. Please try again." };
}
