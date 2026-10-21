import { normalizeSearchTerm } from "@/lib/search/normalize";

export const PROJECT_SEARCH_MAX_LENGTH = 80;

/**
 * Normalizes a project search term. See `normalizeSearchTerm` for the exact
 * sanitising rules; the result is safe to wrap in `%...%` for an ILIKE match.
 */
export function normalizeProjectSearch(raw: string): string {
  return normalizeSearchTerm(raw, PROJECT_SEARCH_MAX_LENGTH);
}
