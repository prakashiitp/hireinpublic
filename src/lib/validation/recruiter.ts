import {
  BIO_MAX_LENGTH,
  BIO_MAX_NEWLINES,
  DISPLAY_NAME_MAX_LENGTH,
  HANDLE_MAX_LENGTH,
  HEADLINE_MAX_LENGTH,
  LOCATION_MAX_LENGTH,
  hasForbiddenTextCharacters,
  normalizeHandle,
  validateHandle,
  validateSingleLine,
  validateWebsiteUrl,
} from "@/lib/validation/profile";

export const COMPANY_MAX_LENGTH = 120;

export type RecruiterProfileInput = {
  handle: string;
  displayName: string;
  headline: string;
  company: string;
  location: string;
  websiteUrl: string;
  avatarUrl: string;
  bio: string;
};

export type RecruiterFieldErrors = Partial<Record<keyof RecruiterProfileInput, string>>;

export type RecruiterProfileValidation = {
  errors: RecruiterFieldErrors;
  values: {
    handle: string;
    displayName: string;
    headline: string | null;
    company: string | null;
    location: string | null;
    websiteUrl: string | null;
    avatarUrl: string | null;
    bio: string | null;
  };
};

export const RECRUITER_FIELD_LIMITS = {
  handle: HANDLE_MAX_LENGTH,
  displayName: DISPLAY_NAME_MAX_LENGTH,
  headline: HEADLINE_MAX_LENGTH,
  company: COMPANY_MAX_LENGTH,
  location: LOCATION_MAX_LENGTH,
  bio: BIO_MAX_LENGTH,
} as const;

/** Mirrors the profiles_company constraint in M9. */
export function validateRecruiterProfile(input: RecruiterProfileInput): RecruiterProfileValidation {
  const errors: RecruiterFieldErrors = {};

  const handle = normalizeHandle(input.handle);
  const handleError = validateHandle(handle);
  if (handleError) errors.handle = handleError;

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

  const company = input.company.trim();
  if (company) {
    if (Array.from(company).length > COMPANY_MAX_LENGTH) {
      errors.company = `Company must be ${COMPANY_MAX_LENGTH} characters or fewer.`;
    } else {
      const error = validateSingleLine(company, "Company", COMPANY_MAX_LENGTH);
      if (error) errors.company = error;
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

  return {
    errors,
    values: {
      handle,
      displayName,
      headline: headline || null,
      company: company || null,
      location: location || null,
      websiteUrl: websiteUrl || null,
      avatarUrl: avatarUrl || null,
      bio: bio || null,
    },
  };
}
