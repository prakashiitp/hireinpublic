/**
 * Only allow same-origin, relative redirect targets to avoid open redirects.
 *
 * Prefix checks alone are not enough: the URL parser treats a backslash as a
 * path separator for http(s), so `/\evil.com` starts with a single "/" yet
 * resolves to an external origin. The candidate is therefore resolved against
 * the request origin and accepted only when the resolved origin matches it.
 */
export function safeRedirectPath(
  next: string | null | undefined,
  origin: string,
  fallback = "/onboarding",
): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return fallback;
  }

  try {
    const normalizedOrigin = new URL(origin).origin;
    const target = new URL(next, normalizedOrigin);

    // Reject anything resolving to a different origin. This also covers
    // `/\evil.com`, because the parser treats the backslash as a separator
    // and would otherwise build a protocol-relative URL.
    if (target.origin !== normalizedOrigin) {
      return fallback;
    }

    const path = `${target.pathname}${target.search}${target.hash}`;

    // Path normalisation can itself produce an ambiguous protocol-relative
    // value (`/..//evil.com` becomes `//evil.com`), so the value handed back
    // as a relative redirect must start with exactly one slash.
    if (!path.startsWith("/") || path.startsWith("//")) {
      return fallback;
    }

    return path;
  } catch {
    return fallback;
  }
}

/**
 * Reads a redirect target from a form without trusting the submitted value.
 */
export function safeFormRedirect(
  value: FormDataEntryValue | null,
  origin: string,
  fallback = "/account",
): string {
  return safeRedirectPath(typeof value === "string" ? value : null, origin, fallback);
}
