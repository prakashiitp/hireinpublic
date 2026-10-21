/**
 * Normalizes a free-text discovery term before it is inserted into a PostgREST
 * filter. Only letters, numbers, spaces and hyphens survive, so filter syntax
 * characters (`,`, `(`, `)`, `%`, `_`, `\`) and wildcards cannot alter the
 * query. The result is safe to wrap in `%...%` for an ILIKE match.
 */
export function normalizeSearchTerm(raw: string, maxLength: number): string {
  const normalized = raw
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  return Array.from(normalized).slice(0, maxLength).join("").trim();
}
