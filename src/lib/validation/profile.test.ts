import { describe, expect, it } from "vitest";

import {
  BIO_MAX_LENGTH,
  DISPLAY_NAME_MAX_LENGTH,
  HEADLINE_MAX_LENGTH,
  INTEREST_MAX_COUNT,
  INTEREST_MAX_LENGTH,
  LOCATION_MAX_LENGTH,
  TARGET_ROLE_MAX_COUNT,
  WEBSITE_URL_MAX_LENGTH,
  isValidHandle,
  mapProfileError,
  normalizeHandle,
  validateHandle,
  validateProfile,
  validatePublishReadiness,
  validateWorkModes,
  type ProfileInput,
} from "@/lib/validation/profile";

function validInput(overrides: Partial<ProfileInput> = {}): ProfileInput {
  return {
    handle: "ananya-rao",
    displayName: "Ananya Rao",
    headline: "Early-career software engineer",
    bio: "I build useful tools and document what I learn.",
    location: "Bengaluru, India",
    websiteUrl: "https://example.com",
    avatarUrl: "https://example.com/avatar.jpg",
    primaryTrack: "software",
    availability: "open_to_opportunities",
    targetRoles: ["frontend_engineering", "full_stack_engineering"],
    interests: "Developer tools, open source",
    experienceLevel: "entry",
    workModes: ["remote", "hybrid"],
    ...overrides,
  };
}

describe("normalizeHandle", () => {
  it("trims, strips one leading @ and lowercases", () => {
    expect(normalizeHandle("  @Ananya.Rao  ")).toBe("ananya.rao");
    expect(normalizeHandle("ANANYA")).toBe("ananya");
  });

  it("does not silently remove multiple @ characters", () => {
    expect(normalizeHandle("@@ananya")).toBe("@ananya");
  });
});

describe("handle validation", () => {
  it("accepts the documented lowercase shape", () => {
    for (const handle of ["abc", "a1b", "a.b", "a_b", "a-b", "abc123"]) {
      expect(validateHandle(handle), handle).toBeNull();
      expect(isValidHandle(handle), handle).toBe(true);
    }
  });

  it("normalizes uppercase input before validating", () => {
    expect(validateHandle("Ananya")).toBeNull();
    expect(isValidHandle("ANANYA")).toBe(true);
  });

  it("accepts exactly 3 and 30 characters", () => {
    expect(isValidHandle("a".repeat(3))).toBe(true);
    expect(isValidHandle(`a1${"b".repeat(28)}`)).toBe(true);
    expect(isValidHandle("a".repeat(30))).toBe(true);
  });

  it("rejects short, long and separator-only shapes", () => {
    expect(validateHandle("ab")).not.toBeNull();
    expect(validateHandle("a".repeat(31))).not.toBeNull();
    expect(validateHandle(".abc")).not.toBeNull();
    expect(validateHandle("abc.")).not.toBeNull();
    expect(validateHandle("_abc")).not.toBeNull();
    expect(validateHandle("abc-")).not.toBeNull();
    expect(validateHandle("a b")).not.toBeNull();
    expect(validateHandle("naïve")).not.toBeNull();
  });

  it("requires a letter and rejects repeated separators", () => {
    expect(validateHandle("12345")).not.toBeNull();
    expect(validateHandle("1.2.3")).not.toBeNull();
    expect(validateHandle("a..b")).not.toBeNull();
    expect(validateHandle("a__b")).not.toBeNull();
    expect(validateHandle("a--b")).not.toBeNull();
  });

  it("reports an empty handle", () => {
    expect(validateHandle("   ")).toBe("Enter a handle.");
    expect(isValidHandle("   ")).toBe(false);
  });
});

