/**
 * Confirmation gate for permanent account deletion.
 *
 * The expected phrase is derived from the account's own handle on the server, so
 * the client cannot choose a weaker confirmation. Accounts without a handle must
 * type `DELETE`, which also covers a user who is still in onboarding.
 */

export const ACCOUNT_DELETION_CONFIRMATION_FALLBACK = "DELETE";

export function expectedDeletionConfirmation(handle: string | null | undefined): string {
  const trimmed = (handle ?? "").trim();

  return trimmed.length > 0 ? trimmed : ACCOUNT_DELETION_CONFIRMATION_FALLBACK;
}

export type AccountDeletionInput = {
  confirmation: string;
  acknowledged: boolean;
};

export type AccountDeletionResult = { ok: true } | { ok: false; error: string };

/**
 * Both checks are required: the acknowledgement catches a reflexive click, and
 * the typed phrase proves the user knows which account they are deleting.
 * Comparison is case-insensitive because handles are stored lowercase.
 */
export function validateAccountDeletion(
  input: AccountDeletionInput,
  expected: string,
): AccountDeletionResult {
  if (!input.acknowledged) {
    return {
      ok: false,
      error: "Tick the box to confirm you understand this cannot be undone.",
    };
  }

  const typed = input.confirmation.trim();

  if (!typed) {
    return { ok: false, error: `Type ${expected} to confirm.` };
  }

  if (typed.toLowerCase() !== expected.toLowerCase()) {
    return {
      ok: false,
      error: `That does not match ${expected}. Type it exactly to continue.`,
    };
  }

  return { ok: true };
}

/**
 * Maps a PostgREST/Postgres error code to a user-facing sentence. The raw
 * message is never shown: it can contain schema names and constraint details.
 */
export function accountDeletionErrorMessage(code: string | null | undefined): string {
  switch (code) {
    case "42501":
      return "Your session is not allowed to delete this account. Sign in again and retry.";
    case "P0002":
      return "That account no longer exists. Sign in again with another account.";
    case "42883":
    case "PGRST202":
      return "Account deletion is not available on this database. Nothing was changed.";
    default:
      return "Your account could not be deleted. Nothing was changed. Please try again.";
  }
}
