import {
  BIO_MAX_LENGTH,
  BIO_MAX_NEWLINES,
  DISPLAY_NAME_MAX_LENGTH,
  LOCATION_MAX_LENGTH,
  hasForbiddenTextCharacters,
  validateSingleLine,
  validateWebsiteUrl,
} from "@/lib/validation/profile";

export const GITHUB_USERNAME_MAX_LENGTH = 39;

const GITHUB_USERNAME_PATTERN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export const GITHUB_IMPORT_FIELDS = [
  "displayName",
  "bio",
  "location",
  "websiteUrl",
  "avatarUrl",
] as const;

export type GitHubImportFieldKey = (typeof GITHUB_IMPORT_FIELDS)[number];

export type GitHubImportField = {
  key: GitHubImportFieldKey;
  label: string;
  value: string;
};

export type GitHubSkippedField = {
  label: string;
  reason: string;
};

export type GitHubSourceProfile = {
  login: string;
  name?: string | null;
  bio?: string | null;
  location?: string | null;
  blog?: string | null;
  avatar_url?: string | null;
  html_url?: string | null;
  public_repos?: number | null;
};

export type GitHubProfilePreview = {
  login: string;
  profileUrl: string;
  name: string | null;
  avatarUrl: string | null;
  publicRepos: number | null;
  fields: GitHubImportField[];
  skipped: GitHubSkippedField[];
};

export class GitHubImportError extends Error {
  readonly code: "invalid" | "not_found" | "rate_limited" | "unavailable";

  constructor(code: GitHubImportError["code"], message: string) {
    super(message);
    this.name = "GitHubImportError";
    this.code = code;
  }
}

export function normalizeGitHubUsername(raw: string): string {
  return raw.trim().replace(/^@/, "");
}

export function validateGitHubUsername(raw: string): string | null {
  const username = normalizeGitHubUsername(raw);

  if (!username) return "Enter your GitHub username.";
  if (username.length > GITHUB_USERNAME_MAX_LENGTH) {
    return `GitHub usernames are ${GITHUB_USERNAME_MAX_LENGTH} characters or fewer.`;
  }
  if (!GITHUB_USERNAME_PATTERN.test(username)) {
    return "Use a valid GitHub username (letters, numbers and single hyphens).";
  }

  return null;
}

export function isGitHubImportField(value: string): value is GitHubImportFieldKey {
  return (GITHUB_IMPORT_FIELDS as readonly string[]).includes(value);
}

function cleanProfileUrl(login: string): string {
  return `https://github.com/${encodeURIComponent(login)}`;
}

function cleanBio(raw: string): { value: string | null; reason: string | null } {
  const value = raw.replace(/\r\n?/g, "\n").trim();

  if (!value) return { value: null, reason: null };
  if (Array.from(value).length > BIO_MAX_LENGTH) {
    return { value: null, reason: `Bio is longer than ${BIO_MAX_LENGTH} characters.` };
  }
  if ((value.match(/\n/g)?.length ?? 0) > BIO_MAX_NEWLINES) {
    return { value: null, reason: `Bio has more than ${BIO_MAX_NEWLINES} line breaks.` };
  }
  if (hasForbiddenTextCharacters(value)) {
    return { value: null, reason: "Bio contains unsupported characters." };
  }

  return { value, reason: null };
}

/**
 * Maps only the GitHub profile fields HireInPublic already stores. Null,
 * missing and invalid values are skipped rather than guessed or truncated.
 */
