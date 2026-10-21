import { describe, expect, it } from "vitest";

import { CANDIDATE_SEARCH_MAX_LENGTH, normalizeCandidateSearch } from "@/lib/profile/search";

describe("candidate search normalization", () => {
  it("keeps ordinary words, numbers and hyphens", () => {
    expect(normalizeCandidateSearch("  backend-engineer 2026  ")).toBe("backend-engineer 2026");
  });

  it("removes PostgREST filter syntax and wildcard characters", () => {
    expect(normalizeCandidateSearch("React, (Next.js) 100%_ \\")).toBe("React Next js 100");
    expect(normalizeCandidateSearch("x%,handle.eq.hacked")).not.toMatch(/[,%().\\]/);
  });

  it("normalizes full-width punctuation", () => {
    expect(normalizeCandidateSearch("Ｒｅａｃｔ，Ｎｅｘｔ")).toBe("React Next");
  });

  it("keeps Unicode letters and numbers", () => {
    expect(normalizeCandidateSearch("café 東京 42")).toBe("café 東京 42");
  });

  it("caps the normalized term at the search limit", () => {
    expect(normalizeCandidateSearch("a".repeat(CANDIDATE_SEARCH_MAX_LENGTH + 20))).toHaveLength(
      CANDIDATE_SEARCH_MAX_LENGTH,
    );
  });

  it("returns an empty string when there is nothing searchable", () => {
    expect(normalizeCandidateSearch(" , %_()\\ ")).toBe("");
  });
});
