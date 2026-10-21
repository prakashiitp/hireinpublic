-- M4: Phase 2 candidate evidence profile
--
-- Adds onboarding fields, target roles/interests, skills, achievements,
-- skill-to-evidence links, project video URLs and the public projections used
-- by the Phase 2 profile page.
--
-- This migration is written to be re-runnable and is intended to be reviewed
-- and applied manually after M1, M2 and M3. It does not run automatically from
-- the application.
--
-- Pre-flight:
--   1. M1, M2 and M3 are applied.
--   2. No profile uses the reserved handle "onboarding".
--   3. Existing avatar_url values are valid https URLs (or null).
--   4. Export public.profiles, public.projects and public.reserved_handles
--      before applying if the project is already hosted.
--
-- Rollback (manual):
--   See the commented recovery block at the end of this file. Back up first;
--   the recovery block removes the Phase 2 views, evidence tables and
--   constraints, and recreates the previous public view shapes.

begin;

-- ---------------------------------------------------------------------------
-- 1. Evidence source enum
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_type
    where typname = 'evidence_source'
      and typnamespace = 'public'::regnamespace
  ) then
    create type public.evidence_source as enum (
      'self_reported',
      'imported',
      'verified'
    );
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Array validation helper
-- ---------------------------------------------------------------------------
-- Keeps direct PostgREST writes subject to the same format and size limits as
-- the application validators. Empty arrays are valid.
create or replace function public.profile_text_array_is_valid(
  items text[],
  max_items integer,
  max_item_length integer
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    cardinality(coalesce(items, '{}'::text[]))
      <= greatest(coalesce(max_items, 0), 0)
    and coalesce(
      (
        select bool_and(
          item is not null
          and char_length(item) between 1 and greatest(coalesce(max_item_length, 0), 0)
          and public.profile_text_is_valid(item, false)
        )
        from unnest(coalesce(items, '{}'::text[])) as item
      ),
      true
    );
$$;

comment on function public.profile_text_array_is_valid(text[], integer, integer) is
  'True when a text array is within the item limit and every item is bounded, non-empty and safe single-line text.';

-- ---------------------------------------------------------------------------
-- 3. Profile and project additions
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists target_roles text[] not null default '{}',
  add column if not exists interests text[] not null default '{}',
  add column if not exists onboarding_completed_at timestamptz;

alter table public.projects
  add column if not exists video_url text;

-- ---------------------------------------------------------------------------
-- 4. Preflight
-- ---------------------------------------------------------------------------
do $$
declare
  v_detail text;
begin
  select string_agg(id::text, ', ' order by id)
  into v_detail
  from (
    select id
    from public.profiles
    where avatar_url is not null
      and not public.is_valid_profile_website_url(avatar_url)
    order by id
    limit 20
  ) invalid;

  if v_detail is not null then
    raise exception 'Existing profiles have invalid avatar URLs (ids: %); fix them before applying M4',
      v_detail;
  end if;

  select string_agg(id::text, ', ' order by id)
  into v_detail
  from (
    select id
    from public.profiles
    where handle = 'onboarding'
    order by id
    limit 20
  ) conflicts;

  if v_detail is not null then
    raise exception 'Existing profiles use the reserved handle "onboarding" (ids: %); rename them before applying M4',
      v_detail;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. Profile constraints
-- ---------------------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_avatar_url_format;
alter table public.profiles add constraint profiles_avatar_url_format check (
  public.is_valid_profile_website_url(avatar_url)
);

alter table public.profiles drop constraint if exists profiles_target_roles;
alter table public.profiles add constraint profiles_target_roles check (
  public.profile_text_array_is_valid(target_roles, 5, 60)
  and target_roles <@ array[
    'frontend_engineering',
    'backend_engineering',
    'full_stack_engineering',
    'mobile_engineering',
    'ai_ml_engineering',
    'data_science',
    'data_engineering',
    'cloud_devops',
    'security_engineering',
    'product_management',
    'product_design',
    'research',
    'other'
  ]::text[]
);

alter table public.profiles drop constraint if exists profiles_interests;
alter table public.profiles add constraint profiles_interests check (
  public.profile_text_array_is_valid(interests, 6, 40)
);

-- ---------------------------------------------------------------------------
-- 6. Project URL constraint
-- ---------------------------------------------------------------------------
alter table public.projects drop constraint if exists projects_urls;
alter table public.projects add constraint projects_urls check (
  public.is_valid_profile_website_url(repository_url)
  and public.is_valid_profile_website_url(demo_url)
  and public.is_valid_profile_website_url(video_url)
);

-- ---------------------------------------------------------------------------
-- 7. Skills and achievements
-- ---------------------------------------------------------------------------
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  source public.evidence_source not null default 'self_reported',
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.skills is
  'Candidate skills. Private by default; public rows are exposed only through public_skills.';

create index if not exists skills_profile_id_idx
  on public.skills (profile_id);

create unique index if not exists skills_profile_name_unique
  on public.skills (profile_id, lower(name));

create index if not exists skills_public_profile_idx
  on public.skills (profile_id, name)
  where is_public = true;

alter table public.skills drop constraint if exists skills_text_limits;
alter table public.skills add constraint skills_text_limits check (
  char_length(name) between 1 and 60
);

alter table public.skills drop constraint if exists skills_text_format;
alter table public.skills add constraint skills_text_format check (
  public.profile_text_is_valid(name, false)
);

drop trigger if exists skills_set_updated_at on public.skills;
create trigger skills_set_updated_at
  before update on public.skills
  for each row
  execute function public.set_updated_at();

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  issuer text,
  issued_on date,
  description text,
  url text,
  source public.evidence_source not null default 'self_reported',
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.achievements is
  'Candidate achievements. Private by default; public rows are exposed only through public_achievements.';

create index if not exists achievements_profile_id_idx
  on public.achievements (profile_id);

create index if not exists achievements_public_profile_idx
  on public.achievements (profile_id, created_at desc)
  where is_public = true;

alter table public.achievements drop constraint if exists achievements_text_limits;
alter table public.achievements add constraint achievements_text_limits check (
  char_length(title) between 3 and 120
  and (issuer is null or char_length(issuer) <= 120)
  and (
    description is null or (
      char_length(description) <= 600
      and char_length(description) - char_length(replace(description, E'\n', '')) <= 8
    )
  )
);

alter table public.achievements drop constraint if exists achievements_text_format;
alter table public.achievements add constraint achievements_text_format check (
  public.profile_text_is_valid(title, false)
  and public.profile_text_is_valid(issuer, false)
  and public.profile_text_is_valid(description, true)
);

alter table public.achievements drop constraint if exists achievements_url_format;
alter table public.achievements add constraint achievements_url_format check (
  public.is_valid_profile_website_url(url)
);

alter table public.achievements drop constraint if exists achievements_issued_on_range;
alter table public.achievements add constraint achievements_issued_on_range check (
  issued_on is null
  or (issued_on >= date '1900-01-01' and issued_on <= date '2100-12-31')
);

drop trigger if exists achievements_set_updated_at on public.achievements;
create trigger achievements_set_updated_at
  before update on public.achievements
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 8. Skill evidence links
-- ---------------------------------------------------------------------------
create table if not exists public.skill_evidence (
  id uuid primary key default gen_random_uuid(),
  skill_id uuid not null references public.skills (id) on delete cascade,
  project_id uuid references public.projects (id) on delete cascade,
  achievement_id uuid references public.achievements (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint skill_evidence_one_target check (
    num_nonnulls(project_id, achievement_id) = 1
  )
);

comment on table public.skill_evidence is
  'Links a skill to exactly one public or private project/achievement owned by the same candidate.';

create index if not exists skill_evidence_skill_id_idx
  on public.skill_evidence (skill_id);

create unique index if not exists skill_evidence_project_unique
  on public.skill_evidence (skill_id, project_id)
  where project_id is not null;

create unique index if not exists skill_evidence_achievement_unique
  on public.skill_evidence (skill_id, achievement_id)
  where achievement_id is not null;

-- RLS verifies that the skill belongs to the caller. This trigger additionally
-- verifies that the linked project/achievement belongs to the same profile, so
-- a forged id cannot cross profile boundaries even if a policy is changed.
create or replace function public.enforce_skill_evidence_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid;
begin
  select s.profile_id
  into v_profile_id
  from public.skills s
  where s.id = new.skill_id;

  if v_profile_id is null then
    raise exception 'Skill not found.' using errcode = '23503';
  end if;

  if new.project_id is not null and not exists (
    select 1
    from public.projects p
    where p.id = new.project_id
      and p.profile_id = v_profile_id
  ) then
    raise exception 'Evidence must belong to the same profile.' using errcode = '23514';
  end if;

  if new.achievement_id is not null and not exists (
    select 1
    from public.achievements a
    where a.id = new.achievement_id
      and a.profile_id = v_profile_id
  ) then
    raise exception 'Evidence must belong to the same profile.' using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists skill_evidence_enforce_owner on public.skill_evidence;
create trigger skill_evidence_enforce_owner
  before insert or update on public.skill_evidence
  for each row
  execute function public.enforce_skill_evidence_owner();

-- ---------------------------------------------------------------------------
-- 9. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.skills enable row level security;

drop policy if exists skills_select_own on public.skills;
create policy skills_select_own
  on public.skills
  for select
  to authenticated
  using (profile_id = (select auth.uid()));

drop policy if exists skills_insert_own on public.skills;
create policy skills_insert_own
  on public.skills
  for insert
  to authenticated
  with check (profile_id = (select auth.uid()));

drop policy if exists skills_update_own on public.skills;
create policy skills_update_own
  on public.skills
  for update
  to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

drop policy if exists skills_delete_own on public.skills;
create policy skills_delete_own
  on public.skills
  for delete
  to authenticated
  using (profile_id = (select auth.uid()));

alter table public.achievements enable row level security;

drop policy if exists achievements_select_own on public.achievements;
create policy achievements_select_own
  on public.achievements
  for select
  to authenticated
  using (profile_id = (select auth.uid()));

drop policy if exists achievements_insert_own on public.achievements;
create policy achievements_insert_own
  on public.achievements
  for insert
  to authenticated
  with check (profile_id = (select auth.uid()));

drop policy if exists achievements_update_own on public.achievements;
create policy achievements_update_own
  on public.achievements
  for update
  to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

drop policy if exists achievements_delete_own on public.achievements;
create policy achievements_delete_own
  on public.achievements
  for delete
  to authenticated
  using (profile_id = (select auth.uid()));

alter table public.skill_evidence enable row level security;

drop policy if exists skill_evidence_select_own on public.skill_evidence;
create policy skill_evidence_select_own
  on public.skill_evidence
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.skills s
      where s.id = skill_evidence.skill_id
        and s.profile_id = (select auth.uid())
    )
  );

