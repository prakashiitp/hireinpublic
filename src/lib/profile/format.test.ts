import { describe, expect, it } from "vitest";

import {
  availabilityLabels,
  careerTrackLabels,
  experienceLevelLabels,
  formatAvailability,
  formatExperienceLevel,
  formatPublishedDate,
  formatTargetRole,
  formatTrack,
  formatWebsiteLabel,
  formatWorkModes,
  getInitials,
  targetRoleLabels,
  workModeLabels,
} from "@/lib/profile/format";

describe("profile formatting", () => {
  it("builds initials from the first and last word", () => {
    expect(getInitials("Ananya Rao")).toBe("AR");
    expect(getInitials("  Mary Jane Watson  ")).toBe("MW");
    expect(getInitials("Ananya")).toBe("A");
    expect(getInitials("")).toBe("?");
    expect(getInitials(null)).toBe("?");
  });

  it("formats track and availability labels", () => {
    expect(formatTrack("software")).toBe(careerTrackLabels.software);
    expect(formatTrack("ai_ml")).toBe(careerTrackLabels.ai_ml);
    expect(formatTrack(null)).toBeNull();
    expect(formatAvailability("open")).toBe(availabilityLabels.open);
    expect(formatAvailability("not_looking")).toBe(availabilityLabels.not_looking);
    expect(formatAvailability(null)).toBeNull();
  });

  it("formats experience levels and work arrangements", () => {
    expect(formatExperienceLevel("entry")).toBe(experienceLevelLabels.entry);
    expect(formatExperienceLevel("student")).toBe(experienceLevelLabels.student);
    expect(formatExperienceLevel(null)).toBeNull();

    expect(formatWorkModes(["remote", "hybrid"] as const)).toBe(
      `${workModeLabels.remote} · ${workModeLabels.hybrid}`,
    );
    expect(formatWorkModes(["onsite"] as const)).toBe(workModeLabels.onsite);
    expect(formatWorkModes([])).toBeNull();
    expect(formatWorkModes(null)).toBeNull();
  });

  it("formats target-role slugs and falls back safely", () => {
    expect(formatTargetRole("frontend_engineering")).toBe(targetRoleLabels.frontend_engineering);
    expect(formatTargetRole("custom_role")).toBe("Custom Role");
    expect(formatTargetRole("")).toBe("Role");
  });

  it("formats published dates deterministically in UTC", () => {
    expect(formatPublishedDate("2026-10-21T12:00:00Z")).toBe("21 Oct 2026");
    expect(formatPublishedDate("2026-01-01T00:00:00Z")).toBe("1 Jan 2026");
    expect(formatPublishedDate(null)).toBeNull();
    expect(formatPublishedDate("not-a-date")).toBeNull();
  });

  it("removes the scheme and a trailing slash from website labels", () => {
    expect(formatWebsiteLabel("https://example.com/")).toBe("example.com");
    expect(formatWebsiteLabel("https://example.com/path")).toBe("example.com/path");
    expect(formatWebsiteLabel("https://example.com/path?x=1#section")).toBe(
      "example.com/path?x=1#section",
    );
    expect(formatWebsiteLabel("https://example.com:8443/")).toBe("example.com:8443");
  });

  it("shows the parsed host instead of any userinfo", () => {
    expect(formatWebsiteLabel("https://trusted.example@evil.example")).toBe("evil.example");
    expect(formatWebsiteLabel("https://trusted.example@evil.example/path")).toBe(
      "evil.example/path",
    );
  });

  it("falls back safely for invalid or non-https websites", () => {
    expect(formatWebsiteLabel("not a url")).toBe("Website");
    expect(formatWebsiteLabel("http://example.com")).toBe("Website");
  });
});
