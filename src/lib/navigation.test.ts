import { describe, expect, it } from "vitest";

import {
  candidateNavigation,
  isNavigationItemActive,
  recruiterNavigation,
  workspaceNavigation,
} from "@/lib/navigation";

describe("workspaceNavigation", () => {
  it("returns role-specific navigation only after setup", () => {
    expect(workspaceNavigation("candidate", false)).toEqual([]);
    expect(workspaceNavigation(null, true)).toEqual([]);
    expect(workspaceNavigation("candidate", true)).toBe(candidateNavigation);
    expect(workspaceNavigation("recruiter", true)).toBe(recruiterNavigation);
  });

  it("never mixes candidate and recruiter destinations", () => {
    const candidateHrefs = candidateNavigation.map((item) => item.href);
    const recruiterHrefs = recruiterNavigation.map((item) => item.href);

    expect(candidateHrefs.some((href) => href.startsWith("/recruiter"))).toBe(false);
    expect(recruiterHrefs.some((href) => href.startsWith("/candidate"))).toBe(false);
  });
});

describe("isNavigationItemActive", () => {
  it("only marks the overview active on its exact path", () => {
    expect(isNavigationItemActive("/candidate", "/candidate", "/candidate")).toBe(true);
    expect(isNavigationItemActive("/candidate/profile", "/candidate", "/candidate")).toBe(false);
  });

  it("marks nested routes active", () => {
    expect(
      isNavigationItemActive("/candidate/projects/123", "/candidate/projects", "/candidate"),
    ).toBe(true);
    expect(isNavigationItemActive("/recruiter/discover", "/recruiter/discover", "/recruiter")).toBe(
      true,
    );
  });

  it("does not confuse /candidates with /candidate", () => {
    expect(isNavigationItemActive("/candidates", "/candidate", "/candidate")).toBe(false);
  });
});