drop policy if exists skill_evidence_insert_own on public.skill_evidence;
create policy skill_evidence_insert_own
  on public.skill_evidence
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.skills s
      where s.id = skill_evidence.skill_id
        and s.profile_id = (select auth.uid())
    )
  );

drop policy if exists skill_evidence_update_own on public.skill_evidence;
create policy skill_evidence_update_own
  on public.skill_evidence
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.skills s
      where s.id = skill_evidence.skill_id
        and s.profile_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.skills s
      where s.id = skill_evidence.skill_id
        and s.profile_id = (select auth.uid())
    )
  );

drop policy if exists skill_evidence_delete_own on public.skill_evidence;
create policy skill_evidence_delete_own
  on public.skill_evidence
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.skills s
      where s.id = skill_evidence.skill_id
        and s.profile_id = (select auth.uid())
    )
  );

-- ---------------------------------------------------------------------------
-- 10. Public projections
-- ---------------------------------------------------------------------------
-- Append new public profile fields at the end so CREATE OR REPLACE VIEW stays
-- compatible with the M2 view while exposing the Phase 2 fields.
create or replace view public.public_profiles
with (security_invoker = false) as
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
  p.interests
from public.profiles p
where p.is_public = true
  and p.handle is not null;

comment on view public.public_profiles is
  'Public projection of published profiles. Exactly twelve allowlisted columns; never add private fields.';

