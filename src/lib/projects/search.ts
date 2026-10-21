export const PROJECT_SEARCH_MAX_LENGTH = 80;

/**
 * Normalizes a discovery search term before it is inserted into a PostgREST
 * filter. Only letters, numbers, spaces and hyphens survive, so filter syntax
 * characters (`,`, `(`, `)`, `%`, `_`, `\`) and wildcards cannot alter the
 * query. The result is safe to wrap in `%...%` for an ILIKE match.
 */
export function normalizeProjectSearch(raw: string): string {
  const normalized = raw
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  return Array.from(normalized).slice(0, PROJECT_SEARCH_MAX_LENGTH).join("").trim();
}
