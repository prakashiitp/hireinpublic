import { describe, expect, it } from "vitest";

import {
  authErrorMessage,
  normalizeEmail,
  validateEmail,
  validatePassword,
  validateSignInInput,
  validateSignUpInput,
} from "@/lib/validation/auth";

describe("normalizeEmail", () => {
  it("trims and lowercases addresses", () => {
    expect(normalizeEmail("  Person@Example.COM ")).toBe("person@example.com");
  });
});

describe("validateEmail", () => {
  it("accepts ordinary addresses", () => {
    expect(validateEmail("person@example.com")).toBeNull();
  });

  it("rejects empty, malformed, and overlong addresses", () => {
    expect(validateEmail("")).toBeTruthy();
    expect(validateEmail("not-an-email")).toBeTruthy();
    expect(validateEmail("two words@example.com")).toBeTruthy();
    expect(validateEmail(`${"a".repeat(250)}@example.com`)).toBeTruthy();
  });
});

describe("validatePassword", () => {
  it("enforces the minimum and maximum byte length", () => {
    expect(validatePassword("short")).toBeTruthy();
    expect(validatePassword("long-enough")).toBeNull();
    expect(validatePassword("a".repeat(73))).toBeTruthy();
  });
});

describe("validateSignInInput", () => {
  it("normalizes the email and keeps the password untouched", () => {
    const result = validateSignInInput({
      email: " Person@Example.com ",
      password: " my password ",
    });

    expect(result.errors).toEqual({});
    expect(result.values).toEqual({
      email: "person@example.com",
      password: " my password ",
    });
  });
});

describe("validateSignUpInput", () => {
  const valid = {
    displayName: "  Ada Lovelace  ",
    email: " ADA@Example.com ",
    password: "correct horse",
    confirmPassword: "correct horse",
  };

  it("trims the display name and normalizes the email", () => {
    const result = validateSignUpInput(valid);

    expect(result.errors).toEqual({});
    expect(result.values.displayName).toBe("Ada Lovelace");
    expect(result.values.email).toBe("ada@example.com");
  });

  it("reports each invalid field without throwing", () => {
    const result = validateSignUpInput({
      displayName: "",
      email: "nope",
      password: "short",
      confirmPassword: "different",
    });

    expect(result.errors.displayName).toBeTruthy();
    expect(result.errors.email).toBeTruthy();
    expect(result.errors.password).toBeTruthy();
    expect(result.errors.confirmPassword).toBeUndefined();
  });

  it("requires matching passwords", () => {
    const result = validateSignUpInput({ ...valid, confirmPassword: "mismatch" });

    expect(result.errors.confirmPassword).toBe("Passwords do not match.");
  });
});

describe("authErrorMessage", () => {
  it("maps common provider errors to safe copy", () => {
    expect(authErrorMessage({ code: "invalid_credentials" })).toBe(
      "Email or password is incorrect.",
    );
    expect(authErrorMessage({ code: "email_not_confirmed" })).toContain("Confirm your email");
    expect(authErrorMessage({ code: "over_email_send_rate_limit" })).toContain("Too many");
    expect(authErrorMessage({ message: "Invalid login credentials" })).toBe(
      "Email or password is incorrect.",
    );
  });

  it("never returns the raw provider message", () => {
    expect(authErrorMessage({ code: "unknown", message: "database detail leak" })).toBe(
      "We could not complete that request. Please try again.",
    );
  });
});
