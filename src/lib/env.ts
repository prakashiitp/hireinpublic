/**
 * Centralised access to environment variables.
 *
 * `NEXT_PUBLIC_*` values are referenced directly so Next.js can inline them in
 * both server and browser bundles. Values are validated for presence but are
 * never logged or echoed anywhere.
 */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Missing required environment variable "${name}". Add it to .env.local (see .env.example).`,
    );
  }

  return value;
}

export const env = {
  supabaseUrl: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: required(
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  ),
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://hireinpublic-xmta.vercel.app",
} as const;
