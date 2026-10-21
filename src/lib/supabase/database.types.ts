/**
 * Minimal database types for the M1/M2/M3 foundation.
 *
 * This file mirrors the shape the Supabase CLI generates, so it can be replaced
 * later with:
 *   supabase gen types typescript --linked > src/lib/supabase/database.types.ts
 *
 * `public_profiles` and `public_projects` are the only public read surfaces.
 * They intentionally expose allowlisted columns only.
 */
export type UserRole = "candidate" | "recruiter";

export type CareerTrack =
  | "software"
  | "ai_ml"
  | "data_science"
  | "research"
  | "cloud_devops"
  | "security"
  | "design"
  | "other";

export type AvailabilityStatus = "open" | "open_to_opportunities" | "not_looking";

export type ProjectStatus = "planned" | "in_progress" | "done";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          handle: string | null;
          display_name: string | null;
          headline: string | null;
          bio: string | null;
          location: string | null;
          website_url: string | null;
          primary_track: CareerTrack | null;
          availability: AvailabilityStatus | null;
          is_public: boolean;
          published_at: string | null;
          avatar_url: string | null;
          github_username: string | null;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          handle?: string | null;
          display_name?: string | null;
          headline?: string | null;
          bio?: string | null;
          location?: string | null;
          website_url?: string | null;
          primary_track?: CareerTrack | null;
          availability?: AvailabilityStatus | null;
          is_public?: boolean;
          published_at?: string | null;
          avatar_url?: string | null;
          github_username?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          handle?: string | null;
          display_name?: string | null;
          headline?: string | null;
          bio?: string | null;
          location?: string | null;
          website_url?: string | null;
          primary_track?: CareerTrack | null;
          availability?: AvailabilityStatus | null;
          is_public?: boolean;
          published_at?: string | null;
          avatar_url?: string | null;
          github_username?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          profile_id: string;
          title: string;
          summary: string;
          repository_url: string | null;
          demo_url: string | null;
          status: ProjectStatus;
          is_public: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          title: string;
          summary: string;
          repository_url?: string | null;
          demo_url?: string | null;
          status?: ProjectStatus;
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          profile_id?: string;
          title?: string;
          summary?: string;
          repository_url?: string | null;
          demo_url?: string | null;
          status?: ProjectStatus;
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      public_profiles: {
        Row: {
          handle: string | null;
          display_name: string | null;
          headline: string | null;
          bio: string | null;
          location: string | null;
          website_url: string | null;
          primary_track: CareerTrack | null;
          availability: AvailabilityStatus | null;
          published_at: string | null;
        };
        Relationships: [];
      };
      public_projects: {
        Row: {
          id: string;
          handle: string | null;
          title: string;
          summary: string;
          repository_url: string | null;
          demo_url: string | null;
          status: ProjectStatus;
          created_at: string;
          updated_at: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      user_role: UserRole;
      career_track: CareerTrack;
      availability_status: AvailabilityStatus;
      project_status: ProjectStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
