import { DISPLAY_NAME_MAX_LENGTH, validateSingleLine } from "@/lib/validation/profile";

export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export type SignInInput = {
  email: string;
  password: string;
};

export type SignUpInput = {
  displayName: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type AuthFieldErrors = {
  displayName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

export type AuthValidationResult<T> = {
  errors: AuthFieldErrors;
  values: T;
};

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateEmail(raw: string): string | null {
  const email = normalizeEmail(raw);

  if (!email) return "Enter your email address.";
  if (Array.from(email).length > EMAIL_MAX_LENGTH) {
    return `Email must be ${EMAIL_MAX_LENGTH} characters or fewer.`;
  }
  if (/\s/.test(email)) return "Enter a valid email address.";

  // Deliberately pragmatic: the address is verified by Supabase, not by a
  // complicated local regular expression.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "Enter a valid email address.";
  }

  return null;
}

export function validatePassword(raw: string): string | null {
  const length = new TextEncoder().encode(raw).length;

  if (!raw) return "Enter your password.";
  if (length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (length > PASSWORD_MAX_LENGTH) {
    return `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`;
  }

  return null;
}

export function validateSignInInput(input: SignInInput): AuthValidationResult<SignInInput> {
  const errors: AuthFieldErrors = {};
  const email = normalizeEmail(input.email);
  const emailError = validateEmail(email);
  const passwordError = validatePassword(input.password);

  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;

  return {
    errors,
    values: { email, password: input.password },
  };
}

export function validateSignUpInput(input: SignUpInput): AuthValidationResult<SignUpInput> {
  const errors: AuthFieldErrors = {};
  const displayName = input.displayName.trim();
  const email = normalizeEmail(input.email);
  const displayNameError =
    validateSingleLine(displayName, "Display name", DISPLAY_NAME_MAX_LENGTH) ??
    (displayName.length === 0 ? "Enter your name." : null);
  const emailError = validateEmail(email);
  const passwordError = validatePassword(input.password);

  if (displayNameError) errors.displayName = displayNameError;
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;

  if (!errors.password && input.password !== input.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return {
    errors,
    values: {
      displayName,
      email,
      password: input.password,
      confirmPassword: input.confirmPassword,
    },
  };
}

/**
 * Friendly, deliberately generic messages for Supabase auth errors. Raw
 * provider errors are never echoed to the browser.
 */
export function authErrorMessage(input: { code?: string; message?: string }): string {
  const code = input.code?.toLowerCase() ?? "";
  const message = input.message?.toLowerCase() ?? "";

  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return "Confirm your email address before signing in. Check your inbox for the link.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    message.includes("rate limit") ||
    message.includes("too many")
  ) {
    return "Too many attempts. Wait a moment and try again.";
  }

  if (code === "weak_password" || message.includes("password should be")) {
    return `Choose a password with at least ${PASSWORD_MIN_LENGTH} characters.`;
  }

  if (code === "signup_disabled") {
    return "Email sign-up is temporarily unavailable. Please try again later.";
  }

  if (code === "user_already_exists" || message.includes("already registered")) {
    return "An account with this email already exists. Try signing in instead.";
  }

  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return "Email or password is incorrect.";
  }

  return "We could not complete that request. Please try again.";
}
