-- M6: Recruiter tooling
--
-- Adds the first recruiter-facing primitives:
--
--   1. Experience level and work modes (remote / hybrid / onsite) on profiles,
--      so discovery can be filtered the way modern tech hiring actually works.
--   2. Evidence counts on the public_profiles projection. These are derived
--      from the already public projects / skills / tasks views, so they expose
--      nothing new, and they let discovery sort by "most evidence" in SQL
--      instead of joining counts in memory.
--   3. A private recruiter shortlist with per-candidate notes.
--
-- Ranking rule (product decision, enforced by design here): candidate order is
-- derived only from public evidence. The shortlist, its notes, payment and
-- sponsorship never feed into ordering. Nothing in this migration is readable
-- by the shortlisted candidate.
--
-- This migration is written to be safely re-runnable. It is intended to be
-- reviewed and applied manually after M1 through M5. It does not run
-- automatically from the application.
--
-- Pre-flight:
--   1. M1, M2, M3, M4 and M5 are applied (public.tasks and public.skills must
--      exist because public_profiles counts them).
--   2. Export public.profiles and public.projects to CSV before applying if the
--      project is already hosted.
--
-- Rollback (manual):
--   drop table if exists public.recruiter_shortlist;
--   alter table public.profiles drop constraint if exists profiles_work_modes_valid;
--   alter table public.profiles drop column if exists work_modes;
--   alter table public.profiles drop column if exists experience_level;
--   drop type if exists public.experience_level;
--   -- then restore the M4 public_profiles definition (twelve columns).

begin;

-- ---------------------------------------------------------------------------
-- 1. Experience level
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_type
    where typname = 'experience_level'
      and typnamespace = 'public'::regnamespace
  ) then
    create type public.experience_level as enum (
      'student', 'intern', 'entry', 'mid', 'senior'
    );
  end if;
end
$$;

alter table public.profiles
  add column if not exists experience_level public.experience_level;

comment on column public.profiles.experience_level is
  'Self-declared experience level. Optional; used only as a discovery filter.';

-- ---------------------------------------------------------------------------
-- 2. Work modes (remote / hybrid / onsite)
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists work_modes text[] not null default '{}';

comment on column public.profiles.work_modes is
  'Work arrangements the candidate wants. A subset of remote, hybrid, onsite.';

-- Allowed values only, no nulls and no more than three entries. Duplicates are
-- rejected by validation; this constraint keeps the stored set well-formed even
-- if a client bypasses it.
alter table public.profiles drop constraint if exists profiles_work_modes_valid;
alter table public.profiles add constraint profiles_work_modes_valid check (
  cardinality(work_modes) <= 3
  and work_modes <@ array['remote', 'hybrid', 'onsite']::text[]
  and array_position(work_modes, null) is null
);

create index if not exists profiles_experience_level_idx
  on public.profiles (experience_level)
  where is_public = true;

create index if not exists profiles_work_modes_idx
  on public.profiles using gin (work_modes)
  where is_public = true;

