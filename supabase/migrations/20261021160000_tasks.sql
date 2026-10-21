-- M5: Candidate tasks and public work log
--
-- Adds the first task-tracking table: a To Do -> In Progress -> Completed
-- workflow owned by a candidate. Tasks are public by default (per the product
-- decision), with a per-task private switch as the emergency hide path. Public
-- tasks are exposed only through a view, and only when both the task and its
-- parent profile are public.
--
-- This migration is written to be safely re-runnable. It is intended to be
-- reviewed and applied manually after M1 through M4. It does not run
-- automatically from the application.
--
-- Pre-flight:
--   1. M1, M2, M3 and M4 are applied.
--   2. Export public.profiles and public.tasks to CSV before applying if the
--      project is already hosted.
--
-- Rollback (manual):
--   drop view if exists public.public_tasks;
--   drop table if exists public.tasks;
--   drop function if exists public.tasks_set_completed_at();
--   drop type if exists public.task_status;

begin;

-- ---------------------------------------------------------------------------
-- 1. Task status enum
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_type
    where typname = 'task_status'
      and typnamespace = 'public'::regnamespace
  ) then
    create type public.task_status as enum ('todo', 'in_progress', 'completed');
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Tasks table
-- ---------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text,
  status public.task_status not null default 'todo',
  career_track public.career_track,
  target_date date,
  evidence_url text,
  reflection text,
  is_public boolean not null default true,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.tasks is
  'Candidate tasks. Public by default per the product decision; private rows and rows on unpublished profiles are never exposed through public_tasks.';

create index if not exists tasks_profile_id_idx
  on public.tasks (profile_id);

create index if not exists tasks_profile_status_idx
  on public.tasks (profile_id, status);

create index if not exists tasks_public_profile_idx
  on public.tasks (profile_id, created_at desc)
  where is_public = true;

alter table public.tasks drop constraint if exists tasks_text_limits;
alter table public.tasks add constraint tasks_text_limits check (
  char_length(title) between 3 and 120
  and (description is null or char_length(description) <= 1000)
  and (description is null or char_length(description) - char_length(replace(description, E'\n', '')) <= 12)
  and (reflection is null or char_length(reflection) <= 1000)
  and (reflection is null or char_length(reflection) - char_length(replace(reflection, E'\n', '')) <= 8)
);

alter table public.tasks drop constraint if exists tasks_text_format;
alter table public.tasks add constraint tasks_text_format check (
  public.profile_text_is_valid(title, false)
  and (description is null or public.profile_text_is_valid(description, true))
  and (reflection is null or public.profile_text_is_valid(reflection, true))
);

alter table public.tasks drop constraint if exists tasks_evidence_url;
alter table public.tasks add constraint tasks_evidence_url check (
  public.is_valid_profile_website_url(evidence_url)
);

alter table public.tasks drop constraint if exists tasks_target_date;
alter table public.tasks add constraint tasks_target_date check (
  target_date is null
  or (target_date >= date '1900-01-01' and target_date <= date '2100-12-31')
);

-- ---------------------------------------------------------------------------
-- 3. updated_at and completed_at maintenance
-- ---------------------------------------------------------------------------
drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
  before update on public.tasks
  for each row
  execute function public.set_updated_at();

-- completed_at is server-owned: it is stamped when a task first reaches
-- 'completed' and cleared when it moves back out. Clients can change status but
-- never write completed_at directly.
create or replace function public.tasks_set_completed_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'completed' then
    if tg_op = 'INSERT' then
      new.completed_at := now();
    elsif old.status is distinct from 'completed' then
      new.completed_at := now();
    end if;
  else
    new.completed_at := null;
  end if;

  return new;
end;
$$;

comment on function public.tasks_set_completed_at() is
  'Stamps tasks.completed_at when a task becomes completed and clears it otherwise.';

drop trigger if exists tasks_set_completed_at on public.tasks;
create trigger tasks_set_completed_at
  before insert or update on public.tasks
  for each row
  execute function public.tasks_set_completed_at();

-- ---------------------------------------------------------------------------
-- 4. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.tasks enable row level security;

drop policy if exists tasks_select_own on public.tasks;
create policy tasks_select_own
  on public.tasks
  for select
  to authenticated
  using (profile_id = (select auth.uid()));

drop policy if exists tasks_insert_own on public.tasks;
create policy tasks_insert_own
  on public.tasks
  for insert
  to authenticated
  with check (profile_id = (select auth.uid()));

drop policy if exists tasks_update_own on public.tasks;
create policy tasks_update_own
  on public.tasks
  for update
  to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