describe("profile validation", () => {
  it("accepts a complete valid profile and normalizes optional blanks to null", () => {
    const result = validateProfile(validInput());

    expect(result.errors).toEqual({});
    expect(result.values).toMatchObject({
      handle: "ananya-rao",
      displayName: "Ananya Rao",
      headline: "Early-career software engineer",
      location: "Bengaluru, India",
      websiteUrl: "https://example.com",
      avatarUrl: "https://example.com/avatar.jpg",
      primaryTrack: "software",
      availability: "open_to_opportunities",
      targetRoles: ["frontend_engineering", "full_stack_engineering"],
      interests: ["Developer tools", "open source"],
      experienceLevel: "entry",
      workModes: ["remote", "hybrid"],
    });
  });

  it("allows a draft without a handle but requires a display name", () => {
    const withoutHandle = validateProfile(validInput({ handle: "   " }));
    expect(withoutHandle.errors).toEqual({});
    expect(withoutHandle.values.handle).toBeNull();

    const withoutName = validateProfile(validInput({ displayName: "   " }));
    expect(withoutName.errors.displayName).toBe("Display name is required.");
  });

  it("enforces display-name and headline limits", () => {
    expect(
      validateProfile(validInput({ displayName: "a".repeat(DISPLAY_NAME_MAX_LENGTH) })).errors,
    ).toEqual({});

    expect(
      validateProfile(validInput({ displayName: "a".repeat(DISPLAY_NAME_MAX_LENGTH + 1) })).errors
        .displayName,
    ).toBeDefined();

    expect(
      validateProfile(validInput({ headline: "a".repeat(HEADLINE_MAX_LENGTH) })).errors,
    ).toEqual({});

    expect(
      validateProfile(validInput({ headline: "a".repeat(HEADLINE_MAX_LENGTH + 1) })).errors
        .headline,
    ).toBeDefined();
  });

  it("enforces bio length and line-break limits", () => {
    expect(validateProfile(validInput({ bio: "a".repeat(BIO_MAX_LENGTH) })).errors).toEqual({});

    expect(
      validateProfile(validInput({ bio: "a".repeat(BIO_MAX_LENGTH + 1) })).errors.bio,
    ).toBeDefined();

    expect(
      validateProfile(validInput({ bio: `${"line\n".repeat(12)}end` })).errors.bio,
    ).toBeUndefined();

    expect(
      validateProfile(validInput({ bio: `${"line\n".repeat(13)}end` })).errors.bio,
    ).toBeDefined();
  });

  it("normalizes CRLF in bio", () => {
    const result = validateProfile(validInput({ bio: "line one\r\nline two" }));

    expect(result.errors.bio).toBeUndefined();
    expect(result.values.bio).toBe("line one\nline two");
  });

  it("enforces location limits", () => {
    expect(
      validateProfile(validInput({ location: "a".repeat(LOCATION_MAX_LENGTH) })).errors,
    ).toEqual({});

    expect(
      validateProfile(validInput({ location: "a".repeat(LOCATION_MAX_LENGTH + 1) })).errors
        .location,
    ).toBeDefined();
  });

  it("rejects unsupported control and direction characters in text", () => {
    expect(
      validateProfile(validInput({ displayName: "Ananya\u202E" })).errors.displayName,
    ).toBeDefined();
    expect(
      validateProfile(validInput({ displayName: "Ananya\u200B" })).errors.displayName,
    ).toBeDefined();
    expect(
      validateProfile(validInput({ displayName: "Ananya\u0001" })).errors.displayName,
    ).toBeDefined();
    expect(validateProfile(validInput({ bio: "hello\u200Bworld" })).errors.bio).toBeDefined();
    expect(validateProfile(validInput({ bio: "hello\u202Eworld" })).errors.bio).toBeDefined();
    expect(
      validateProfile(validInput({ displayName: "Ananya\nRao" })).errors.displayName,
    ).toBeDefined();
    expect(validateProfile(validInput({ headline: "line\nbreak" })).errors.headline).toBeDefined();
    expect(validateProfile(validInput({ location: "line\rbreak" })).errors.location).toBeDefined();
  });

  it("validates websites as https-only URLs", () => {
    for (const websiteUrl of [
      "https://example.com",
      "https://example.com/path",
      "https://example.com/path?x=1#section",
      "https://example.com:8443/path",
      "https://example.com.",
      "https://[::1]",
    ]) {
      expect(validateProfile(validInput({ websiteUrl })).errors, websiteUrl).toEqual({});
    }

    for (const websiteUrl of [
      "http://example.com",
      "example.com",
      "HTTPS://example.com",
      "https://",
      "https:///path",
      "https://.",
      "https://_",
      "https://example.com/a b",
      "https://example.com:abc",
      "https://example.com:99999",
      "https://user:pass@example.com",
      "https://user@example.com",
      "https://@evil.example",
      "https://trusted.example@evil.example",
      "https://trusted.example@evil.example/path",
      "https://example.com%2f@evil.example",
      `https://${"a".repeat(WEBSITE_URL_MAX_LENGTH - 7)}`,
    ]) {
      expect(
        validateProfile(validInput({ websiteUrl })).errors.websiteUrl,
        websiteUrl,
      ).toBeDefined();
    }
  });

  it("validates enum values", () => {
    expect(
      validateProfile(validInput({ primaryTrack: "sales" })).errors.primaryTrack,
    ).toBeDefined();
    expect(
      validateProfile(validInput({ availability: "always" })).errors.availability,
    ).toBeDefined();
  });

  it("validates profile image URLs as https-only", () => {
    expect(
      validateProfile(validInput({ avatarUrl: "http://example.com/avatar.jpg" })).errors.avatarUrl,
    ).toBeDefined();
    expect(
      validateProfile(validInput({ avatarUrl: "https://example.com/avatar.jpg" })).errors.avatarUrl,
    ).toBeUndefined();
  });

  it("normalizes and limits target roles", () => {
    const result = validateProfile(
      validInput({
        targetRoles: ["frontend_engineering", "frontend_engineering", "backend_engineering"],
      }),
    );

    expect(result.errors.targetRoles).toBeUndefined();
    expect(result.values.targetRoles).toEqual(["frontend_engineering", "backend_engineering"]);

    expect(
      validateProfile(validInput({ targetRoles: ["sales"] })).errors.targetRoles,
    ).toBeDefined();

    const tooMany = [
      "frontend_engineering",
      "backend_engineering",
      "full_stack_engineering",
      "mobile_engineering",
      "ai_ml_engineering",
      "data_science",
    ].slice(0, TARGET_ROLE_MAX_COUNT + 1);

    expect(validateProfile(validInput({ targetRoles: tooMany })).errors.targetRoles).toBeDefined();
  });

  it("normalizes and limits interests", () => {
    const result = validateProfile(
      validInput({ interests: "Developer tools, developer tools, Open source" }),
    );

    expect(result.errors.interests).toBeUndefined();
    expect(result.values.interests).toEqual(["Developer tools", "Open source"]);

    const tooMany = Array.from(
      { length: INTEREST_MAX_COUNT + 1 },
      (_, index) => `Interest ${index}`,
    ).join(", ");

    expect(validateProfile(validInput({ interests: tooMany })).errors.interests).toBeDefined();
    expect(
      validateProfile(validInput({ interests: "a".repeat(INTEREST_MAX_LENGTH + 1) })).errors
        .interests,
    ).toBeDefined();
    expect(
      validateProfile(validInput({ interests: "developer\u202Etools" })).errors.interests,
    ).toBeDefined();
  });

  it("validates and normalizes experience level and work modes", () => {
    expect(
      validateProfile(validInput({ experienceLevel: "principal" })).errors.experienceLevel,
    ).toBeDefined();
    expect(
      validateProfile(validInput({ experienceLevel: "" })).errors.experienceLevel,
    ).toBeUndefined();
    expect(validateProfile(validInput({ experienceLevel: "" })).values.experienceLevel).toBeNull();

    const deduped = validateProfile(validInput({ workModes: ["remote", "remote", "onsite"] }));
    expect(deduped.errors.workModes).toBeUndefined();
    expect(deduped.values.workModes).toEqual(["remote", "onsite"]);

    expect(
      validateProfile(validInput({ workModes: ["remote", "teleport"] })).errors.workModes,
    ).toBeDefined();

    expect(validateProfile(validInput({ workModes: [] })).values.workModes).toEqual([]);
  });

  it("exposes validateWorkModes on its own", () => {
    expect(validateWorkModes(["onsite"])).toEqual({ values: ["onsite"], error: null });
    expect(validateWorkModes(["remote", "hybrid", "onsite"]).error).toBeNull();
    expect(validateWorkModes(["onsite", "bogus"]).error).not.toBeNull();
  });
});

