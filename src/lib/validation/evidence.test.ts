import { describe, expect, it } from "vitest";

import {
  ACHIEVEMENT_DESCRIPTION_MAX_LENGTH,
  ACHIEVEMENT_TITLE_MAX_LENGTH,
  SKILL_LIST_MAX_COUNT,
  SKILL_NAME_MAX_LENGTH,
  mapAchievementError,
  mapSkillError,
  parseSkillNames,
  validateAchievement,
  validateSkill,
  type AchievementInput,
} from "@/lib/validation/evidence";

function validAchievement(overrides: Partial<AchievementInput> = {}): AchievementInput {
  return {
    title: "Won the campus hackathon",
    issuer: "Example University",
    issuedOn: "2026-03-14",
    description: "Built a working prototype and presented the trade-offs.",
    url: "https://example.com/certificate",
    isPublic: true,
    ...overrides,
  };
}

describe("skill validation", () => {
  it("normalizes a valid skill", () => {
    const result = validateSkill({ name: "  TypeScript  ", isPublic: true });

    expect(result.errors).toEqual({});
    expect(result.values).toEqual({ name: "TypeScript", isPublic: true });
  });

  it("requires a single-line skill name within the limit", () => {
    expect(validateSkill({ name: "  ", isPublic: true }).errors.name).toBeDefined();
    expect(
      validateSkill({ name: "a".repeat(SKILL_NAME_MAX_LENGTH + 1), isPublic: true }).errors.name,
    ).toBeDefined();
    expect(validateSkill({ name: "Type\nScript", isPublic: true }).errors.name).toBeDefined();
    expect(validateSkill({ name: "Type\u202EScript", isPublic: true }).errors.name).toBeDefined();
  });

  it("parses, trims and deduplicates onboarding skill names", () => {
    const result = parseSkillNames("TypeScript, React, typescript\nPostgreSQL");

    expect(result.error).toBeNull();
    expect(result.values).toEqual(["TypeScript", "React", "PostgreSQL"]);
  });

  it("rejects invalid onboarding skill lists", () => {
    expect(parseSkillNames("  ").values).toEqual([]);
    expect(parseSkillNames("TypeScript, Type\u0001Script").error).toBeDefined();
    expect(
      parseSkillNames(
        Array.from({ length: SKILL_LIST_MAX_COUNT + 1 }, (_, index) => `Skill ${index}`).join(","),
      ).error,
    ).toBeDefined();
  });

  it("maps duplicate and missing-table skill failures", () => {
    expect(
      mapSkillError({ code: "23505", message: "duplicate key" }).fieldErrors?.name,
    ).toBeDefined();
    expect(mapSkillError({ code: "42P01" }).message).toContain("migration");
  });
});

describe("achievement validation", () => {
  it("accepts a valid achievement", () => {
    const result = validateAchievement(validAchievement());

    expect(result.errors).toEqual({});
    expect(result.values).toMatchObject({
      title: "Won the campus hackathon",
      issuer: "Example University",
      issuedOn: "2026-03-14",
      url: "https://example.com/certificate",
      isPublic: true,
    });
  });

  it("requires a title and enforces title and description limits", () => {
    expect(validateAchievement(validAchievement({ title: "  " })).errors.title).toBeDefined();
    expect(
      validateAchievement(validAchievement({ title: "a".repeat(ACHIEVEMENT_TITLE_MAX_LENGTH + 1) }))
        .errors.title,
    ).toBeDefined();
    expect(
      validateAchievement(
        validAchievement({ description: "a".repeat(ACHIEVEMENT_DESCRIPTION_MAX_LENGTH + 1) }),
      ).errors.description,
    ).toBeDefined();
    expect(
      validateAchievement(validAchievement({ description: `${"line\n".repeat(9)}end` })).errors
        .description,
    ).toBeDefined();
  });

  it("validates optional dates, URLs and text", () => {
    expect(
      validateAchievement(validAchievement({ issuedOn: "2026-02-30" })).errors.issuedOn,
    ).toBeDefined();
    expect(
      validateAchievement(validAchievement({ issuedOn: "1899-12-31" })).errors.issuedOn,
    ).toBeDefined();
    expect(
      validateAchievement(validAchievement({ url: "http://example.com" })).errors.url,
    ).toBeDefined();
    expect(
      validateAchievement(validAchievement({ title: "Hackathon\u200B" })).errors.title,
    ).toBeDefined();
    expect(
      validateAchievement(validAchievement({ issuedOn: "", url: "", issuer: "" })).errors,
    ).toEqual({});
  });

  it("maps achievement database failures", () => {
    expect(
      mapAchievementError({
        code: "23514",
        message: "violates achievements_url_format",
      }).message,
    ).toContain("URL");
    expect(mapAchievementError({ code: "42P01" }).message).toContain("migration");
  });
});