create or replace view public.public_projects
with (security_invoker = false) as
select
  p.id,
  pr.handle,
  p.title,
  p.summary,
  p.repository_url,
  p.demo_url,
  p.status,
  p.created_at,
  p.updated_at,
  p.video_url
from public.projects p
join public.profiles pr on pr.id = p.profile_id
where p.is_public = true
  and pr.is_public = true
  and pr.handle is not null;

comment on view public.public_projects is
  'Public projection of published projects on published profiles. Ten allowlisted columns.';

create or replace view public.public_skills
with (security_invoker = false) as
select
  s.id,
  pr.handle,
  s.name,
  s.source,
  s.created_at,
  s.updated_at
from public.skills s
join public.profiles pr on pr.id = s.profile_id
where s.is_public = true
  and pr.is_public = true
  and pr.handle is not null;

comment on view public.public_skills is
  'Public projection of published skills on published profiles. Six allowlisted columns.';

create or replace view public.public_achievements
with (security_invoker = false) as
select
  a.id,
  pr.handle,
  a.title,
  a.issuer,
  a.issued_on,
  a.description,
  a.url,
  a.source,
  a.created_at,
  a.updated_at
from public.achievements a
join public.profiles pr on pr.id = a.profile_id
where a.is_public = true
  and pr.is_public = true
  and pr.handle is not null;