export function mapGitHubProfile(source: GitHubSourceProfile): GitHubProfilePreview {
  const fields: GitHubImportField[] = [];
  const skipped: GitHubSkippedField[] = [];
  const login = normalizeGitHubUsername(source.login);
  const profileUrl = cleanProfileUrl(login);

  const name = source.name?.trim() ?? "";
  if (name) {
    const error = validateSingleLine(name, "Display name", DISPLAY_NAME_MAX_LENGTH);
    if (error) skipped.push({ label: "Display name", reason: error });
    else fields.push({ key: "displayName", label: "Display name", value: name });
  }

  const bio = cleanBio(source.bio ?? "");
  if (bio.reason) skipped.push({ label: "Bio", reason: bio.reason });
  else if (bio.value) fields.push({ key: "bio", label: "Bio", value: bio.value });

  const location = source.location?.trim() ?? "";
  if (location) {
    const error = validateSingleLine(location, "Location", LOCATION_MAX_LENGTH);
    if (error) skipped.push({ label: "Location", reason: error });
    else fields.push({ key: "location", label: "Location", value: location });
  }

  const websiteUrl = source.blog?.trim() ?? "";
  if (websiteUrl) {
    const error = validateWebsiteUrl(websiteUrl, "Website");
    if (error) {
      skipped.push({
        label: "Website",
        reason: "GitHub lists a website that cannot be imported as a secure https:// URL.",
      });
    } else {
      fields.push({ key: "websiteUrl", label: "Website", value: websiteUrl });
    }
  }

  const avatarUrl = source.avatar_url?.trim() ?? "";
  if (avatarUrl) {
    const error = validateWebsiteUrl(avatarUrl, "Profile image URL");
    if (error) skipped.push({ label: "Profile image", reason: error });
    else fields.push({ key: "avatarUrl", label: "Profile image", value: avatarUrl });
  }

  const safeName = fields.find((field) => field.key === "displayName")?.value ?? null;
  const safeAvatarUrl = fields.find((field) => field.key === "avatarUrl")?.value ?? null;

  return {
    login,
    profileUrl,
    name: safeName,
    avatarUrl: safeAvatarUrl,
    publicRepos:
      typeof source.public_repos === "number" && Number.isFinite(source.public_repos)
        ? source.public_repos
        : null,
    fields,
    skipped,
  };
}

export function githubImportErrorMessage(error: unknown): string {
  if (error instanceof GitHubImportError) {
    switch (error.code) {
      case "invalid":
        return "Enter a valid GitHub username.";
      case "not_found":
        return "That GitHub profile could not be found. Check the username and try again.";
      case "rate_limited":
        return "GitHub is temporarily limiting imports. Wait a few minutes and try again.";
      case "unavailable":
        return "GitHub could not be reached. Check the username and try again.";
    }
  }

  return "We could not read that GitHub profile. Please try again.";
}

export async function fetchGitHubProfile(username: string): Promise<GitHubSourceProfile> {
  const error = validateGitHubUsername(username);

  if (error) {
    throw new GitHubImportError("invalid", error);
  }

  const login = normalizeGitHubUsername(username);
  const token = process.env.GITHUB_TOKEN?.trim();
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "HireInPublic",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;

  try {
    response = await fetch(`https://api.github.com/users/${encodeURIComponent(login)}`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new GitHubImportError("unavailable", "GitHub could not be reached.");
  }

  if (response.status === 404) {
    throw new GitHubImportError("not_found", "GitHub profile not found.");
  }

  if (response.status === 403 || response.status === 429) {
    throw new GitHubImportError("rate_limited", "GitHub rate limit reached.");
  }

  if (!response.ok) {
    throw new GitHubImportError("unavailable", "GitHub returned an unexpected response.");
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    throw new GitHubImportError("unavailable", "GitHub returned an unreadable response.");
  }

  if (!data || typeof data !== "object") {
    throw new GitHubImportError("unavailable", "GitHub returned an unreadable response.");
  }

  const record = data as Record<string, unknown>;
  const returnedLogin =
    typeof record.login === "string" ? normalizeGitHubUsername(record.login) : login;

  if (!returnedLogin || validateGitHubUsername(returnedLogin)) {
    throw new GitHubImportError("unavailable", "GitHub returned an invalid profile.");
  }

  return {
    login: returnedLogin,
    name: typeof record.name === "string" ? record.name : null,
    bio: typeof record.bio === "string" ? record.bio : null,
    location: typeof record.location === "string" ? record.location : null,
    blog: typeof record.blog === "string" ? record.blog : null,
    avatar_url: typeof record.avatar_url === "string" ? record.avatar_url : null,
    html_url: typeof record.html_url === "string" ? record.html_url : null,
    public_repos: typeof record.public_repos === "number" ? record.public_repos : null,
  };
}
