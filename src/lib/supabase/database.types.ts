/**
 * Minimal database types for the M1–M7 foundation.
 *
 * This file mirrors the shape the Supabase CLI generates, so it can be replaced
 * later with:
 *   supabase gen types typescript --linked > src/lib/supabase/database.types.ts
 *
 * `public_profiles`, `public_projects`, `public_skills`, `public_achievements`,
 * `public_skill_evidence` and `public_tasks` are the only public read surfaces.
 * They intentionally expose allowlisted columns only. `recruiter_shortlist` and
 * `meetings` are private: they are readable only by their owning recruiter or
 * their two participants. `meeting_participants` is an authenticated-only,
 * caller-filtered projection of the other party in a meeting.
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

export type TaskStatus = "todo" | "in_progress" | "completed";

export type EvidenceSource = "self_reported" | "imported" | "verified";

export type ExperienceLevel = "student" | "intern" | "entry" | "mid" | "senior";

export type WorkMode = "remote" | "hybrid" | "onsite";

/**
 * `proposed` is a request, not a booking. Only `accepted` means confirmed, and
 * only the candidate can produce it.
 */
export type MeetingStatus = "proposed" | "accepted" | "declined" | "cancelled";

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
          target_roles: string[];
          interests: string[];
          experience_level: ExperienceLevel | null;
          work_modes: WorkMode[];
          is_public: boolean;
          published_at: string | null;
          onboarding_completed_at: string | null;
          avatar_url: string | null;
          github_username: string | null;
          role: UserRole;
          role_selected_at: string | null;
          company: string | null;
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
          target_roles?: string[];
          interests?: string[];
          experience_level?: ExperienceLevel | null;
          work_modes?: WorkMode[];
          is_public?: boolean;
          published_at?: string | null;
          onboarding_completed_at?: string | null;
          avatar_url?: string | null;
          github_username?: string | null;
          role?: UserRole;
          role_selected_at?: string | null;
          company?: string | null;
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
          target_roles?: string[];
          interests?: string[];
          experience_level?: ExperienceLevel | null;
          work_modes?: WorkMode[];
          is_public?: boolean;
          published_at?: string | null;
          onboarding_completed_at?: string | null;
          avatar_url?: string | null;
          github_username?: string | null;
          role?: UserRole;
          role_selected_at?: string | null;
          company?: string | null;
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
          video_url: string | null;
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
          video_url?: string | null;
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
          video_url?: string | null;
          status?: ProjectStatus;
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          profile_id: string;
          title: string;
          description: string | null;
          status: TaskStatus;
          career_track: CareerTrack | null;
          target_date: string | null;
          evidence_url: string | null;
          reflection: string | null;
          is_public: boolean;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          title: string;
          description?: string | null;
          status?: TaskStatus;
          career_track?: CareerTrack | null;
          target_date?: string | null;
          evidence_url?: string | null;
          reflection?: string | null;
          is_public?: boolean;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          profile_id?: string;
          title?: string;
          description?: string | null;
          status?: TaskStatus;
          career_track?: CareerTrack | null;
          target_date?: string | null;
          evidence_url?: string | null;
          reflection?: string | null;
          is_public?: boolean;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      skills: {
        Row: {
          id: string;
          profile_id: string;
          name: string;
          source: EvidenceSource;
          is_public: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          name: string;
          source?: EvidenceSource;
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          profile_id?: string;
          name?: string;
          source?: EvidenceSource;
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      achievements: {
        Row: {
          id: string;
          profile_id: string;
          title: string;
          issuer: string | null;
          issued_on: string | null;
          description: string | null;
          url: string | null;
          source: EvidenceSource;
          is_public: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          title: string;
          issuer?: string | null;
          issued_on?: string | null;
          description?: string | null;
          url?: string | null;
          source?: EvidenceSource;
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          profile_id?: string;
          title?: string;
          issuer?: string | null;
          issued_on?: string | null;
          description?: string | null;
          url?: string | null;
          source?: EvidenceSource;
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      skill_evidence: {
        Row: {
          id: string;
          skill_id: string;
          project_id: string | null;
          achievement_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          skill_id: string;
          project_id?: string | null;
          achievement_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          skill_id?: string;
          project_id?: string | null;
          achievement_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      recruiter_shortlist: {
        Row: {
          id: string;
          recruiter_id: string;
          candidate_handle: string;
          note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          recruiter_id: string;
          candidate_handle: string;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          recruiter_id?: string;
          candidate_handle?: string;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      meetings: {
        Row: {
          id: string;
          recruiter_id: string;
          candidate_handle: string;
          title: string;
          agenda: string | null;
          location_url: string | null;
          starts_at: string;
          duration_minutes: number;
          status: MeetingStatus;
          responded_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          recruiter_id: string;
          candidate_handle: string;
          title: string;
          agenda?: string | null;
          location_url?: string | null;
          starts_at: string;
          duration_minutes?: number;
          status?: MeetingStatus;
          responded_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          recruiter_id?: string;
          candidate_handle?: string;
          title?: string;
          agenda?: string | null;
          location_url?: string | null;
          starts_at?: string;
          duration_minutes?: number;
          status?: MeetingStatus;
          responded_at?: string | null;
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
          avatar_url: string | null;
          target_roles: string[];
          interests: string[];
          experience_level: ExperienceLevel | null;
          work_modes: WorkMode[];
          project_count: number;
          skill_count: number;
          task_count: number;
          evidence_score: number;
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
          video_url: string | null;
        };
        Relationships: [];
      };
      public_tasks: {
        Row: {
          id: string;
          handle: string | null;
          display_name: string | null;
          title: string;
          description: string | null;
          status: TaskStatus;
          career_track: CareerTrack | null;
          target_date: string | null;
          evidence_url: string | null;
          reflection: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Relationships: [];
      };
      public_skills: {
        Row: {
          id: string;
          handle: string | null;
          name: string;
          source: EvidenceSource;
          created_at: string;
          updated_at: string;
        };
        Relationships: [];
      };
      public_achievements: {
        Row: {
          id: string;
          handle: string | null;
          title: string;
          issuer: string | null;
          issued_on: string | null;
          description: string | null;
          url: string | null;
          source: EvidenceSource;
          created_at: string;
          updated_at: string;
        };
        Relationships: [];
      };
      public_skill_evidence: {
        Row: {
          skill_id: string;
          skill_name: string;
          handle: string | null;
          project_id: string | null;
          project_title: string | null;
          project_status: ProjectStatus | null;
          achievement_id: string | null;
          achievement_title: string | null;
        };
        Relationships: [];
      };
      meeting_participants: {
        Row: {
          id: string;
          handle: string | null;
          display_name: string | null;
          headline: string | null;
          avatar_url: string | null;
          role: UserRole;
        };
        Relationships: [];
      };
    };
    Functions: {
      /**
       * Deletes the caller's own auth user and, by cascade, every owned row.
       * Takes no arguments, so it can never target another account.
       */
      delete_my_account: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      set_my_role: {
        Args: { desired: UserRole };
        Returns: UserRole;
      };
    };
    Enums: {
      user_role: UserRole;
      career_track: CareerTrack;
      availability_status: AvailabilityStatus;
      project_status: ProjectStatus;
      task_status: TaskStatus;
      evidence_source: EvidenceSource;
      experience_level: ExperienceLevel;
      meeting_status: MeetingStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
