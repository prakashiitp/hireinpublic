import { describe, expect, it } from "vitest";

import {
  ACCOUNT_DELETION_CONFIRMATION_FALLBACK,
  accountDeletionErrorMessage,
  expectedDeletionConfirmation,
  validateAccountDeletion,
} from "@/lib/validation/account";

describe("expectedDeletionConfirmation", () => {
  it("uses the account handle when there is one", () => {
    expect(expectedDeletionConfirmation("prakash.jha")).toBe("prakash.jha");
  });

  it("trims the handle", () => {
    expect(expectedDeletionConfirmation("  prakash  ")).toBe("prakash");
  });

  it("falls back to DELETE when there is no handle", () => {
    expect(expectedDeletionConfirmation(null)).toBe(ACCOUNT_DELETION_CONFIRMATION_FALLBACK);
    expect(expectedDeletionConfirmation(undefined)).toBe(ACCOUNT_DELETION_CONFIRMATION_FALLBACK);
    expect(expectedDeletionConfirmation("   ")).toBe(ACCOUNT_DELETION_CONFIRMATION_FALLBACK);
  });
});

describe("validateAccountDeletion", () => {
  const expected = "prakash.jha";

  it("accepts the handle plus the acknowledgement", () => {
    expect(
      validateAccountDeletion({ confirmation: "prakash.jha", acknowledged: true }, expected),
    ).toEqual({ ok: true });
  });

  it("is case-insensitive and trims whitespace", () => {
    expect(
      validateAccountDeletion({ confirmation: "  PRAKASH.JHA  ", acknowledged: true }, expected),
    ).toEqual({ ok: true });
  });

  it("rejects a missing acknowledgement even with the right phrase", () => {
    const result = validateAccountDeletion(
      { confirmation: "prakash.jha", acknowledged: false },
      expected,
    );

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected a rejection");
    expect(result.error).toContain("cannot be undone");
  });

  it("rejects an empty confirmation", () => {
    const result = validateAccountDeletion({ confirmation: "   ", acknowledged: true }, expected);

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected a rejection");
    expect(result.error).toContain(expected);
  });

  it("rejects a different phrase", () => {
    const result = validateAccountDeletion(
      { confirmation: "prakash", acknowledged: true },
      expected,
    );

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected a rejection");
    expect(result.error).toContain(expected);
  });

  it("rejects a confirmation that only looks similar", () => {
    for (const wrong of ["prakash.jhaa", "prakash.jh", "delete", "DELETE"]) {
      expect(
        validateAccountDeletion({ confirmation: wrong, acknowledged: true }, expected).ok,
      ).toBe(false);
    }
  });

  it("requires DELETE when there is no handle", () => {
    const fallback = expectedDeletionConfirmation(null);

    expect(
      validateAccountDeletion({ confirmation: "delete", acknowledged: true }, fallback),
    ).toEqual({ ok: true });
    expect(
      validateAccountDeletion({ confirmation: "someone", acknowledged: true }, fallback).ok,
    ).toBe(false);
  });
});

describe("accountDeletionErrorMessage", () => {
  it("explains an authorization failure without leaking internals", () => {
    const message = accountDeletionErrorMessage("42501");

    expect(message).toContain("not allowed");
    expect(message).not.toContain("42501");
    expect(message).not.toMatch(/auth\.|policy|constraint/i);
  });

  it("explains a missing account", () => {
    expect(accountDeletionErrorMessage("P0002")).toContain("no longer exists");
  });

  it("explains a database that has not applied M8", () => {
    expect(accountDeletionErrorMessage("42883")).toContain("not available");
    expect(accountDeletionErrorMessage("PGRST202")).toContain("not available");
  });

  it("uses a safe generic message for anything else", () => {
    const message = accountDeletionErrorMessage(undefined);

    expect(message).toContain("could not be deleted");
    expect(message).toContain("Nothing was changed");
  });
});
