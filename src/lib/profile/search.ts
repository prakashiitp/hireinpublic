import { normalizeSearchTerm } from "@/lib/search/normalize";

export const SKILL_TERM_MAX_LENGTH = 40;
export const SKILL_FILTER_MAX_TERMS = 4;
export const LOCATION_FILTER_MAX_LENGTH = 40;

/**
 * Splits a comma-separated skill filter into normalized, de-duplicated terms.
 * Recruiters type stacks like "React, TypeScript"; each term is sanitised the
 * same way as any other search input before it reaches PostgREST, so filter
 * syntax characters cannot alter the query.
 */
export function parseSkillTerms(raw: string): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];

  for (const part of raw.split(",")) {
    const term = normalizeSearchTerm(part, SKILL_TERM_MAX_LENGTH);

    if (!term) continue;

    const key = term.toLowerCase();

    if (seen.has(key)) continue;

    seen.add(key);
    terms.push(term);

    if (terms.length === SKILL_FILTER_MAX_TERMS) break;
  }

  return terms;
}

/**
 * Normalizes a location filter term. Locations are free text, so this is only
 * trimmed, sanitised and capped before it is wrapped in `%...%` for an ILIKE
 * match.
 */
export function normalizeLocationFilter(raw: string): string {
  return normalizeSearchTerm(raw, LOCATION_FILTER_MAX_LENGTH);
}