comment on view public.public_achievements is
  'Public projection of published achievements on published profiles. Ten allowlisted columns.';

create or replace view public.public_skill_evidence
with (security_invoker = false) as
select
  e.skill_id,
  s.name as skill_name,
  pr.handle,
  e.project_id,
  p.title as project_title,
  p.status as project_status,
  e.achievement_id,
  a.title as achievement_title
from public.skill_evidence e
join public.skills s on s.id = e.skill_id
join public.profiles pr on pr.id = s.profile_id
left join public.projects p on p.id = e.project_id
left join public.achievements a on a.id = e.achievement_id
where s.is_public = true
  and pr.is_public = true
  and pr.handle is not null
  and (
    e.project_id is null
    or (p.id is not null and p.is_public = true)
  )
  and (
    e.achievement_id is null
    or (a.id is not null and a.is_public = true)
  );

comment on view public.public_skill_evidence is
  'Public projection of skill evidence links. Private or unpublished evidence is excluded.';

-- ---------------------------------------------------------------------------
-- 11. Reserved route handle
-- ---------------------------------------------------------------------------
insert into public.reserved_handles (handle)
values ('onboarding')
on conflict (handle) do nothing;

-- ---------------------------------------------------------------------------
-- 12. Client ACLs
-- ---------------------------------------------------------------------------
-- Profiles: add the Phase 2 allowlist without reopening role, published_at or
-- other server-owned columns.
revoke insert (
  avatar_url,
  target_roles,
  interests,
  onboarding_completed_at
) on table public.profiles from public, anon, authenticated;
revoke update (
  avatar_url,
  target_roles,
  interests,
  onboarding_completed_at
) on table public.profiles from public, anon, authenticated;

grant insert (
  avatar_url,
  target_roles,
  interests,
  onboarding_completed_at
) on table public.profiles to authenticated;
grant update (
  avatar_url,
  target_roles,
  interests,
  onboarding_completed_at
) on table public.profiles to authenticated;

-- Projects: video_url is a new client-writable column.
revoke insert (video_url) on table public.projects from public, anon, authenticated;
revoke update (video_url) on table public.projects from public, anon, authenticated;
grant insert (video_url) on table public.projects to authenticated;
grant update (video_url) on table public.projects to authenticated;

-- Skills.
revoke all on table public.skills from public, anon, authenticated;
revoke insert (id, profile_id, name, source, is_public, created_at, updated_at)
  on table public.skills from public, anon, authenticated;
revoke update (id, profile_id, name, source, is_public, created_at, updated_at)
  on table public.skills from public, anon, authenticated;
grant select on table public.skills to authenticated;
grant insert (profile_id, name, is_public) on table public.skills to authenticated;
grant update (name, is_public) on table public.skills to authenticated;
grant delete on table public.skills to authenticated;

-- Achievements.
revoke all on table public.achievements from public, anon, authenticated;
revoke insert (
  id,
  profile_id,
  title,
  issuer,
  issued_on,
  description,
  url,
  source,
  is_public,
  created_at,
  updated_at
) on table public.achievements from public, anon, authenticated;
revoke update (
  id,
  profile_id,
  title,
  issuer,
  issued_on,
  description,
  url,
  source,
  is_public,
  created_at,
  updated_at
) on table public.achievements from public, anon, authenticated;
grant select on table public.achievements to authenticated;
grant insert (
  profile_id,
  title,
  issuer,
  issued_on,
  description,
  url,
  is_public
) on table public.achievements to authenticated;
grant update (
  title,
  issuer,
  issued_on,
  description,
  url,
  is_public
) on table public.achievements to authenticated;
grant delete on table public.achievements to authenticated;

