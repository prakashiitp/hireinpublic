-- M3: Candidate project records
--
-- Adds the first work-record table: public projects owned by a candidate.
-- Public projects are exposed only through a view, and only when both the
-- project and its parent profile are public.
--
-- This migration is written to be safely re-runnable. It is intended to be
-- reviewed and applied manually after the M1 and M2 migrations.
--
-- Pre-flight:
--   1. M1 and M2 migrations are applied.
--   2. No existing project row violates the M3 text or URL contracts.
--   3. Export public.projects to CSV before applying if it already exists.

begin;

-- ---------------------------------------------------------------------------
-- 1. Project status enum
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_type
    where typname = 'project_status'
      and typnamespace = 'public'::regnamespace
  ) then
    create type public.project_status as enum ('planned', 'in_progress', 'done');
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Projects table
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  summary text not null,
  repository_url text,
  demo_url text,
  status public.project_status not null default 'in_progress',
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.projects is
  'Candidate work records. Private by default; public rows are exposed only through public_projects.';

create index if not exists projects_profile_id_idx
  on public.projects (profile_id);

create index if not exists projects_public_profile_idx
  on public.projects (profile_id, created_at desc)
  where is_public = true;

alter table public.projects drop constraint if exists projects_text_limits;
alter table public.projects add constraint projects_text_limits check (
  char_length(title) between 3 and 120
  and char_length(summary) between 1 and 600
  and char_length(summary) - char_length(replace(summary, E'\n', '')) <= 12
);

alter table public.projects drop constraint if exists projects_text_format;
alter table public.projects add constraint projects_text_format check (
  public.profile_text_is_valid(title, false)
  and public.profile_text_is_valid(summary, true)
);

alter table public.projects drop constraint if exists projects_urls;
alter table public.projects add constraint projects_urls check (
  public.is_valid_profile_website_url(repository_url)
  and public.is_valid_profile_website_url(demo_url)
);

-- ---------------------------------------------------------------------------
-- 3. updated_at maintenance
-- ---------------------------------------------------------------------------
drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.projects enable row level security;

drop policy if exists projects_select_own on public.projects;
create policy projects_select_own
  on public.projects
  for select
  to authenticated
  using (profile_id = (select auth.uid()));

drop policy if exists projects_insert_own on public.projects;
create policy projects_insert_own
  on public.projects
  for insert
  to authenticated
  with check (profile_id = (select auth.uid()));

drop policy if exists projects_update_own on public.projects;
create policy projects_update_own
  on public.projects
  for update
  to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

