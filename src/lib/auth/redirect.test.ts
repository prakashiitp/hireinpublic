import { describe, expect, it } from "vitest";

import { safeFormRedirect, safeRedirectPath } from "@/lib/auth/redirect";

const origin = "https://hireinpublic.example";

describe("safeRedirectPath", () => {
  it("keeps relative paths, queries and hashes", () => {
    expect(safeRedirectPath("/candidate/profile?tab=about#top", origin)).toBe(
      "/candidate/profile?tab=about#top",
    );
  });

  it("normalises an origin with a trailing slash", () => {
    expect(safeRedirectPath("/account", `${origin}/`)).toBe("/account");
  });

  it("falls back for external, protocol-relative and malformed targets", () => {
    expect(safeRedirectPath("https://evil.example", origin, "/account")).toBe("/account");
    expect(safeRedirectPath("//evil.example", origin, "/account")).toBe("/account");
    expect(safeRedirectPath("/\\evil.example", origin, "/account")).toBe("/account");
    expect(safeRedirectPath("candidate", origin, "/account")).toBe("/account");
    expect(safeRedirectPath(null, origin, "/account")).toBe("/account");
  });

  it("rejects targets that normalise into protocol-relative paths", () => {
    expect(safeRedirectPath("/..//evil.example", origin, "/account")).toBe("/account");
  });
});

describe("safeFormRedirect", () => {
  it("only reads string form values", () => {
    expect(safeFormRedirect("/recruiter", origin)).toBe("/recruiter");
    expect(safeFormRedirect(null, origin)).toBe("/account");
  });
});