-- Skill evidence links.
revoke all on table public.skill_evidence from public, anon, authenticated;
grant select on table public.skill_evidence to authenticated;
grant insert (skill_id, project_id, achievement_id)
  on table public.skill_evidence to authenticated;
grant delete on table public.skill_evidence to authenticated;

-- Public views are read-only for client roles.
revoke all on public.public_profiles from public, anon, authenticated;
revoke all on public.public_projects from public, anon, authenticated;
revoke all on public.public_skills from public, anon, authenticated;
revoke all on public.public_achievements from public, anon, authenticated;
revoke all on public.public_skill_evidence from public, anon, authenticated;

grant select on public.public_profiles to anon, authenticated;
grant select on public.public_projects to anon, authenticated;
grant select on public.public_skills to anon, authenticated;
grant select on public.public_achievements to anon, authenticated;
grant select on public.public_skill_evidence to anon, authenticated;

grant usage on type public.evidence_source to anon, authenticated;

-- Validation helper is executable only by roles whose writes it validates.
revoke execute on function public.profile_text_array_is_valid(text[], integer, integer)
  from public, anon;
grant execute on function public.profile_text_array_is_valid(text[], integer, integer)
  to authenticated;

-- Trigger functions are not client-callable RPCs.
revoke execute on function public.enforce_skill_evidence_owner()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 13. Fail-closed post-migration assertions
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
  expected_cols text[];
  c text;