drop policy if exists projects_delete_own on public.projects;
create policy projects_delete_own
  on public.projects
  for delete
  to authenticated
  using (profile_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 5. Public projection view
-- ---------------------------------------------------------------------------
-- security_invoker = false is required: the view owner reads the base tables
-- without RLS and applies the public filters. Clients only receive SELECT on
-- the view, never on public.projects.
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
  p.updated_at
from public.projects p
join public.profiles pr on pr.id = p.profile_id
where p.is_public = true
  and pr.is_public = true
  and pr.handle is not null;

comment on view public.public_projects is
  'Public projection of published projects on published profiles. Nine allowlisted columns.';

-- ---------------------------------------------------------------------------
-- 6. Client ACLs
-- ---------------------------------------------------------------------------
revoke all on table public.projects from anon;
revoke all on table public.projects from authenticated;
revoke all on table public.projects from public;

-- A table-level REVOKE does not remove column-level grants. Remove the full
-- column surface first so a re-run cannot preserve an older allowlist.
revoke insert (
  id,
  profile_id,
  title,
  summary,
  repository_url,
  demo_url,
  status,
  is_public,
  created_at,
  updated_at
) on table public.projects from public, anon, authenticated;
revoke update (
  id,
  profile_id,
  title,
  summary,
  repository_url,
  demo_url,
  status,
  is_public,
  created_at,
  updated_at
) on table public.projects from public, anon, authenticated;

grant select on table public.projects to authenticated;

grant insert (
  profile_id,
  title,
  summary,
  repository_url,
  demo_url,
  status,
  is_public
) on table public.projects to authenticated;

grant update (
  title,
  summary,
  repository_url,
  demo_url,
  status,
  is_public
) on table public.projects to authenticated;

grant delete on table public.projects to authenticated;

revoke all on public.public_projects from anon;
revoke all on public.public_projects from authenticated;
revoke all on public.public_projects from public;
grant select on public.public_projects to anon;
grant select on public.public_projects to authenticated;

grant usage on type public.project_status to anon, authenticated;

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
  expected_cols text[] := array[
    'id',
    'handle',
    'title',
    'summary',
    'repository_url',
    'demo_url',
    'status',
    'created_at',
    'updated_at'
  ];
  c text;
begin
  select relowner into v_owner
  from pg_class
  where oid = 'public.public_projects'::regclass;

  v_owner_name := pg_get_userbyid(v_owner);

  select relowner, relforcerowsecurity into t_owner, t_force
  from pg_class
  where oid = 'public.projects'::regclass;

  select rolsuper, rolbypassrls into v_super, v_bypass
  from pg_roles
  where oid = v_owner;

  if not (v_super or v_bypass or (v_owner = t_owner and not t_force)) then
    raise exception 'public_projects owner cannot bypass RLS on public.projects';
  end if;

  if t_force then
    raise exception 'public.projects has FORCE ROW LEVEL SECURITY enabled';
  end if;

  if not has_schema_privilege(v_owner_name, 'public', 'USAGE') then
    raise exception 'public_projects owner lacks USAGE on schema public';
  end if;

  if not has_table_privilege(v_owner_name, 'public.projects', 'SELECT')
     or not has_table_privilege(v_owner_name, 'public.profiles', 'SELECT') then
    raise exception 'public_projects owner cannot read its base tables';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.projects'::regclass) then
    raise exception 'RLS is disabled on public.projects';
  end if;

  foreach c in array array[
    'projects_select_own',
    'projects_insert_own',
    'projects_update_own',
    'projects_delete_own'
  ] loop
    if not exists (
      select 1
      from pg_policies
      where schemaname = 'public'
        and tablename = 'projects'
        and policyname = c
    ) then
      raise exception 'Missing project policy %', c;
    end if;
  end loop;

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.projects'::regclass
      and tgname = 'projects_set_updated_at'
      and not tgisinternal
  ) then
    raise exception 'projects_set_updated_at trigger is missing';
  end if;

  foreach c in array array[
    'projects_text_limits',
    'projects_text_format',
    'projects_urls'
  ] loop
    if not exists (
      select 1
      from pg_constraint
      where conrelid = 'public.projects'::regclass
        and conname = c
    ) then
      raise exception 'Missing project constraint %', c;
    end if;
  end loop;

  if coalesce(
    (select 'security_invoker=true' = any(reloptions)
     from pg_class
     where oid = 'public.public_projects'::regclass),
    false
  ) then
    raise exception 'public_projects must not use security_invoker=true';
  end if;

  select array_agg(column_name::text order by ordinal_position)
  into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'public_projects';

  if v_cols is distinct from expected_cols then
    raise exception 'public_projects columns are %, expected %', v_cols, expected_cols;
  end if;

  if position('is_public' in pg_get_viewdef('public.public_projects'::regclass, true)) = 0 then
    raise exception 'public_projects does not filter on is_public';
  end if;

  if has_table_privilege('anon', 'public.projects', 'SELECT')
     or has_table_privilege('anon', 'public.projects', 'INSERT')
     or has_table_privilege('anon', 'public.projects', 'UPDATE')
     or has_table_privilege('anon', 'public.projects', 'DELETE') then
    raise exception 'anon has privileges on public.projects';
  end if;

  foreach c in array array[
    'id',
    'profile_id',
    'title',
    'summary',
    'repository_url',
    'demo_url',
    'status',
    'is_public',
    'created_at',
    'updated_at'
  ] loop
    if has_column_privilege('anon', 'public.projects', c, 'SELECT')
       or has_column_privilege('anon', 'public.projects', c, 'INSERT')
       or has_column_privilege('anon', 'public.projects', c, 'UPDATE') then
      raise exception 'anon has column privileges on public.projects.%', c;
    end if;
  end loop;

  if not has_table_privilege('authenticated', 'public.projects', 'SELECT') then
    raise exception 'authenticated lost SELECT on public.projects';
  end if;

  if has_table_privilege('authenticated', 'public.projects', 'INSERT')
     or has_table_privilege('authenticated', 'public.projects', 'UPDATE') then
    raise exception 'authenticated has table-level write privileges on public.projects';
  end if;

  if not has_table_privilege('authenticated', 'public.projects', 'DELETE') then
    raise exception 'authenticated cannot DELETE public.projects';
  end if;

  foreach c in array array[
    'profile_id',
    'title',
    'summary',
    'repository_url',
    'demo_url',
    'status',
    'is_public'
  ] loop
    if not has_column_privilege('authenticated', 'public.projects', c, 'INSERT') then
      raise exception 'authenticated cannot INSERT public.projects.%', c;
    end if;
  end loop;

  foreach c in array array['id', 'created_at', 'updated_at'] loop
    if has_column_privilege('authenticated', 'public.projects', c, 'INSERT') then
      raise exception 'authenticated can INSERT forbidden column public.projects.%', c;
    end if;
  end loop;

  foreach c in array array[
    'title',
    'summary',
    'repository_url',
    'demo_url',
    'status',
    'is_public'
  ] loop
    if not has_column_privilege('authenticated', 'public.projects', c, 'UPDATE') then
      raise exception 'authenticated cannot UPDATE public.projects.%', c;
    end if;
  end loop;

  foreach c in array array['id', 'profile_id', 'created_at', 'updated_at'] loop
    if has_column_privilege('authenticated', 'public.projects', c, 'UPDATE') then
      raise exception 'authenticated can UPDATE forbidden column public.projects.%', c;
    end if;
  end loop;

  if not has_table_privilege('anon', 'public.public_projects', 'SELECT')
     or not has_table_privilege('authenticated', 'public.public_projects', 'SELECT') then
    raise exception 'public_projects is not readable by client roles';
  end if;

  if has_table_privilege('anon', 'public.public_projects', 'INSERT')
     or has_table_privilege('anon', 'public.public_projects', 'UPDATE')
     or has_table_privilege('anon', 'public.public_projects', 'DELETE')
     or has_table_privilege('authenticated', 'public.public_projects', 'INSERT')
     or has_table_privilege('authenticated', 'public.public_projects', 'UPDATE')
     or has_table_privilege('authenticated', 'public.public_projects', 'DELETE') then
    raise exception 'public_projects has write privileges';
  end if;

  if not has_type_privilege('anon', 'public.project_status', 'USAGE')
     or not has_type_privilege('authenticated', 'public.project_status', 'USAGE') then
    raise exception 'Client roles lack USAGE on public.project_status';
  end if;
end
$$;

notify pgrst, 'reload schema';

commit;
