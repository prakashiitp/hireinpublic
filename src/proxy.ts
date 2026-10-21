import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { env } from "@/lib/env";

/**
 * Next.js 16 request proxy (the renamed replacement for `middleware.ts`).
 *
 * Its only job is to refresh the Supabase session on each request and keep the
 * auth cookies in sync between the request and the response. Route protection
 * is decided at the page/action level, not by trusting client input here.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headersToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        response = NextResponse.next({ request });

        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }

        // Auth responses must not be cached by CDNs or shared proxies.
        for (const [key, value] of Object.entries(headersToSet)) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Refreshes the stored session and writes updated cookies via `setAll`.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
