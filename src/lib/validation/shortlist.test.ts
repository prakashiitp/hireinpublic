import { describe, expect, it } from "vitest";

import { SHORTLIST_NOTE_MAX_LENGTH, validateShortlistNote } from "@/lib/validation/shortlist";

describe("validateShortlistNote", () => {
  it("keeps a trimmed note", () => {
    expect(validateShortlistNote("  Strong React evidence.  ")).toEqual({
      value: "Strong React evidence.",
      error: null,
    });
  });

  it("treats an empty note as clearing it", () => {
    expect(validateShortlistNote("")).toEqual({ value: null, error: null });
    expect(validateShortlistNote("   \n  ")).toEqual({ value: null, error: null });
  });

  it("normalizes windows line endings", () => {
    expect(validateShortlistNote("first\r\nsecond")).toEqual({
      value: "first\nsecond",
      error: null,
    });
  });

  it("caps the note length", () => {
    const result = validateShortlistNote("a".repeat(SHORTLIST_NOTE_MAX_LENGTH + 1));

    expect(result.value).toBeNull();
    expect(result.error).toContain(`${SHORTLIST_NOTE_MAX_LENGTH}`);
  });

  it("rejects invisible control characters", () => {
    const result = validateShortlistNote("ok\u0007bad");

    expect(result.value).toBeNull();
    expect(result.error).not.toBeNull();
  });
});
