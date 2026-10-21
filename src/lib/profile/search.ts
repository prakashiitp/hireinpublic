import { normalizeSearchTerm } from "@/lib/search/normalize";

export const CANDIDATE_SEARCH_MAX_LENGTH = 80;

/**
 * Normalizes a candidate search term. See `normalizeSearchTerm` for the exact
 * sanitising rules; the result is safe to wrap in `%...%` for an ILIKE match.
 */
export function normalizeCandidateSearch(raw: string): string {
  return normalizeSearchTerm(raw, CANDIDATE_SEARCH_MAX_LENGTH);
}
