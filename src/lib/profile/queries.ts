import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export type OwnProfile = Pick<
  ProfileRow,
  | "handle"
  | "display_name"
  | "headline"
  | "bio"
  | "location"
  | "website_url"
  | "primary_track"
  | "availability"
  | "is_public"
  | "published_at"
>;

export type PublicProfile = Database["public"]["Views"]["public_profiles"]["Row"];

/**
 * Reads only the signed-in user's own profile. RLS limits the result; the
 * explicit id filter keeps the intent clear.
 */
export const getOwnProfile = cache(async (): Promise<OwnProfile | null> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select(
      "handle, display_name, headline, bio, location, website_url, primary_track, availability, is_public, published_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (error) return null;

  return data;
});

/**
 * Reads the public projection. The view is the only public read surface and
 * has exactly nine allowlisted columns.
 */
export const getPublicProfile = cache(async (handle: string): Promise<PublicProfile | null> => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("public_profiles")
    .select(
      "handle, display_name, headline, bio, location, website_url, primary_track, availability, published_at",
    )
    .eq("handle", handle)
    .maybeSingle();

  if (error) return null;

  return data;
});