begin
  -- View owner must be able to read the base tables without RLS filtering.
  select relowner into v_owner
  from pg_class
  where oid = 'public.public_profiles'::regclass;

  v_owner_name := pg_get_userbyid(v_owner);

  select relowner, relforcerowsecurity into t_owner, t_force
  from pg_class
  where oid = 'public.profiles'::regclass;

  select rolsuper, rolbypassrls into v_super, v_bypass
  from pg_roles
  where oid = v_owner;

  if not (v_super or v_bypass or (v_owner = t_owner and not t_force)) then
    raise exception 'public_profiles owner cannot bypass RLS on public.profiles';
  end if;

  if t_force then
    raise exception 'public.profiles has FORCE ROW LEVEL SECURITY enabled';
  end if;

  if not has_schema_privilege(v_owner_name, 'public', 'USAGE') then
    raise exception 'public_profiles owner lacks USAGE on schema public';
  end if;

  foreach c in array array[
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
    'is_public'
  ] loop
    if not has_column_privilege(v_owner_name, 'public.profiles', c, 'SELECT') then
      raise exception 'public_profiles owner cannot SELECT public.profiles.%', c;
    end if;
  end loop;

  if not (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass) then
    raise exception 'RLS is disabled on public.profiles';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.skills'::regclass) then
    raise exception 'RLS is disabled on public.skills';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.achievements'::regclass) then
    raise exception 'RLS is disabled on public.achievements';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.skill_evidence'::regclass) then
    raise exception 'RLS is disabled on public.skill_evidence';
  end if;

  foreach c in array array[
    'skills_select_own',
    'skills_insert_own',
    'skills_update_own',
    'skills_delete_own',
    'achievements_select_own',
    'achievements_insert_own',
    'achievements_update_own',
    'achievements_delete_own',
    'skill_evidence_select_own',
    'skill_evidence_insert_own',
    'skill_evidence_update_own',
    'skill_evidence_delete_own'
  ] loop
    if not exists (
      select 1
      from pg_policies
      where schemaname = 'public'
        and policyname = c
    ) then
      raise exception 'Missing Phase 2 policy %', c;
    end if;
  end loop;

  foreach c in array array[
    'profiles_avatar_url_format',
    'profiles_target_roles',
    'profiles_interests'
  ] loop
    if not exists (
      select 1
      from pg_constraint
      where conrelid = 'public.profiles'::regclass
        and conname = c
    ) then
      raise exception 'Missing profile constraint %', c;
    end if;
  end loop;

  foreach c in array array[
    'skills_text_limits',
    'skills_text_format'
  ] loop
    if not exists (
      select 1
      from pg_constraint
      where conrelid = 'public.skills'::regclass
        and conname = c
    ) then
      raise exception 'Missing skill constraint %', c;
    end if;
  end loop;

  foreach c in array array[
    'achievements_text_limits',
    'achievements_text_format',
    'achievements_url_format',
    'achievements_issued_on_range'
  ] loop
    if not exists (
      select 1
      from pg_constraint
      where conrelid = 'public.achievements'::regclass
        and conname = c
    ) then
      raise exception 'Missing achievement constraint %', c;
    end if;
  end loop;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.skill_evidence'::regclass
      and conname = 'skill_evidence_one_target'
  ) then
    raise exception 'Missing skill_evidence_one_target constraint';
  end if;

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.skill_evidence'::regclass
      and tgname = 'skill_evidence_enforce_owner'
      and not tgisinternal
  ) then
    raise exception 'skill_evidence ownership trigger is missing';
  end if;

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.skills'::regclass
      and tgname = 'skills_set_updated_at'
      and not tgisinternal
  ) then
    raise exception 'skills_set_updated_at trigger is missing';
  end if;

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.achievements'::regclass
      and tgname = 'achievements_set_updated_at'
      and not tgisinternal
  ) then
    raise exception 'achievements_set_updated_at trigger is missing';
  end if;

  if not exists (
    select 1
    from public.reserved_handles
    where handle = 'onboarding'
  ) then
    raise exception 'The onboarding handle is missing from public.reserved_handles';
  end if;

  -- No view may silently switch to invoker security and lose the public filter.
  foreach c in array array[
    'public.public_profiles',
    'public.public_projects',
    'public.public_skills',
    'public.public_achievements',
    'public.public_skill_evidence'
  ] loop
    if coalesce(
      (
        select 'security_invoker=true' = any(reloptions)
        from pg_class
        where oid = c::regclass
      ),
      false
    ) then
      raise exception '% must not use security_invoker=true', c;
    end if;
  end loop;

  expected_cols := array[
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
    'interests'
  ];

  select array_agg(column_name::text order by ordinal_position)
  into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'public_profiles';

  if v_cols is distinct from expected_cols then
    raise exception 'public_profiles columns are %, expected %', v_cols, expected_cols;
  end if;

  expected_cols := array[
    'id',
    'handle',
    'title',
    'summary',
    'repository_url',
    'demo_url',
    'status',
    'created_at',
    'updated_at',
    'video_url'
  ];

  select array_agg(column_name::text order by ordinal_position)
  into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'public_projects';

  if v_cols is distinct from expected_cols then
    raise exception 'public_projects columns are %, expected %', v_cols, expected_cols;
  end if;

  expected_cols := array['id', 'handle', 'name', 'source', 'created_at', 'updated_at'];

  select array_agg(column_name::text order by ordinal_position)
  into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'public_skills';

  if v_cols is distinct from expected_cols then
    raise exception 'public_skills columns are %, expected %', v_cols, expected_cols;
  end if;

  expected_cols := array[
    'id',
    'handle',
    'title',
    'issuer',
    'issued_on',
    'description',
    'url',
    'source',
    'created_at',
    'updated_at'
  ];

  select array_agg(column_name::text order by ordinal_position)
  into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'public_achievements';

  if v_cols is distinct from expected_cols then
    raise exception 'public_achievements columns are %, expected %', v_cols, expected_cols;
  end if;

  expected_cols := array[
    'skill_id',
    'skill_name',
    'handle',
    'project_id',
    'project_title',
    'project_status',
    'achievement_id',
    'achievement_title'
  ];

  select array_agg(column_name::text order by ordinal_position)
  into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'public_skill_evidence';

  if v_cols is distinct from expected_cols then
    raise exception 'public_skill_evidence columns are %, expected %', v_cols, expected_cols;
  end if;

  foreach c in array array[
    'public.public_profiles',
    'public.public_projects',
    'public.public_skills',
    'public.public_achievements',
    'public.public_skill_evidence'
  ] loop
    if position('is_public' in pg_get_viewdef(c::regclass, true)) = 0 then
      raise exception '% does not filter on is_public', c;
    end if;
  end loop;

  -- Public views: SELECT only for client roles.
  foreach c in array array[
    'public.public_profiles',
    'public.public_projects',
    'public.public_skills',
    'public.public_achievements',
    'public.public_skill_evidence'
  ] loop
    if not has_table_privilege('anon', c, 'SELECT')
       or not has_table_privilege('authenticated', c, 'SELECT') then
      raise exception '% is not readable by anon/authenticated', c;
    end if;

    if has_table_privilege('anon', c, 'INSERT')
       or has_table_privilege('anon', c, 'UPDATE')
       or has_table_privilege('anon', c, 'DELETE')
       or has_table_privilege('authenticated', c, 'INSERT')
       or has_table_privilege('authenticated', c, 'UPDATE')
       or has_table_privilege('authenticated', c, 'DELETE') then
      raise exception '% has write privileges', c;
    end if;
  end loop;

  -- Base tables: no anon access.
  foreach c in array array['public.skills', 'public.achievements', 'public.skill_evidence'] loop
    if has_table_privilege('anon', c, 'SELECT')
       or has_table_privilege('anon', c, 'INSERT')
       or has_table_privilege('anon', c, 'UPDATE')
       or has_table_privilege('anon', c, 'DELETE') then
      raise exception 'anon has privileges on %', c;
    end if;
  end loop;

  -- Base tables: authenticated can read, with column-scoped writes.
  if not has_table_privilege('authenticated', 'public.skills', 'SELECT')
     or not has_table_privilege('authenticated', 'public.achievements', 'SELECT')
     or not has_table_privilege('authenticated', 'public.skill_evidence', 'SELECT') then
    raise exception 'authenticated lost SELECT on a Phase 2 table';
  end if;

  if has_table_privilege('authenticated', 'public.skills', 'INSERT')
     or has_table_privilege('authenticated', 'public.skills', 'UPDATE')
     or has_table_privilege('authenticated', 'public.achievements', 'INSERT')
     or has_table_privilege('authenticated', 'public.achievements', 'UPDATE')
     or has_table_privilege('authenticated', 'public.skill_evidence', 'INSERT')
     or has_table_privilege('authenticated', 'public.skill_evidence', 'UPDATE') then
    raise exception 'authenticated has table-level write privileges on a Phase 2 table';
  end if;

  if not has_table_privilege('authenticated', 'public.skills', 'DELETE')
     or not has_table_privilege('authenticated', 'public.achievements', 'DELETE')
     or not has_table_privilege('authenticated', 'public.skill_evidence', 'DELETE') then
    raise exception 'authenticated cannot DELETE a Phase 2 table';
  end if;

  foreach c in array array['profile_id', 'name', 'is_public'] loop
    if not has_column_privilege('authenticated', 'public.skills', c, 'INSERT') then
      raise exception 'authenticated cannot INSERT public.skills.%', c;
    end if;
  end loop;

  foreach c in array array['name', 'is_public'] loop
    if not has_column_privilege('authenticated', 'public.skills', c, 'UPDATE') then
      raise exception 'authenticated cannot UPDATE public.skills.%', c;
    end if;
  end loop;

  foreach c in array array['id', 'source', 'created_at', 'updated_at'] loop
    if has_column_privilege('authenticated', 'public.skills', c, 'INSERT')
       or has_column_privilege('authenticated', 'public.skills', c, 'UPDATE') then
      raise exception 'authenticated can write forbidden column public.skills.%', c;
    end if;
  end loop;

  if has_column_privilege('authenticated', 'public.skills', 'profile_id', 'UPDATE') then
    raise exception 'authenticated can UPDATE forbidden column public.skills.profile_id';
  end if;

  foreach c in array array[
    'profile_id',
    'title',
    'issuer',
    'issued_on',
    'description',
    'url',
    'is_public'
  ] loop
    if not has_column_privilege('authenticated', 'public.achievements', c, 'INSERT') then
      raise exception 'authenticated cannot INSERT public.achievements.%', c;
    end if;
  end loop;

  foreach c in array array['title', 'issuer', 'issued_on', 'description', 'url', 'is_public'] loop
    if not has_column_privilege('authenticated', 'public.achievements', c, 'UPDATE') then
      raise exception 'authenticated cannot UPDATE public.achievements.%', c;
    end if;
  end loop;

  foreach c in array array['id', 'source', 'created_at', 'updated_at'] loop
    if has_column_privilege('authenticated', 'public.achievements', c, 'INSERT')
       or has_column_privilege('authenticated', 'public.achievements', c, 'UPDATE') then
      raise exception 'authenticated can write forbidden column public.achievements.%', c;
    end if;
  end loop;

  if has_column_privilege('authenticated', 'public.achievements', 'profile_id', 'UPDATE') then
    raise exception 'authenticated can UPDATE forbidden column public.achievements.profile_id';
  end if;

  foreach c in array array['skill_id', 'project_id', 'achievement_id'] loop
    if not has_column_privilege('authenticated', 'public.skill_evidence', c, 'INSERT') then
      raise exception 'authenticated cannot INSERT public.skill_evidence.%', c;
    end if;
  end loop;

  foreach c in array array['id', 'created_at'] loop
    if has_column_privilege('authenticated', 'public.skill_evidence', c, 'INSERT') then
      raise exception 'authenticated can INSERT forbidden column public.skill_evidence.%', c;
    end if;
  end loop;

  if not has_type_privilege('anon', 'public.evidence_source', 'USAGE')
     or not has_type_privilege('authenticated', 'public.evidence_source', 'USAGE') then
    raise exception 'Client roles lack USAGE on public.evidence_source';
  end if;

  if not has_function_privilege(
    'authenticated',
    'public.profile_text_array_is_valid(text[], integer, integer)',
    'EXECUTE'
  ) then
    raise exception 'authenticated cannot execute the array validation helper';
  end if;

  if has_function_privilege(
    'anon',
    'public.profile_text_array_is_valid(text[], integer, integer)',
    'EXECUTE'
  ) or has_function_privilege(
    'authenticated',
    'public.enforce_skill_evidence_owner()',
    'EXECUTE'
  ) then
    raise exception 'Client role can execute a Phase 2 owner-only function';
  end if;
