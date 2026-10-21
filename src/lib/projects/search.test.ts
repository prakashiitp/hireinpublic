import { describe, expect, it } from "vitest";

import { PROJECT_SEARCH_MAX_LENGTH, normalizeProjectSearch } from "@/lib/projects/search";

describe("project search normalization", () => {
  it("keeps ordinary words, numbers and hyphens", () => {
    expect(normalizeProjectSearch("  AI-ML research 2026  ")).toBe("AI-ML research 2026");
  });

  it("removes PostgREST filter syntax and wildcard characters", () => {
    expect(normalizeProjectSearch("React, (Next.js) 100%_ \\")).toBe("React Next js 100");
    expect(normalizeProjectSearch("x%,title.eq.hacked")).not.toMatch(/[,%().\\]/);
  });

  it("normalizes full-width punctuation", () => {
    expect(normalizeProjectSearch("Ｒｅａｃｔ，Ｎｅｘｔ")).toBe("React Next");
  });

  it("keeps Unicode letters and numbers", () => {
    expect(normalizeProjectSearch("café 東京 42")).toBe("café 東京 42");
  });

  it("caps the normalized term at the search limit", () => {
    expect(normalizeProjectSearch("a".repeat(PROJECT_SEARCH_MAX_LENGTH + 20))).toHaveLength(
      PROJECT_SEARCH_MAX_LENGTH,
    );
  });

  it("returns an empty string when there is nothing searchable", () => {
    expect(normalizeProjectSearch(" , %_()\\ ")).toBe("");
  });
});
