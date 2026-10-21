import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { env } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 *
 * A new client must be created for every request. Cookie writes are attempted
 * so refreshed sessions persist; when called from a Server Component (where
 * cookies are read-only) the write throws and is ignored, because session
 * refresh is handled by `src/proxy.ts`.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Component: cookies are read-only here. The proxy refreshes
          // the session instead, so this is safe to ignore.
        }
      },
    },
  });
}
