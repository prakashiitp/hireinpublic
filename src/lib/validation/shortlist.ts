import { hasForbiddenTextCharacters } from "@/lib/validation/profile";

export const SHORTLIST_NOTE_MAX_LENGTH = 1000;

/**
 * Normalizes and validates a recruiter's private note. An empty note is a valid
 * "clear the note" value, so it becomes null rather than an error.
 */
export function validateShortlistNote(raw: string): {
  value: string | null;
  error: string | null;
} {
  const note = raw.replace(/\r\n?/g, "\n").trim();

  if (!note) return { value: null, error: null };

  if (Array.from(note).length > SHORTLIST_NOTE_MAX_LENGTH) {
    return {
      value: null,
      error: `Notes must be ${SHORTLIST_NOTE_MAX_LENGTH} characters or fewer.`,
    };
  }

  if (hasForbiddenTextCharacters(note)) {
    return { value: null, error: "Notes contain unsupported characters." };
  }

  return { value: note, error: null };
}
