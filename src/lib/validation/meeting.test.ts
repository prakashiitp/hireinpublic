import { describe, expect, it } from "vitest";

import {
  DEFAULT_MEETING_DURATION,
  MEETING_AGENDA_MAX_LENGTH,
  MEETING_MAX_DAYS_AHEAD,
  MEETING_TITLE_MAX_LENGTH,
  validateMeetingProposal,
  type MeetingProposalInput,
} from "@/lib/validation/meeting";

const NOW = new Date("2026-11-01T09:00:00.000Z");

function input(overrides: Partial<MeetingProposalInput> = {}): MeetingProposalInput {
  return {
    title: "Intro chat about the work log",
    agenda: "Walk through the public projects.",
    startsAt: "2026-11-03T14:30:00.000Z",
    durationMinutes: String(DEFAULT_MEETING_DURATION),
    locationUrl: "",
    ...overrides,
  };
}

function expectOk(result: ReturnType<typeof validateMeetingProposal>) {
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("expected a valid proposal");
  return result.value;
}

function expectError(
  result: ReturnType<typeof validateMeetingProposal>,
  field: keyof MeetingProposalInput,
) {
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error("expected an invalid proposal");
  expect(result.errors[field]).toBeTruthy();
}

describe("validateMeetingProposal", () => {
  it("accepts a complete proposal", () => {
    const value = expectOk(validateMeetingProposal(input(), NOW));

    expect(value).toEqual({
      title: "Intro chat about the work log",
      agenda: "Walk through the public projects.",
      startsAt: "2026-11-03T14:30:00.000Z",
      durationMinutes: 30,
      locationUrl: null,
    });
  });

  it("trims the title and treats an empty agenda as absent", () => {
    const value = expectOk(
      validateMeetingProposal(input({ title: "  Short call  ", agenda: "  \n " }), NOW),
    );

    expect(value.title).toBe("Short call");
    expect(value.agenda).toBeNull();
  });

  it("normalizes windows line endings in the agenda", () => {
    const value = expectOk(validateMeetingProposal(input({ agenda: "first\r\nsecond" }), NOW));

    expect(value.agenda).toBe("first\nsecond");
  });

  it("rejects a title that is too short", () => {
    expectError(validateMeetingProposal(input({ title: "hi" }), NOW), "title");
  });

  it("rejects a title that is too long", () => {
    expectError(
      validateMeetingProposal(input({ title: "a".repeat(MEETING_TITLE_MAX_LENGTH + 1) }), NOW),
      "title",
    );
  });

  it("rejects a multi-line title", () => {
    expectError(validateMeetingProposal(input({ title: "first\nsecond" }), NOW), "title");
  });

  it("caps the agenda length", () => {
    expectError(
      validateMeetingProposal(input({ agenda: "a".repeat(MEETING_AGENDA_MAX_LENGTH + 1) }), NOW),
      "agenda",
    );
  });

  it("rejects invisible control characters", () => {
    expectError(validateMeetingProposal(input({ title: "ok\u0007bad" }), NOW), "title");
    expectError(validateMeetingProposal(input({ agenda: "ok\u0007bad" }), NOW), "agenda");
  });

  it("rejects a time in the past", () => {
    expectError(
      validateMeetingProposal(input({ startsAt: "2026-10-30T09:00:00.000Z" }), NOW),
      "startsAt",
    );
  });

  it("rejects a time closer than the minimum lead", () => {
    expectError(
      validateMeetingProposal(input({ startsAt: "2026-11-01T09:02:00.000Z" }), NOW),
      "startsAt",
    );
  });

  it("rejects a time beyond a year", () => {
    const tooFar = new Date(NOW.getTime() + (MEETING_MAX_DAYS_AHEAD + 5) * 24 * 60 * 60 * 1000);

    expectError(
      validateMeetingProposal(input({ startsAt: tooFar.toISOString() }), NOW),
      "startsAt",
    );
  });

  it("rejects an unparseable time", () => {
    expectError(validateMeetingProposal(input({ startsAt: "next tuesday" }), NOW), "startsAt");
    expectError(validateMeetingProposal(input({ startsAt: "" }), NOW), "startsAt");
  });

  it("normalizes an offset timestamp to UTC", () => {
    const value = expectOk(
      validateMeetingProposal(input({ startsAt: "2026-11-03T20:00:00+05:30" }), NOW),
    );

    expect(value.startsAt).toBe("2026-11-03T14:30:00.000Z");
  });

  it("only accepts the offered durations", () => {
    expectError(validateMeetingProposal(input({ durationMinutes: "37" }), NOW), "durationMinutes");
    expectError(validateMeetingProposal(input({ durationMinutes: "0" }), NOW), "durationMinutes");
    expectError(validateMeetingProposal(input({ durationMinutes: "abc" }), NOW), "durationMinutes");
  });

  it("accepts an https meeting link and rejects other schemes", () => {
    const value = expectOk(
      validateMeetingProposal(
        input({ locationUrl: "  https://meet.example.test/room/abc  " }),
        NOW,
      ),
    );

    expect(value.locationUrl).toBe("https://meet.example.test/room/abc");

    expectError(
      validateMeetingProposal(input({ locationUrl: "http://meet.example.test/room" }), NOW),
      "locationUrl",
    );
    expectError(
      validateMeetingProposal(input({ locationUrl: "javascript:alert(1)" }), NOW),
      "locationUrl",
    );
  });
});