describe("validatePublishReadiness", () => {
  it("requires a valid handle and a display name", () => {
    expect(validatePublishReadiness({ handle: null, displayName: "A" })).toBe(
      "Claim a handle before publishing.",
    );
    expect(validatePublishReadiness({ handle: "Bad Handle", displayName: "A" })).toBe(
      "Fix your handle before publishing.",
    );
    expect(validatePublishReadiness({ handle: "ananya", displayName: "   " })).toBe(
      "Add a display name before publishing.",
    );
    expect(validatePublishReadiness({ handle: "ananya", displayName: "Ananya" })).toBeNull();
  });
});

describe("mapProfileError", () => {
  it("maps a duplicate handle", () => {
    const mapped = mapProfileError({ code: "23505", message: "duplicate key" });

    expect(mapped.fieldErrors?.handle).toBe("That handle is already taken.");
  });

  it("maps reserved handle errors without hardcoding the reserved list", () => {
    const mapped = mapProfileError({
      code: "23514",
      message: "That handle is reserved.",
    });

    expect(mapped.fieldErrors?.handle).toBe("That handle is reserved.");
  });

  it("maps publishability and format constraint errors", () => {
    expect(
      mapProfileError({
        code: "23514",
        message: "new row violates check constraint profiles_publishable",
      }).message,
    ).toContain("display name");

    expect(
      mapProfileError({
        code: "23514",
        message: "new row violates check constraint profiles_handle_format",
      }).fieldErrors?.handle,
    ).toBeDefined();

    expect(
      mapProfileError({
        code: "23514",
        message: "new row violates check constraint profiles_text_format",
      }).message,
    ).toContain("unsupported");

    expect(
      mapProfileError({
        code: "23514",
        message: "new row violates check constraint profiles_website_url_format",
      }).fieldErrors?.websiteUrl,
    ).toBeDefined();

    expect(
      mapProfileError({
        code: "23514",
        message: "new row violates check constraint profiles_avatar_url_format",
      }).fieldErrors?.avatarUrl,
    ).toBeDefined();

    expect(
      mapProfileError({
        code: "23514",
        message: "new row violates check constraint profiles_work_modes_valid",
      }).fieldErrors?.workModes,
    ).toBeDefined();
  });

  it("maps an invalid enum value to a safe message", () => {
    expect(
      mapProfileError({ code: "22P02", message: "invalid input value for enum experience_level" })
        .message,
    ).toContain("not valid");
  });

  it("maps permission and unknown errors to a safe message", () => {
    expect(mapProfileError({ code: "42501", message: "permission denied" }).message).toContain(
      "permission",
    );
    expect(mapProfileError({ code: "XX000", message: "boom" }).message).toContain("Could not save");
  });
});
