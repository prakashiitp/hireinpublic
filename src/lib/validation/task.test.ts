import { describe, expect, it } from "vitest";

import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  mapTaskError,
  validateTask,
  type TaskInput,
} from "@/lib/validation/task";

function validTask(overrides: Partial<TaskInput> = {}): TaskInput {
  return {
    title: "Ship rate limiting",
    description: "Implemented a token bucket and wrote tests for the edge cases.",
    status: "in_progress",
    careerTrack: "software",
    targetDate: "2026-11-01",
    evidenceUrl: "https://github.com/example/rate-limit/pull/12",
    reflection: "Learned how to reason about burst traffic and retry behaviour.",
    isPublic: true,
    ...overrides,
  };
}

describe("task validation", () => {
  it("accepts a valid task and normalizes empty optionals", () => {
    const result = validateTask(
      validTask({
        description: "  ",
        reflection: "",
        evidenceUrl: "",
        targetDate: "",
        careerTrack: "",
      }),
    );

    expect(result.errors).toEqual({});
    expect(result.values).toMatchObject({
      title: "Ship rate limiting",
      description: null,
      reflection: null,
      evidenceUrl: null,
      targetDate: null,
      careerTrack: null,
      status: "in_progress",
      isPublic: true,
    });
  });

  it("enforces title and description limits", () => {
    expect(
      validateTask(validTask({ title: "a".repeat(TASK_TITLE_MAX_LENGTH) })).errors.title,
    ).toBeUndefined();
    expect(validateTask(validTask({ title: "ab" })).errors.title).toBeDefined();
    expect(
      validateTask(validTask({ title: "a".repeat(TASK_TITLE_MAX_LENGTH + 1) })).errors.title,
    ).toBeDefined();
    expect(
      validateTask(validTask({ description: "a".repeat(TASK_DESCRIPTION_MAX_LENGTH) })).errors
        .description,
    ).toBeUndefined();
    expect(
      validateTask(validTask({ description: "a".repeat(TASK_DESCRIPTION_MAX_LENGTH + 1) })).errors
        .description,
    ).toBeDefined();
  });

  it("rejects unsupported characters and single-line titles", () => {
    expect(validateTask(validTask({ title: "Ship\nit" })).errors.title).toBeDefined();
    expect(validateTask(validTask({ title: "Ship\u202E" })).errors.title).toBeDefined();
  });

  it("rejects invalid evidence URLs, dates, statuses and tracks", () => {
    expect(
      validateTask(validTask({ evidenceUrl: "http://example.com" })).errors.evidenceUrl,
    ).toBeDefined();
    expect(validateTask(validTask({ targetDate: "2026-02-30" })).errors.targetDate).toBeDefined();
    expect(validateTask(validTask({ status: "shipped" })).errors.status).toBeDefined();
    expect(validateTask(validTask({ careerTrack: "wizardry" })).errors.careerTrack).toBeDefined();
  });

  it("defaults an unknown status to todo", () => {
    expect(validateTask(validTask({ status: "" })).values.status).toBe("todo");
  });

  it("maps database failures to friendly messages", () => {
    expect(mapTaskError({ code: "23514", message: "tasks_evidence_url" }).message).toContain(
      "evidence URL",
    );
    expect(mapTaskError({ code: "42501" }).message).toContain("permission");
    expect(mapTaskError({ code: "42P01" }).message).toContain("migration");
    expect(mapTaskError({}).message).toContain("Could not save");
  });
});
