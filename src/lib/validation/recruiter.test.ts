import { describe, expect, it } from "vitest";

import {
  COMPANY_MAX_LENGTH,
  validateRecruiterProfile,
  type RecruiterProfileInput,
} from "@/lib/validation/recruiter";

function input(overrides: Partial<RecruiterProfileInput> = {}): RecruiterProfileInput {
  return {
    handle: "  @Ananya.Rao  ",
    displayName: "  Ananya Rao  ",
    headline: "  Engineering lead  ",
    company: "  Acme  ",
    location: "  Remote  ",
    websiteUrl: "  https://example.com  ",
    avatarUrl: "  https://example.com/avatar.png  ",
    bio: "  I hire backend builders.  ",
    ...overrides,
  };
}

describe("validateRecruiterProfile", () => {
  it("normalizes and trims a complete profile", () => {
    const result = validateRecruiterProfile(input());

    expect(result.errors).toEqual({});
    expect(result.values).toEqual({
      handle: "ananya.rao",
      displayName: "Ananya Rao",
      headline: "Engineering lead",
      company: "Acme",
      location: "Remote",
      websiteUrl: "https://example.com",
      avatarUrl: "https://example.com/avatar.png",
      bio: "I hire backend builders.",
    });
  });

  it("treats optional fields as null when blank", () => {
    const result = validateRecruiterProfile(
      input({
        headline: "   ",
        company: "",
        location: "\n ",
        websiteUrl: "",
        avatarUrl: "  ",
        bio: " \r\n ",
      }),
    );

    expect(result.errors).toEqual({});
    expect(result.values).toMatchObject({
      headline: null,
      company: null,
      location: null,
      websiteUrl: null,
      avatarUrl: null,
      bio: null,
    });
  });

  it("requires a valid handle and display name", () => {
    const result = validateRecruiterProfile(input({ handle: "ab", displayName: "   " }));

    expect(result.errors.handle).toBeDefined();
    expect(result.errors.displayName).toBe("Display name is required.");
  });

  it("rejects a multi-line headline and company", () => {
    const result = validateRecruiterProfile(
      input({ headline: "line one\nline two", company: "Acme\nLabs" }),
    );

    expect(result.errors.headline).toBeDefined();
    expect(result.errors.company).toBeDefined();
  });

  it("caps the company length", () => {
    const result = validateRecruiterProfile(input({ company: "a".repeat(COMPANY_MAX_LENGTH + 1) }));

    expect(result.errors.company).toContain(`${COMPANY_MAX_LENGTH}`);
  });

  it("rejects non-https website and avatar URLs", () => {
    const result = validateRecruiterProfile(
      input({ websiteUrl: "http://example.com", avatarUrl: "javascript:alert(1)" }),
    );

    expect(result.errors.websiteUrl).toBeDefined();
    expect(result.errors.avatarUrl).toBeDefined();
  });

  it("caps bio length, line breaks and invisible characters", () => {
    const tooLong = validateRecruiterProfile(input({ bio: "a".repeat(601) }));
    expect(tooLong.errors.bio).toBeDefined();

    const tooManyLines = validateRecruiterProfile(
      input({ bio: "a\nb\nc\nd\ne\nf\ng\nh\ni\nj\nk\nl\nm\nn" }),
    );
    expect(tooManyLines.errors.bio).toBeDefined();

    const control = validateRecruiterProfile(input({ bio: "ok\u0007bad" }));
    expect(control.errors.bio).toBeDefined();
  });
});
