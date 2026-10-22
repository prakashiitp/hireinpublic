import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

/**
 * Only allow same-origin, relative redirect targets to avoid open redirects.
 *
 * Prefix checks alone are not enough: the URL parser treats a backslash as a
 * path separator for http(s), so `/\evil.com` starts with a single "/" yet
 * resolves to an external origin. The candidate is therefore resolved against
 * the request origin and accepted only when the resolved origin matches it.
 */
function safeRedirectPath(next: string | null, origin: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/onboarding";
  }

  try {
    const target = new URL(next, origin);

    // Reject anything resolving to a different origin. This also covers
    // `/\evil.com`, because the parser treats the backslash as a separator
    // and would otherwise build a protocol-relative URL.
    if (target.origin !== origin) {
      return "/onboarding";
    }

    const path = `${target.pathname}${target.search}${target.hash}`;

    // Path normalisation can itself produce an ambiguous protocol-relative
    // value (`/..//evil.com` becomes `//evil.com`), so the value handed back
    // as a relative redirect must start with exactly one slash.
    if (!path.startsWith("/") || path.startsWith("//")) {
      return "/onboarding";
    }

    return path;
  } catch {
    return "/onboarding";
  }
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"), origin);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  return NextResponse.redirect(new URL("/sign-in?error=callback", origin));
}
