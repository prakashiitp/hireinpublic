import { describe, expect, it } from "vitest";

import {
  dashboardPath,
  isOnboardingComplete,
  parseRole,
  parseRoleIntent,
  roleDescriptions,
  roleLabels,
  USER_ROLES,
} from "@/lib/roles";

describe("role helpers", () => {
  it("offers exactly the two product roles", () => {
    expect(USER_ROLES).toEqual(["candidate", "recruiter"]);
    expect(roleLabels).toEqual({ candidate: "Candidate", recruiter: "Recruiter" });
    expect(roleDescriptions.candidate).toContain("public work profile");
    expect(roleDescriptions.recruiter).toContain("Discover candidates");
  });

  it("defaults an unknown sign-in intent to candidate", () => {
    expect(parseRoleIntent("recruiter")).toBe("recruiter");
    expect(parseRoleIntent("candidate")).toBe("candidate");
    expect(parseRoleIntent("admin")).toBe("candidate");
    expect(parseRoleIntent(null)).toBe("candidate");
    expect(parseRoleIntent(undefined)).toBe("candidate");
  });

  it("strictly parses a role choice and rejects anything else", () => {
    expect(parseRole("candidate")).toBe("candidate");
    expect(parseRole("recruiter")).toBe("recruiter");
    expect(parseRole("Recruiter")).toBeNull();
    expect(parseRole("admin")).toBeNull();
    expect(parseRole("")).toBeNull();
    expect(parseRole(null)).toBeNull();
  });

  it("maps each role to its own workspace", () => {
    expect(dashboardPath("candidate")).toBe("/candidate");
    expect(dashboardPath("recruiter")).toBe("/recruiter");
  });

  it("requires both a role choice and completed onboarding", () => {
    expect(
      isOnboardingComplete({
        role_selected_at: "2026-10-22T10:00:00.000Z",
        onboarding_completed_at: "2026-10-22T10:05:00.000Z",
      }),
    ).toBe(true);

    expect(isOnboardingComplete({ role_selected_at: null, onboarding_completed_at: null })).toBe(
      false,
    );

    expect(
      isOnboardingComplete({
        role_selected_at: "2026-10-22T10:00:00.000Z",
        onboarding_completed_at: null,
      }),
    ).toBe(false);

    expect(
      isOnboardingComplete({
        role_selected_at: null,
        onboarding_completed_at: "2026-10-22T10:05:00.000Z",
      }),
    ).toBe(false);
  });
});