end
$$;

notify pgrst, 'reload schema';

commit;

/*
-- ---------------------------------------------------------------------------
-- Manual recovery (do not run automatically)
-- ---------------------------------------------------------------------------
-- Destructive for Phase 2 data: drops the public views, evidence tables and M4
-- constraints. Back up first. The Phase 2 columns are retained but become
-- unused if the application falls back to M3.
--
-- begin;
--
-- drop view if exists public.public_skill_evidence;
-- drop view if exists public.public_achievements;
-- drop view if exists public.public_skills;
-- drop view if exists public.public_projects;
-- drop view if exists public.public_profiles;
--
-- drop table if exists public.skill_evidence;
-- drop table if exists public.achievements;
-- drop table if exists public.skills;
--
-- alter table public.profiles drop constraint if exists profiles_avatar_url_format;
-- alter table public.profiles drop constraint if exists profiles_target_roles;
-- alter table public.profiles drop constraint if exists profiles_interests;
-- alter table public.projects drop constraint if exists projects_urls;
-- alter table public.projects add constraint projects_urls check (
--   public.is_valid_profile_website_url(repository_url)
--   and public.is_valid_profile_website_url(demo_url)
-- );
--
-- -- Recreate the M2/M3 public views at their previous shapes.
-- create or replace view public.public_profiles
-- with (security_invoker = false) as
-- select
--   p.handle, p.display_name, p.headline, p.bio, p.location, p.website_url,
--   p.primary_track, p.availability, p.published_at
-- from public.profiles p
-- where p.is_public = true and p.handle is not null;
--
-- create or replace view public.public_projects
-- with (security_invoker = false) as
-- select
--   p.id, pr.handle, p.title, p.summary, p.repository_url, p.demo_url,
--   p.status, p.created_at, p.updated_at
-- from public.projects p
-- join public.profiles pr on pr.id = p.profile_id
-- where p.is_public = true and pr.is_public = true and pr.handle is not null;
--
-- revoke all on public.public_profiles from public, anon, authenticated;
-- revoke all on public.public_projects from public, anon, authenticated;
-- grant select on public.public_profiles to anon, authenticated;
-- grant select on public.public_projects to anon, authenticated;
--
-- notify pgrst, 'reload schema';
-- commit;
--
-- Retained after recovery: profiles.avatar_url, target_roles, interests,
-- onboarding_completed_at; projects.video_url; the evidence_source enum and
-- public.profile_text_array_is_valid(). Remove those manually only after
-- confirming no client writes depend on them.
-- ---------------------------------------------------------------------------
*/
