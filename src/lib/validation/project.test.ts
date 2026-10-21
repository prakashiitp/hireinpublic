import { describe, expect, it } from "vitest";

import {
  PROJECT_SUMMARY_MAX_LENGTH,
  PROJECT_TITLE_MAX_LENGTH,
  mapProjectError,
  validateProject,
  type ProjectInput,
} from "@/lib/validation/project";

function validProject(overrides: Partial<ProjectInput> = {}): ProjectInput {
  return {
    title: "Ledger API",
    summary: "Built a small ledger API with tests and documented trade-offs.",
    repositoryUrl: "https://github.com/example/ledger-api",
    demoUrl: "https://example.com/ledger",
    videoUrl: "https://example.com/ledger-demo.mp4",
    status: "done",
    ...overrides,
  };
}

describe("project validation", () => {
  it("accepts a valid project", () => {
    const result = validateProject(validProject());

    expect(result.errors).toEqual({});
    expect(result.values).toMatchObject({
      title: "Ledger API",
      status: "done",
      repositoryUrl: "https://github.com/example/ledger-api",
      demoUrl: "https://example.com/ledger",
      videoUrl: "https://example.com/ledger-demo.mp4",
    });
  });

  it("enforces title and summary limits", () => {
    expect(
      validateProject(validProject({ title: "a".repeat(PROJECT_TITLE_MAX_LENGTH) })).errors.title,
    ).toBeUndefined();
    expect(
      validateProject(validProject({ title: "a".repeat(PROJECT_TITLE_MAX_LENGTH + 1) })).errors
        .title,
    ).toBeDefined();
    expect(validateProject(validProject({ title: "ab" })).errors.title).toBeDefined();

    expect(
      validateProject(validProject({ summary: "a".repeat(PROJECT_SUMMARY_MAX_LENGTH) })).errors
        .summary,
    ).toBeUndefined();
    expect(
      validateProject(validProject({ summary: "a".repeat(PROJECT_SUMMARY_MAX_LENGTH + 1) })).errors
        .summary,
    ).toBeDefined();
  });

  it("rejects unsupported characters and single-line title breaks", () => {
    expect(validateProject(validProject({ title: "Ledger\nAPI" })).errors.title).toBeDefined();
    expect(validateProject(validProject({ title: "Ledger\u202E" })).errors.title).toBeDefined();
    expect(
      validateProject(validProject({ summary: "Built\u200Bthis ledger" })).errors.summary,
    ).toBeDefined();
  });

  it("normalizes summary line breaks", () => {
    const result = validateProject(validProject({ summary: "line one\r\nline two\rline three" }));

    expect(result.errors.summary).toBeUndefined();
    expect(result.values.summary).toBe("line one\nline two\nline three");
  });

  it("validates optional project URLs", () => {
    const repository = validateProject(
      validProject({ repositoryUrl: "https://trusted.example@evil.example" }),
    );
    expect(repository.errors.repositoryUrl).toContain("Repository URL");

    const demo = validateProject(validProject({ demoUrl: "https://example.com:99999" }));
    expect(demo.errors.demoUrl).toBeDefined();

    const video = validateProject(
      validProject({ videoUrl: "https://trusted.example@evil.example/video" }),
    );
    expect(video.errors.videoUrl).toContain("Video URL");

    expect(
      validateProject(validProject({ repositoryUrl: "", demoUrl: "", videoUrl: "" })).errors,
    ).toEqual({});
  });

  it("rejects unknown statuses and defaults a blank status", () => {
    expect(validateProject(validProject({ status: "shipped" })).errors.status).toBeDefined();
    expect(validateProject(validProject({ status: "" })).values.status).toBe("in_progress");
  });

  it("maps expected database failures", () => {
    expect(mapProjectError({ code: "42P01" }).message).toContain("not available");
    expect(mapProjectError({ code: "42501" }).message).toContain("permission");
    expect(mapProjectError({ code: "23514", message: "violates projects_urls" }).message).toContain(
      "URLs",
    );
  });
});
