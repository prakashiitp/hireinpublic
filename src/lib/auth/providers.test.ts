import { describe, expect, it } from "vitest";

import { hasEmailIdentity } from "@/lib/auth/providers";

describe("hasEmailIdentity", () => {
  it("recognises email/password accounts", () => {
    expect(hasEmailIdentity({ provider: "email", providers: ["email"] })).toBe(true);
  });

  it("recognises accounts with GitHub and email linked", () => {
    expect(hasEmailIdentity({ providers: ["github", "email"] })).toBe(true);
  });

  it("rejects GitHub-only accounts", () => {
    expect(hasEmailIdentity({ provider: "github", providers: ["github"] })).toBe(false);
  });

  it("is conservative when metadata is missing", () => {
    expect(hasEmailIdentity(null)).toBe(false);
    expect(hasEmailIdentity({})).toBe(false);
  });
});
