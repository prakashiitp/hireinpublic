import { describe, expect, it } from "vitest";

import {
  LOCATION_FILTER_MAX_LENGTH,
  SKILL_FILTER_MAX_TERMS,
  SKILL_TERM_MAX_LENGTH,
  normalizeLocationFilter,
  parseSkillTerms,
} from "@/lib/profile/search";

describe("skill filter parsing", () => {
  it("splits a comma-separated stack into terms", () => {
    expect(parseSkillTerms("React, TypeScript, PostgreSQL")).toEqual([
      "React",
      "TypeScript",
      "PostgreSQL",
    ]);
  });

  it("drops empty terms and de-duplicates case-insensitively", () => {
    expect(parseSkillTerms(" React , , react ,  node ")).toEqual(["React", "node"]);
  });

  it("removes PostgREST filter syntax from each term", () => {
    expect(parseSkillTerms("React, (Next.js) 100%_")).toEqual(["React", "Next js 100"]);

    const terms = parseSkillTerms("x%,name.eq.hacked");

    expect(terms).toEqual(["x", "name eq hacked"]);
    for (const term of terms) expect(term).not.toMatch(/[,%().\\]/);
  });

  it("caps the number of terms", () => {
    const raw = Array.from({ length: SKILL_FILTER_MAX_TERMS + 5 }, (_, index) => `s${index}`).join(
      ",",
    );

    expect(parseSkillTerms(raw)).toHaveLength(SKILL_FILTER_MAX_TERMS);
  });

  it("caps each term length", () => {
    const [term] = parseSkillTerms("a".repeat(SKILL_TERM_MAX_LENGTH + 10));

    expect(term).toHaveLength(SKILL_TERM_MAX_LENGTH);
  });

  it("returns no terms for an empty or punctuation-only input", () => {
    expect(parseSkillTerms("")).toEqual([]);
    expect(parseSkillTerms(" , %_()\\ ")).toEqual([]);
  });
});

describe("location filter normalization", () => {
  it("keeps letters, numbers, spaces and hyphens", () => {
    expect(normalizeLocationFilter("  Bengaluru  ")).toBe("Bengaluru");
  });

  it("removes filter syntax and caps length", () => {
    expect(normalizeLocationFilter("x%,city.eq.hacked")).toBe("x city eq hacked");
    expect(normalizeLocationFilter("a".repeat(LOCATION_FILTER_MAX_LENGTH + 10))).toHaveLength(
      LOCATION_FILTER_MAX_LENGTH,
    );
  });
});