-- ---------------------------------------------------------------------------
-- 3. Recruiter shortlist with private notes
-- ---------------------------------------------------------------------------
-- The candidate is referenced by handle, not by profile id, so the public
-- identity is what crosses the boundary. ON UPDATE CASCADE keeps the entry
-- attached if a candidate renames their handle. Entries survive a candidate
-- unpublishing: the recruiter keeps their own note, and the shortlist screen
-- simply shows the record is no longer public.
create table if not exists public.recruiter_shortlist (
  id uuid primary key default gen_random_uuid(),
  recruiter_id uuid not null references public.profiles (id) on delete cascade,
  candidate_handle text not null
    references public.profiles (handle) on update cascade on delete cascade,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.recruiter_shortlist is
  'Private recruiter shortlist. Readable and writable only by its owner (recruiter_id = auth.uid()). Never exposed publicly and never used for ranking.';

comment on column public.recruiter_shortlist.note is
  'Private working note about the candidate. Visible only to the recruiter who wrote it; the candidate can never read it.';

create unique index if not exists recruiter_shortlist_owner_candidate_idx
  on public.recruiter_shortlist (recruiter_id, candidate_handle);

create index if not exists recruiter_shortlist_owner_created_idx
  on public.recruiter_shortlist (recruiter_id, created_at desc);

alter table public.recruiter_shortlist drop constraint if exists recruiter_shortlist_note_limits;
alter table public.recruiter_shortlist add constraint recruiter_shortlist_note_limits check (
  note is null or char_length(note) <= 1000
);

alter table public.recruiter_shortlist drop constraint if exists recruiter_shortlist_note_format;
alter table public.recruiter_shortlist add constraint recruiter_shortlist_note_format check (
  note is null or public.profile_text_is_valid(note, true)
);

drop trigger if exists recruiter_shortlist_set_updated_at on public.recruiter_shortlist;
create trigger recruiter_shortlist_set_updated_at
  before update on public.recruiter_shortlist
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.recruiter_shortlist enable row level security;

drop policy if exists recruiter_shortlist_select_own on public.recruiter_shortlist;
create policy recruiter_shortlist_select_own
  on public.recruiter_shortlist
  for select
  to authenticated
  using (recruiter_id = (select auth.uid()));

drop policy if exists recruiter_shortlist_insert_own on public.recruiter_shortlist;
create policy recruiter_shortlist_insert_own
  on public.recruiter_shortlist
  for insert
  to authenticated
  with check (recruiter_id = (select auth.uid()));

drop policy if exists recruiter_shortlist_update_own on public.recruiter_shortlist;
create policy recruiter_shortlist_update_own
  on public.recruiter_shortlist
  for update
  to authenticated
  using (recruiter_id = (select auth.uid()))
  with check (recruiter_id = (select auth.uid()));

drop policy if exists recruiter_shortlist_delete_own on public.recruiter_shortlist;
create policy recruiter_shortlist_delete_own
  on public.recruiter_shortlist
  for delete
  to authenticated
  using (recruiter_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 5. Public projection view
-- ---------------------------------------------------------------------------
-- security_invoker = false is required: the view owner reads the base tables
-- without RLS and applies the public filters. Twelve allowlisted profile
-- columns are kept in place; M6 appends the recruiter filters and the derived
-- evidence counts. The counts are aggregates over rows that are already public
-- through public_projects, public_skills and public_tasks.
create or replace view public.public_profiles
with (security_invoker = false) as
select
  b.handle,
  b.display_name,
  b.headline,
  b.bio,
  b.location,
  b.website_url,
  b.primary_track,
  b.availability,
  b.published_at,
  b.avatar_url,
  b.target_roles,
  b.interests,
  b.experience_level,
  b.work_modes,
  b.project_count,
  b.skill_count,
  b.task_count,
  (b.project_count + b.skill_count + b.task_count) as evidence_score
from (
  select
    p.handle,
    p.display_name,
    p.headline,
    p.bio,
    p.location,
    p.website_url,
    p.primary_track,
    p.availability,
    p.published_at,
    p.avatar_url,
    p.target_roles,
    p.interests,
    p.experience_level,
    p.work_modes,
    (
      select count(*)
      from public.projects pj
      where pj.profile_id = p.id
        and pj.is_public = true
    )::int as project_count,
    (
      select count(*)
      from public.skills sk
      where sk.profile_id = p.id
        and sk.is_public = true
    )::int as skill_count,
    (
      select count(*)
      from public.tasks tk
      where tk.profile_id = p.id
        and tk.is_public = true
    )::int as task_count
  from public.profiles p
  where p.is_public = true
    and p.handle is not null
) b;

comment on view public.public_profiles is
  'Public projection of published profiles. Eighteen allowlisted columns; never add private fields. evidence_score is the sum of public projects, skills and tasks.';

-- ---------------------------------------------------------------------------
-- 6. Client ACLs
-- ---------------------------------------------------------------------------
-- 6a. New profile columns join the M2 allowlist.
revoke insert (experience_level, work_modes) on table public.profiles
  from public, anon, authenticated;
revoke update (experience_level, work_modes) on table public.profiles
  from public, anon, authenticated;

grant insert (experience_level, work_modes) on table public.profiles to authenticated;
grant update (experience_level, work_modes) on table public.profiles to authenticated;

-- 6b. The shortlist is a private, authenticated-only surface.
revoke all on table public.recruiter_shortlist from anon;
revoke all on table public.recruiter_shortlist from authenticated;
revoke all on table public.recruiter_shortlist from public;

-- A table-level REVOKE does not remove column-level grants. Remove the full
-- column surface first so a re-run cannot preserve an older allowlist.
revoke insert (
  id,
  recruiter_id,
  candidate_handle,
  note,
  created_at,
  updated_at
) on table public.recruiter_shortlist from public, anon, authenticated;
revoke update (
  id,
  recruiter_id,
  candidate_handle,
  note,
  created_at,
  updated_at
) on table public.recruiter_shortlist from public, anon, authenticated;

grant select on table public.recruiter_shortlist to authenticated;
grant insert (recruiter_id, candidate_handle, note)
  on table public.recruiter_shortlist to authenticated;
grant update (note) on table public.recruiter_shortlist to authenticated;
grant delete on table public.recruiter_shortlist to authenticated;

revoke all on public.public_profiles from public, anon, authenticated;
grant select on public.public_profiles to anon, authenticated;

grant usage on type public.experience_level to anon, authenticated;

revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Fail-closed post-migration assertions
-- ---------------------------------------------------------------------------
do $$
declare
  v_owner oid;
  v_owner_name name;
  v_super boolean;
  v_bypass boolean;
  t_owner oid;
  t_force boolean;
  v_cols text[];
  c text;
  expected_cols text[] := array[
    'handle',
    'display_name',
    'headline',
    'bio',
    'location',
    'website_url',
    'primary_track',
    'availability',
    'published_at',
    'avatar_url',
    'target_roles',
    'interests',
    'experience_level',
    'work_modes',
    'project_count',
    'skill_count',
    'task_count',
    'evidence_score'
  ];
  shortlist_cols text[] := array[
    'id',
    'recruiter_id',
    'candidate_handle',
    'note',
    'created_at',
    'updated_at'
  ];
  restricted text[] := array[
    'id',
    'is_public',
    'github_username',
    'role',
    'onboarding_completed_at',
    'created_at',
    'updated_at'
  ];
begin
  -- 7a. New profile columns exist and are constrained.
  foreach c in array array['experience_level', 'work_modes'] loop
    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'profiles'
        and column_name = c
    ) then
      raise exception 'Missing profile column %', c;
    end if;
  end loop;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_work_modes_valid'
  ) then
    raise exception 'Missing constraint profiles_work_modes_valid';
  end if;

  -- 7b. Shortlist structure.
  select relowner, relforcerowsecurity into t_owner, t_force
  from pg_class
  where oid = 'public.recruiter_shortlist'::regclass;

  if t_force then
    raise exception 'public.recruiter_shortlist has FORCE ROW LEVEL SECURITY enabled';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.recruiter_shortlist'::regclass) then
    raise exception 'RLS is disabled on public.recruiter_shortlist';
  end if;

  select array_agg(column_name::text order by ordinal_position)
  into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'recruiter_shortlist';

  if v_cols is distinct from shortlist_cols then
    raise exception 'recruiter_shortlist columns are %, expected %', v_cols, shortlist_cols;
  end if;

  foreach c in array array[
    'recruiter_shortlist_select_own',
    'recruiter_shortlist_insert_own',
    'recruiter_shortlist_update_own',
    'recruiter_shortlist_delete_own'
  ] loop
    if not exists (
      select 1
      from pg_policies
      where schemaname = 'public'
        and tablename = 'recruiter_shortlist'
        and policyname = c
    ) then
      raise exception 'Missing shortlist policy %', c;
    end if;
  end loop;

  foreach c in array array['recruiter_shortlist_note_limits', 'recruiter_shortlist_note_format'] loop
    if not exists (
      select 1
      from pg_constraint
      where conrelid = 'public.recruiter_shortlist'::regclass
        and conname = c
    ) then
      raise exception 'Missing shortlist constraint %', c;
    end if;
  end loop;

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.recruiter_shortlist'::regclass
      and tgname = 'recruiter_shortlist_set_updated_at'
      and not tgisinternal
  ) then
    raise exception 'Missing shortlist updated_at trigger';
  end if;

  -- 7c. Shortlist is invisible to anon and closed to public.
  foreach c in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] loop
    if has_table_privilege('anon', 'public.recruiter_shortlist', c) then
      raise exception 'anon has % on public.recruiter_shortlist', c;
    end if;
  end loop;

  foreach c in array shortlist_cols loop
    if has_column_privilege('anon', 'public.recruiter_shortlist', c, 'SELECT')
       or has_column_privilege('anon', 'public.recruiter_shortlist', c, 'INSERT')
       or has_column_privilege('anon', 'public.recruiter_shortlist', c, 'UPDATE') then
      raise exception 'anon has column privileges on public.recruiter_shortlist.%', c;
    end if;
  end loop;

  if not has_table_privilege('authenticated', 'public.recruiter_shortlist', 'SELECT')
     or not has_table_privilege('authenticated', 'public.recruiter_shortlist', 'DELETE') then
    raise exception 'authenticated lost shortlist SELECT or DELETE';
  end if;

  if has_table_privilege('authenticated', 'public.recruiter_shortlist', 'INSERT')
     or has_table_privilege('authenticated', 'public.recruiter_shortlist', 'UPDATE') then
    raise exception 'authenticated has table-level write privileges on public.recruiter_shortlist';
  end if;

  foreach c in array array['recruiter_id', 'candidate_handle', 'note'] loop
    if not has_column_privilege('authenticated', 'public.recruiter_shortlist', c, 'INSERT') then
      raise exception 'authenticated cannot INSERT public.recruiter_shortlist.%', c;
    end if;
  end loop;

  foreach c in array array['id', 'created_at', 'updated_at'] loop
    if has_column_privilege('authenticated', 'public.recruiter_shortlist', c, 'INSERT') then
      raise exception 'authenticated can INSERT forbidden column public.recruiter_shortlist.%', c;
    end if;
  end loop;

  if not has_column_privilege('authenticated', 'public.recruiter_shortlist', 'note', 'UPDATE') then
    raise exception 'authenticated cannot UPDATE public.recruiter_shortlist.note';
  end if;

  foreach c in array array['id', 'recruiter_id', 'candidate_handle', 'created_at', 'updated_at'] loop
    if has_column_privilege('authenticated', 'public.recruiter_shortlist', c, 'UPDATE') then
      raise exception 'authenticated can UPDATE forbidden column public.recruiter_shortlist.%', c;
    end if;
  end loop;

  -- 7d. New profile columns are writable by authenticated only.
  foreach c in array array['experience_level', 'work_modes'] loop
    if not has_column_privilege('authenticated', 'public.profiles', c, 'UPDATE') then
      raise exception 'authenticated cannot UPDATE public.profiles.%', c;
    end if;

    if has_column_privilege('anon', 'public.profiles', c, 'UPDATE') then
      raise exception 'anon can UPDATE public.profiles.%', c;
    end if;
  end loop;

  -- 7e. public_profiles exposes the allowlist and nothing private.
  select relowner into v_owner
  from pg_class
  where oid = 'public.public_profiles'::regclass;

  v_owner_name := pg_get_userbyid(v_owner);

  select rolsuper, rolbypassrls into v_super, v_bypass
  from pg_roles
  where oid = v_owner;

  select relowner into t_owner
  from pg_class
  where oid = 'public.profiles'::regclass;

  if not (v_super or v_bypass or (v_owner = t_owner)) then
    raise exception 'public_profiles owner cannot bypass RLS on public.profiles';
  end if;

  if coalesce(
    (select 'security_invoker=true' = any(reloptions)
     from pg_class
     where oid = 'public.public_profiles'::regclass),
    false
  ) then
    raise exception 'public_profiles must not use security_invoker=true';
  end if;

  select array_agg(column_name::text order by ordinal_position)
  into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'public_profiles';

  if v_cols is distinct from expected_cols then
    raise exception 'public_profiles columns are %, expected %', v_cols, expected_cols;
  end if;

  foreach c in array restricted loop
    if c = any(v_cols) then
      raise exception 'public_profiles leaks private column %', c;
    end if;
  end loop;

  if position('is_public' in pg_get_viewdef('public.public_profiles'::regclass, true)) = 0 then
    raise exception 'public_profiles does not filter on is_public';
  end if;

  if not has_table_privilege('anon', 'public.public_profiles', 'SELECT')
     or not has_table_privilege('authenticated', 'public.public_profiles', 'SELECT') then
    raise exception 'public_profiles is not readable by client roles';
  end if;

  if has_table_privilege('anon', 'public.public_profiles', 'INSERT')
     or has_table_privilege('anon', 'public.public_profiles', 'UPDATE')
     or has_table_privilege('anon', 'public.public_profiles', 'DELETE')
     or has_table_privilege('authenticated', 'public.public_profiles', 'INSERT')
     or has_table_privilege('authenticated', 'public.public_profiles', 'UPDATE')
     or has_table_privilege('authenticated', 'public.public_profiles', 'DELETE') then
    raise exception 'public_profiles has write privileges';
  end if;

  if not has_type_privilege('anon', 'public.experience_level', 'USAGE')
     or not has_type_privilege('authenticated', 'public.experience_level', 'USAGE') then
    raise exception 'Client roles lack USAGE on public.experience_level';
  end if;
end
$$;

notify pgrst, 'reload schema';

commit;

-- ---------------------------------------------------------------------------
-- Rollback (manual): see the header. Also restore the M4 twelve-column
-- public_profiles definition if you only want to undo the projection change.
-- ---------------------------------------------------------------------------
