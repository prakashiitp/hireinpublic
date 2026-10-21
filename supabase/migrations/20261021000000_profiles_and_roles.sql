-- M1: authentication foundation
--
-- Scope is intentionally minimal: a `profiles` table with role handling, the
-- trigger that creates a profile per auth user, and Row Level Security.
-- No product tables (projects, work logs, achievements, skills, companies,
-- shortlists, meetings, jobs) are created in this milestone.
--
-- This migration is written to be safely re-runnable.

-- ---------------------------------------------------------------------------
-- 1. Roles
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_type
    where typname = 'user_role'
      and typnamespace = 'public'::regnamespace
  ) then
    create type public.user_role as enum ('candidate', 'recruiter');
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Profiles (one row per auth user)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text unique,
  display_name text,
  headline text,
  avatar_url text,
  github_username text,
  role public.user_role not null default 'candidate',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_handle_format check (
    handle is null or handle ~ '^[a-zA-Z0-9._-]{3,30}$'
  )
);

comment on table public.profiles is
  'Public profile per auth user. Created automatically on sign-up; role is admin-managed.';

-- ---------------------------------------------------------------------------
-- 3. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

-- Users can read their own profile. Public discovery is a later milestone.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

-- Users can create their own row (normally handled by the trigger below).
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check (id = (select auth.uid()));

-- Users can update their own profile. They cannot change their `role`
-- because the role column is not granted to the `authenticated` role below.
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 4. Column-level privileges: role can never be set from the client
-- ---------------------------------------------------------------------------
-- Reset Supabase's default grants so access is explicit and deny-by-default.
revoke all on table public.profiles from anon;
revoke all on table public.profiles from authenticated;

grant select on table public.profiles to authenticated;

grant
  insert (id, handle, display_name, headline, avatar_url, github_username)
  on table public.profiles
  to authenticated;

grant
  update (handle, display_name, headline, avatar_url, github_username)
  on table public.profiles
  to authenticated;

-- `role` is deliberately excluded from both grants. Only the service_role /
-- trusted server-side admin path can change it.

-- ---------------------------------------------------------------------------
-- 5. updated_at maintenance
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. Create a profile automatically on sign-up (always as 'candidate')
-- ---------------------------------------------------------------------------
-- M2 replaces this function for projects that already applied M1. Keep the
-- definition in sync with the forward replacement in the M2 migration.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url, github_username)
  values (
    new.id,
    left(
      coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'full_name', E' \t\r\n'), ''),
        nullif(btrim(new.raw_user_meta_data ->> 'name', E' \t\r\n'), ''),
        nullif(btrim(new.raw_user_meta_data ->> 'user_name', E' \t\r\n'), ''),
        nullif(split_part(coalesce(new.email, ''), '@', 1), '')
      ),
      80
    ),
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'user_name'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();
