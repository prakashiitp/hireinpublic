export type AuthProviderMetadata = {
  provider?: string;
  providers?: string[];
} | null;

/**
 * Recruiter accounts must have an email/password identity. GitHub is optional,
 * but a GitHub-only account must never be able to choose the hiring workspace.
 */
export function hasEmailIdentity(metadata: AuthProviderMetadata): boolean {
  if (!metadata) return false;

  if (Array.isArray(metadata.providers) && metadata.providers.length > 0) {
    return metadata.providers.includes("email");
  }

  return metadata.provider === "email";
}