drop policy if exists tasks_delete_own on public.tasks;
create policy tasks_delete_own
  on public.tasks
  for delete
  to authenticated
  using (profile_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 5. Public projection view
-- ---------------------------------------------------------------------------
-- security_invoker = false is required: the view owner reads the base tables
-- without RLS and applies the public filters. Clients only receive SELECT on
-- the view, never on public.tasks.
create or replace view public.public_tasks
with (security_invoker = false) as
select
  t.id,
  pr.handle,
  pr.display_name,
  t.title,
  t.description,
  t.status,
  t.career_track,
  t.target_date,
  t.evidence_url,
  t.reflection,
  t.completed_at,
  t.created_at,
  t.updated_at
from public.tasks t
join public.profiles pr on pr.id = t.profile_id
where t.is_public = true
  and pr.is_public = true
  and pr.handle is not null;

comment on view public.public_tasks is
  'Public projection of visible tasks on published profiles. Thirteen allowlisted columns.';

-- ---------------------------------------------------------------------------
-- 6. Client ACLs
-- ---------------------------------------------------------------------------
revoke all on table public.tasks from anon;
revoke all on table public.tasks from authenticated;
revoke all on table public.tasks from public;

-- A table-level REVOKE does not remove column-level grants. Remove the full
-- column surface first so a re-run cannot preserve an older allowlist.
revoke insert (
  id,
  profile_id,
  title,
  description,
  status,
  career_track,
  target_date,
  evidence_url,
  reflection,
  is_public,
  completed_at,
  created_at,
  updated_at
) on table public.tasks from public, anon, authenticated;
revoke update (
  id,
  profile_id,
  title,
  description,
  status,
  career_track,
  target_date,
  evidence_url,
  reflection,
  is_public,
  completed_at,
  created_at,
  updated_at
) on table public.tasks from public, anon, authenticated;

grant select on table public.tasks to authenticated;

grant insert (
  profile_id,
  title,
  description,
  status,
  career_track,
  target_date,
  evidence_url,
  reflection,
  is_public
) on table public.tasks to authenticated;

grant update (
  title,
  description,
  status,
  career_track,
  target_date,
  evidence_url,
  reflection,
  is_public
) on table public.tasks to authenticated;

grant delete on table public.tasks to authenticated;

revoke all on public.public_tasks from public, anon, authenticated;
grant select on public.public_tasks to anon;
grant select on public.public_tasks to authenticated;

grant usage on type public.task_status to anon, authenticated;

revoke execute on function public.tasks_set_completed_at()
  from public, anon, authenticated;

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
    'display_name',
    'title',
    'description',
    'status',
    'career_track',
    'target_date',
    'evidence_url',
    'reflection',
    'completed_at',
    'created_at',
    'updated_at'
  ];
  table_cols text[] := array[
    'id',
    'profile_id',
    'title',
    'description',
    'status',
    'career_track',
    'target_date',
    'evidence_url',
    'reflection',
    'is_public',
    'completed_at',
    'created_at',
    'updated_at'
  ];
  c text;
