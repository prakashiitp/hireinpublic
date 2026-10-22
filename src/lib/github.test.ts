import { describe, expect, it } from "vitest";

import {
  GitHubImportError,
  githubImportErrorMessage,
  mapGitHubProfile,
  normalizeGitHubUsername,
  validateGitHubUsername,
} from "@/lib/github";

describe("GitHub username validation", () => {
  it("normalizes an @ prefix and whitespace", () => {
    expect(normalizeGitHubUsername("  @octocat ")).toBe("octocat");
  });

  it("accepts valid usernames and rejects malformed ones", () => {
    expect(validateGitHubUsername("octocat")).toBeNull();
    expect(validateGitHubUsername("octo-cat")).toBeNull();
    expect(validateGitHubUsername("octo--cat")).toBeTruthy();
    expect(validateGitHubUsername("-octocat")).toBeTruthy();
    expect(validateGitHubUsername("octocat-")).toBeTruthy();
    expect(validateGitHubUsername("octo cat")).toBeTruthy();
    expect(validateGitHubUsername("")).toBeTruthy();
  });
});

describe("mapGitHubProfile", () => {
  it("maps only the fields the product stores", () => {
    const preview = mapGitHubProfile({
      login: "octocat",
      name: "The Octocat",
      bio: "Builds things.\nSometimes in public.",
      location: "San Francisco",
      blog: "https://github.blog",
      avatar_url: "https://avatars.githubusercontent.com/u/583231?v=4",
      html_url: "https://github.com/octocat",
      public_repos: 8,
    });

    expect(preview.login).toBe("octocat");
    expect(preview.profileUrl).toBe("https://github.com/octocat");
    expect(preview.publicRepos).toBe(8);
    expect(preview.fields.map((field) => field.key)).toEqual([
      "displayName",
      "bio",
      "location",
      "websiteUrl",
      "avatarUrl",
    ]);
    expect(preview.fields.find((field) => field.key === "bio")?.value).toBe(
      "Builds things.\nSometimes in public.",
    );
  });

  it("never invents a display name from the login", () => {
    const preview = mapGitHubProfile({ login: "octocat", name: null, bio: null });

    expect(preview.fields).toEqual([]);
    expect(preview.name).toBeNull();
  });

  it("skips invalid or unsafe values instead of truncating them", () => {
    const preview = mapGitHubProfile({
      login: "octocat",
      name: "x".repeat(100),
      bio: "line\n".repeat(20),
      location: "a".repeat(100),
      blog: "http://insecure.example",
      avatar_url: "http://insecure.example/avatar.png",
    });

    expect(preview.fields).toEqual([]);
    expect(preview.skipped.map((field) => field.label)).toEqual([
      "Display name",
      "Bio",
      "Location",
      "Website",
      "Profile image",
    ]);
  });

  it("keeps a valid subset when some fields are unavailable", () => {
    const preview = mapGitHubProfile({
      login: "octocat",
      name: "The Octocat",
      blog: "not a url",
    });

    expect(preview.fields).toEqual([
      { key: "displayName", label: "Display name", value: "The Octocat" },
    ]);
    expect(preview.skipped).toHaveLength(1);
  });
});

describe("githubImportErrorMessage", () => {
  it("returns friendly messages for known failure codes", () => {
    expect(githubImportErrorMessage(new GitHubImportError("not_found", "missing"))).toContain(
      "could not be found",
    );
    expect(githubImportErrorMessage(new GitHubImportError("rate_limited", "limited"))).toContain(
      "limiting imports",
    );
  });

  it("falls back safely for unknown errors", () => {
    expect(githubImportErrorMessage(new Error("raw detail"))).toContain("could not read");
  });
});