begin
  select relowner into v_owner
  from pg_class
  where oid = 'public.public_tasks'::regclass;

  v_owner_name := pg_get_userbyid(v_owner);

  select relowner, relforcerowsecurity into t_owner, t_force
  from pg_class
  where oid = 'public.tasks'::regclass;

  select rolsuper, rolbypassrls into v_super, v_bypass
  from pg_roles
  where oid = v_owner;

  if not (v_super or v_bypass or (v_owner = t_owner and not t_force)) then
    raise exception 'public_tasks owner cannot bypass RLS on public.tasks';
  end if;

  if t_force then
    raise exception 'public.tasks has FORCE ROW LEVEL SECURITY enabled';
  end if;

  if not has_schema_privilege(v_owner_name, 'public', 'USAGE') then
    raise exception 'public_tasks owner lacks USAGE on schema public';
  end if;

  if not has_table_privilege(v_owner_name, 'public.tasks', 'SELECT')
     or not has_table_privilege(v_owner_name, 'public.profiles', 'SELECT') then
    raise exception 'public_tasks owner cannot read its base tables';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.tasks'::regclass) then
    raise exception 'RLS is disabled on public.tasks';
  end if;

  foreach c in array array[
    'tasks_select_own',
    'tasks_insert_own',
    'tasks_update_own',
    'tasks_delete_own'
  ] loop
    if not exists (
      select 1
      from pg_policies
      where schemaname = 'public'
        and tablename = 'tasks'
        and policyname = c
    ) then
      raise exception 'Missing task policy %', c;
    end if;
  end loop;

  foreach c in array array['tasks_set_updated_at', 'tasks_set_completed_at'] loop
    if not exists (
      select 1
      from pg_trigger
      where tgrelid = 'public.tasks'::regclass
        and tgname = c
        and not tgisinternal
    ) then
      raise exception 'Missing task trigger %', c;
    end if;
  end loop;

  foreach c in array array[
    'tasks_text_limits',
    'tasks_text_format',
    'tasks_evidence_url',
    'tasks_target_date'
  ] loop
    if not exists (
      select 1
      from pg_constraint
      where conrelid = 'public.tasks'::regclass
        and conname = c
    ) then
      raise exception 'Missing task constraint %', c;
    end if;
  end loop;

  if coalesce(
    (select 'security_invoker=true' = any(reloptions)
     from pg_class
     where oid = 'public.public_tasks'::regclass),
    false
  ) then
    raise exception 'public_tasks must not use security_invoker=true';
  end if;

  select array_agg(column_name::text order by ordinal_position)
  into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'public_tasks';

  if v_cols is distinct from expected_cols then
    raise exception 'public_tasks columns are %, expected %', v_cols, expected_cols;
  end if;

  if position('is_public' in pg_get_viewdef('public.public_tasks'::regclass, true)) = 0 then
    raise exception 'public_tasks does not filter on is_public';
  end if;

  if has_table_privilege('anon', 'public.tasks', 'SELECT')
     or has_table_privilege('anon', 'public.tasks', 'INSERT')
     or has_table_privilege('anon', 'public.tasks', 'UPDATE')
     or has_table_privilege('anon', 'public.tasks', 'DELETE') then
    raise exception 'anon has privileges on public.tasks';
  end if;

  foreach c in array table_cols loop
    if has_column_privilege('anon', 'public.tasks', c, 'SELECT')
       or has_column_privilege('anon', 'public.tasks', c, 'INSERT')
       or has_column_privilege('anon', 'public.tasks', c, 'UPDATE') then
      raise exception 'anon has column privileges on public.tasks.%', c;
    end if;
  end loop;

  if not has_table_privilege('authenticated', 'public.tasks', 'SELECT') then
    raise exception 'authenticated lost SELECT on public.tasks';
  end if;

  if has_table_privilege('authenticated', 'public.tasks', 'INSERT')
     or has_table_privilege('authenticated', 'public.tasks', 'UPDATE') then
    raise exception 'authenticated has table-level write privileges on public.tasks';
  end if;

  if not has_table_privilege('authenticated', 'public.tasks', 'DELETE') then
    raise exception 'authenticated cannot DELETE public.tasks';
  end if;

  foreach c in array array[
    'profile_id',
    'title',
    'description',
    'status',
    'career_track',
    'target_date',
    'evidence_url',
    'reflection',
    'is_public'
  ] loop
    if not has_column_privilege('authenticated', 'public.tasks', c, 'INSERT') then
      raise exception 'authenticated cannot INSERT public.tasks.%', c;
    end if;
  end loop;

  foreach c in array array['id', 'completed_at', 'created_at', 'updated_at'] loop
    if has_column_privilege('authenticated', 'public.tasks', c, 'INSERT') then
      raise exception 'authenticated can INSERT forbidden column public.tasks.%', c;
    end if;
  end loop;

  foreach c in array array[
    'title',
    'description',
    'status',
    'career_track',
    'target_date',
    'evidence_url',
    'reflection',
    'is_public'
  ] loop
    if not has_column_privilege('authenticated', 'public.tasks', c, 'UPDATE') then
      raise exception 'authenticated cannot UPDATE public.tasks.%', c;
    end if;
  end loop;

  foreach c in array array[
    'id',
    'profile_id',
    'completed_at',
    'created_at',
    'updated_at'
  ] loop
    if has_column_privilege('authenticated', 'public.tasks', c, 'UPDATE') then
      raise exception 'authenticated can UPDATE forbidden column public.tasks.%', c;
    end if;
  end loop;

  if not has_table_privilege('anon', 'public.public_tasks', 'SELECT')
     or not has_table_privilege('authenticated', 'public.public_tasks', 'SELECT') then
    raise exception 'public_tasks is not readable by client roles';
  end if;

  if has_table_privilege('anon', 'public.public_tasks', 'INSERT')
     or has_table_privilege('anon', 'public.public_tasks', 'UPDATE')
     or has_table_privilege('anon', 'public.public_tasks', 'DELETE')
     or has_table_privilege('authenticated', 'public.public_tasks', 'INSERT')
     or has_table_privilege('authenticated', 'public.public_tasks', 'UPDATE')
     or has_table_privilege('authenticated', 'public.public_tasks', 'DELETE') then
    raise exception 'public_tasks has write privileges';
  end if;

  if not has_type_privilege('anon', 'public.task_status', 'USAGE')
     or not has_type_privilege('authenticated', 'public.task_status', 'USAGE') then
    raise exception 'Client roles lack USAGE on public.task_status';
  end if;
end
$$;

notify pgrst, 'reload schema';

commit;
