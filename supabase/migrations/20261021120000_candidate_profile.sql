-- M2: Candidate profile
--
-- Adds the candidate profile fields, publish lifecycle, public projection view,
-- reserved-handle enforcement and the exact client ACL allowlist.
--
-- This migration is written to be safely re-runnable. It is intended to be
-- reviewed and applied manually in the Supabase SQL Editor. It does not run
-- automatically from the application.
--
-- Pre-flight (run before applying):
--   1. No existing handle violates the M2 format (lowercase, 3-30 chars,
--      starts/ends alphanumeric, no repeated separators).
--   2. No existing handle is in the reserved list below.
--   3. No existing display_name, headline, bio, location or website_url
--      violates the M2 limits, forbidden-character rules or HTTPS URL shape.
--   4. public.profiles does not have FORCE ROW LEVEL SECURITY enabled.
--   5. Export public.profiles to CSV (free tier has no automated backups).
--
-- The migration also runs an executable preflight and aborts before adding the
-- M2 constraints if existing rows need repair. After a preflight error, run
-- ROLLBACK; then repair the listed rows before retrying.
--
-- Rollback (manual, non-destructive, keeps the new columns and enum types):
--   See the commented recovery block at the end of this file. Do not run it
--   automatically.

begin;

-- ---------------------------------------------------------------------------
-- 1. Career-track and availability enums
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_type
    where typname = 'career_track'
      and typnamespace = 'public'::regnamespace
  ) then
    create type public.career_track as enum (
      'software',
      'ai_ml',
      'data_science',
      'research',
      'cloud_devops',
      'security',
      'design',
      'other'
    );
  end if;

  if not exists (
    select 1
    from pg_type
    where typname = 'availability_status'
      and typnamespace = 'public'::regnamespace
  ) then
    create type public.availability_status as enum (
      'open',
      'open_to_opportunities',
      'not_looking'
    );
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Validation helpers and forward fix for the M1 signup trigger
-- ---------------------------------------------------------------------------
-- Keep these rules in sync with src/lib/validation/profile.ts. The app performs
-- the same checks for fast feedback; these functions protect direct PostgREST
-- writes from bypassing the application validation.
create or replace function public.profile_text_is_valid(value text, allow_newlines boolean)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is null or (
    value = translate(
      value,
      U&'\0001\0002\0003\0004\0005\0006\0007\0008\000B\000C\000D\000E\000F\0010\0011\0012\0013\0014\0015\0016\0017\0018\0019\001A\001B\001C\001D\001E\001F\007F\200B\200C\200D\202A\202B\202C\202D\202E\2066\2067\2068\2069\FEFF',
      ''
    )
    and (allow_newlines or position(E'\n' in value) = 0)
  );
$$;

comment on function public.profile_text_is_valid(text, boolean) is
  'True when profile text has no disallowed controls, bidi/zero-width characters, or line feeds unless allowed.';

create or replace function public.sanitize_profile_text(value text, max_length integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(
    nullif(
      btrim(
        translate(
          regexp_replace(coalesce(value, ''), U&'[\000A\000D]+', ' ', 'g'),
          U&'\0001\0002\0003\0004\0005\0006\0007\0008\000B\000C\000D\000E\000F\0010\0011\0012\0013\0014\0015\0016\0017\0018\0019\001A\001B\001C\001D\001E\001F\007F\200B\200C\200D\202A\202B\202C\202D\202E\2066\2067\2068\2069\FEFF',
          ''
        ),
        E' \t\r\n'
      ),
      ''
    ),
    greatest(coalesce(max_length, 0), 0)
  );
$$;

comment on function public.sanitize_profile_text(text, integer) is
  'Normalizes untrusted signup metadata into safe single-line profile text.';

create or replace function public.is_valid_profile_website_url(value text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_authority text;
  v_host text;
  v_port text;
begin
  if value is null then
    return true;
  end if;

  if char_length(value) > 200 then
    return false;
  end if;

  if value !~ '^https://' then
    return false;
  end if;

  if value ~ '[[:space:]]' or not public.profile_text_is_valid(value, false) then
    return false;
  end if;

  v_authority := substring(value from '^https://([^/?#]*)');

  if v_authority is null or v_authority = '' then
    return false;
  end if;

  if position('@' in v_authority) > 0 or position('%' in v_authority) > 0 then
    return false;
  end if;

  if left(v_authority, 1) = '[' then
    if v_authority !~ '^\[[0-9A-Fa-f:.]+\](:[0-9]*)?$' then
      return false;
    end if;

    v_port := substring(v_authority from '^\[[0-9A-Fa-f:.]+\]:([0-9]*)$');

    if v_port is not null and v_port <> '' then
      v_port := regexp_replace(v_port, '^0+', '');
      if v_port = '' then
        v_port := '0';
      end if;
      if v_port !~ '^[0-9]{1,5}$' then
        return false;
      end if;
      if v_port::integer > 65535 then
        return false;
      end if;
    end if;

    return true;
  end if;

  if position(':' in v_authority) > 0 then
    if v_authority !~ '^[^:]+:([0-9]*)$' then
      return false;
    end if;

    v_host := split_part(v_authority, ':', 1);
    v_port := split_part(v_authority, ':', 2);

    if v_port <> '' then
      v_port := regexp_replace(v_port, '^0+', '');
      if v_port = '' then
        v_port := '0';
      end if;
      if v_port !~ '^[0-9]{1,5}$' then
        return false;
      end if;
      if v_port::integer > 65535 then
        return false;
      end if;
    end if;
  else
    v_host := v_authority;
  end if;

  if v_host is null
     or v_host = ''
     or v_host ~ '^[._-]+$'
     or position('[' in v_host) > 0
     or position(']' in v_host) > 0 then
    return false;
  end if;

  return true;
end;
$$;

comment on function public.is_valid_profile_website_url(text) is
  'True for a bounded https URL with a non-empty host and no userinfo or malformed authority.';

-- M1 may already be applied on a hosted project, so replacing the function here
-- ensures the signup sanitization reaches that database with M2. Keep the
-- stored values compatible with the M2 text constraints.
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
        public.sanitize_profile_text(new.raw_user_meta_data ->> 'full_name', 80),
        public.sanitize_profile_text(new.raw_user_meta_data ->> 'name', 80),
        public.sanitize_profile_text(new.raw_user_meta_data ->> 'user_name', 80),
        public.sanitize_profile_text(split_part(coalesce(new.email, ''), '@', 1), 80)
      ),
      80
    ),
    new.raw_user_meta_data ->> 'avatar_url',
    public.sanitize_profile_text(new.raw_user_meta_data ->> 'user_name', 80)
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Profile columns
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists bio text,
  add column if not exists location text,
  add column if not exists website_url text,
  add column if not exists primary_track public.career_track,
  add column if not exists availability public.availability_status,
  add column if not exists is_public boolean not null default false,
  add column if not exists published_at timestamptz;

-- ---------------------------------------------------------------------------
-- 4. Reserved handles (single source of truth for reserved names)
-- ---------------------------------------------------------------------------
create table if not exists public.reserved_handles (
  handle text primary key
);

insert into public.reserved_handles (handle)
values
  ('about'),
  ('account'),
  ('admin'),
  ('api'),
  ('apple-icon'),
  ('auth'),
  ('blog'),
  ('docs'),
  ('favicon.ico'),
  ('help'),
  ('hireinpublic'),
  ('icon.svg'),
  ('jobs'),
  ('manifest.webmanifest'),
  ('opengraph-image'),
  ('privacy'),
  ('profile'),
  ('profiles'),
  ('public'),
  ('robots.txt'),
  ('settings'),
  ('sign-in'),
  ('sign-up'),
  ('sitemap.xml'),
  ('static'),
  ('support'),
  ('terms'),
  ('twitter-image'),
  ('u'),
  ('www'),
  ('_next')
on conflict (handle) do nothing;

alter table public.reserved_handles enable row level security;
revoke all on table public.reserved_handles from anon;
revoke all on table public.reserved_handles from authenticated;
revoke all on table public.reserved_handles from public;
-- No policies: only the SECURITY DEFINER trigger below can read this table.

-- ---------------------------------------------------------------------------
-- 5. Executable preflight
-- ---------------------------------------------------------------------------
-- Fail before adding constraints so the operator gets an actionable list of
-- rows to repair instead of a generic constraint violation.
do $$
declare
  v_detail text;
begin
  select string_agg(id::text, ', ' order by id)
  into v_detail
  from (
    select id
    from public.profiles
    where handle is not null
      and not (
        char_length(handle) between 3 and 30
        and handle ~ '^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$'
        and handle ~ '[a-z]'
        and handle !~ '[._-]{2,}'
      )
    order by id
    limit 20
  ) invalid;

  if v_detail is not null then
    raise exception 'Existing profiles have invalid handles (ids: %); fix them before applying M2',
      v_detail;
  end if;

  select string_agg(id::text, ', ' order by id)
  into v_detail
  from (
    select id
    from public.profiles
    where display_name is not null
      and (
        char_length(display_name) not between 1 and 80
        or not public.profile_text_is_valid(display_name, false)
      )
    order by id
    limit 20
  ) invalid;

  if v_detail is not null then
    raise exception 'Existing profiles have invalid display names (ids: %); fix them before applying M2',
      v_detail;
  end if;

  select string_agg(id::text, ', ' order by id)
  into v_detail
  from (
    select id
    from public.profiles
    where is_public
      and (
        handle is null
        or display_name is null
        or display_name !~ '[^[:space:]]'
      )
    order by id
    limit 20
  ) invalid;

  if v_detail is not null then
    raise exception 'Existing published profiles are not publishable (ids: %); fix them before applying M2',
      v_detail;
  end if;

  select string_agg(id::text, ', ' order by id)
  into v_detail
  from (
    select id
    from public.profiles
    where headline is not null
      and (
        char_length(headline) > 120
        or not public.profile_text_is_valid(headline, false)
      )
    order by id
    limit 20
  ) invalid;

  if v_detail is not null then
    raise exception 'Existing profiles have invalid headlines (ids: %); fix them before applying M2',
      v_detail;
  end if;

  select string_agg(id::text, ', ' order by id)
  into v_detail
  from (
    select id
    from public.profiles
    where bio is not null
      and (
        char_length(bio) > 600
        or char_length(bio) - char_length(replace(bio, E'\n', '')) > 12
        or not public.profile_text_is_valid(bio, true)
      )
    order by id
    limit 20
  ) invalid;

  if v_detail is not null then
    raise exception 'Existing profiles have invalid bios (ids: %); fix them before applying M2',
      v_detail;
  end if;

  select string_agg(id::text, ', ' order by id)
  into v_detail
  from (
    select id
    from public.profiles
    where location is not null
      and (
        char_length(location) > 80
        or not public.profile_text_is_valid(location, false)
      )
    order by id
    limit 20
  ) invalid;

  if v_detail is not null then
    raise exception 'Existing profiles have invalid locations (ids: %); fix them before applying M2',
      v_detail;
  end if;

  select string_agg(id::text, ', ' order by id)
  into v_detail
  from (
    select id
    from public.profiles
    where website_url is not null
      and not public.is_valid_profile_website_url(website_url)
    order by id
    limit 20
  ) invalid;

  if v_detail is not null then
    raise exception 'Existing profiles have invalid website URLs (ids: %); fix them before applying M2',
      v_detail;
  end if;

  select string_agg(p.handle, ', ' order by p.handle)
  into v_detail
  from public.profiles p
  join public.reserved_handles r on r.handle = p.handle;

  if v_detail is not null then
    raise exception 'Existing profiles use reserved handles (%); rename them before applying M2',
      v_detail;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 6. Constraints
-- ---------------------------------------------------------------------------
-- Replace the permissive M1 handle check with the lowercase M2 contract.
alter table public.profiles drop constraint if exists profiles_handle_format;
alter table public.profiles add constraint profiles_handle_format check (
  handle is null or (
    char_length(handle) between 3 and 30
    and handle ~ '^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$'
    and handle ~ '[a-z]'
    and handle !~ '[._-]{2,}'
  )
);

alter table public.profiles drop constraint if exists profiles_text_limits;
alter table public.profiles add constraint profiles_text_limits check (
  (display_name is null or char_length(display_name) between 1 and 80)
  and (headline is null or char_length(headline) <= 120)
  and (
    bio is null or (
      char_length(bio) <= 600
      and char_length(bio) - char_length(replace(bio, E'\n', '')) <= 12
    )
  )
  and (location is null or char_length(location) <= 80)
);

alter table public.profiles drop constraint if exists profiles_text_format;
alter table public.profiles add constraint profiles_text_format check (
  public.profile_text_is_valid(display_name, false)
  and public.profile_text_is_valid(headline, false)
  and public.profile_text_is_valid(bio, true)
  and public.profile_text_is_valid(location, false)
);

alter table public.profiles drop constraint if exists profiles_website_url_format;
alter table public.profiles add constraint profiles_website_url_format check (
  public.is_valid_profile_website_url(website_url)
);

alter table public.profiles drop constraint if exists profiles_publishable;
alter table public.profiles add constraint profiles_publishable check (
  not is_public or (
    handle is not null
    and display_name is not null
    and display_name ~ '[^[:space:]]'
  )
);

-- ---------------------------------------------------------------------------
-- 7. Reserved-handle trigger
-- ---------------------------------------------------------------------------
create or replace function public.enforce_reserved_handle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_must_check boolean := false;
begin
  if new.handle is not null then
    if tg_op = 'INSERT' then
      v_must_check := true;
    elsif new.handle is distinct from old.handle or new.is_public then
      v_must_check := true;
    end if;

    if v_must_check and exists (
      select 1
      from public.reserved_handles
      where handle = new.handle
    ) then
      raise exception 'That handle is reserved.' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_enforce_reserved_handle on public.profiles;
create trigger profiles_enforce_reserved_handle
  before insert or update of handle, is_public on public.profiles
  for each row
  execute function public.enforce_reserved_handle();

-- ---------------------------------------------------------------------------
-- 8. published_at lifecycle
-- ---------------------------------------------------------------------------
create or replace function public.sync_published_at()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    new.published_at := case when new.is_public then now() else null end;
    return new;
  end if;

  if new.is_public is distinct from old.is_public then
    new.published_at := case when new.is_public then now() else null end;
  else
    -- Visibility unchanged: discard any attempted write, forged or not.
    new.published_at := old.published_at;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_sync_published_at on public.profiles;
create trigger profiles_sync_published_at
  before insert or update on public.profiles
  for each row
  execute function public.sync_published_at();

-- ---------------------------------------------------------------------------
-- 9. Public projection view
-- ---------------------------------------------------------------------------
-- security_invoker = false is required: the view owner (postgres, which owns
-- public.profiles) reads the base table without RLS and applies the is_public
-- filter. Clients only receive SELECT on this view, never on the base table.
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
  p.published_at
from public.profiles p
where p.is_public = true
  and p.handle is not null;

comment on view public.public_profiles is
  'Public projection of published profiles. Exactly nine allowlisted columns; never add private fields.';

-- ---------------------------------------------------------------------------
-- 10. Client ACLs
-- ---------------------------------------------------------------------------
-- 10a. Remove table-level privileges (including any Supabase defaults).
revoke all on table public.profiles from anon;
revoke all on table public.profiles from authenticated;
revoke all on table public.profiles from public;

-- 10b. Explicitly remove M1 column-level privileges.
--      A table-level REVOKE does NOT remove column-level grants.
revoke insert (id, handle, display_name, headline, avatar_url, github_username)
  on table public.profiles from authenticated;
revoke update (handle, display_name, headline, avatar_url, github_username)
  on table public.profiles from authenticated;

-- 10c. Grant the M2 allowlist. avatar_url / github_username are intentionally
--      absent because no supported server-side maintenance flow exists yet.
grant select on table public.profiles to authenticated;

grant insert (
  id,
  handle,
  display_name,
  headline,
  bio,
  location,
  website_url,
  primary_track,
  availability,
  is_public
) on table public.profiles to authenticated;

grant update (
  handle,
  display_name,
  headline,
  bio,
  location,
  website_url,
  primary_track,
  availability,
  is_public
) on table public.profiles to authenticated;

-- Never granted: role, avatar_url, github_username, published_at,
--                created_at, updated_at.
-- anon: no privileges on public.profiles.

-- 10d. The view is read-only for both client roles.
revoke all on public.public_profiles from anon;
revoke all on public.public_profiles from authenticated;
revoke all on public.public_profiles from public;
grant select on public.public_profiles to anon;
grant select on public.public_profiles to authenticated;

-- The public view projects both enum columns, so client roles need USAGE on
-- the types. PostgreSQL grants this to PUBLIC by default; make it explicit.
grant usage on type public.career_track to anon, authenticated;
grant usage on type public.availability_status to anon, authenticated;

-- 10e. Trigger functions are not client-callable. Trigger invocation itself
--      does not require runtime EXECUTE; the privilege is checked when the
--      trigger is created by its owner.
revoke execute on function public.handle_new_user()
  from public, anon, authenticated;
revoke execute on function public.enforce_reserved_handle()
  from public, anon, authenticated;
revoke execute on function public.sync_published_at()
  from public, anon, authenticated;
revoke execute on function public.set_updated_at()
  from public, anon, authenticated;

-- 10f. Validation helpers used by CHECK constraints are not writable RPCs.
--      The immutable predicates are executable by authenticated because they
--      validate that role's writes; the signup sanitizer is owner-only.
revoke execute on function public.profile_text_is_valid(text, boolean)
  from public, anon;
revoke execute on function public.is_valid_profile_website_url(text)
  from public, anon;
revoke execute on function public.sanitize_profile_text(text, integer)
  from public, anon, authenticated;
grant execute on function public.profile_text_is_valid(text, boolean)
  to authenticated;
grant execute on function public.is_valid_profile_website_url(text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 11. Fail-closed post-migration assertions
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
    'handle',
    'display_name',
    'headline',
    'bio',
    'location',
    'website_url',
    'primary_track',
    'availability',
    'published_at'
  ];
  c text;
begin
  -- View owner must be able to read the base table without being filtered by
  -- RLS. That means superuser, BYPASSRLS, or the table owner with RLS not
  -- forced. Otherwise public reads would silently return too few rows.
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
    'is_public'
  ] loop
    if not has_column_privilege(v_owner_name, 'public.profiles', c, 'SELECT') then
      raise exception 'public_profiles owner cannot SELECT public.profiles.%', c;
    end if;
  end loop;

  if not (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass) then
    raise exception 'RLS is disabled on public.profiles';
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_text_format'
  ) then
    raise exception 'profiles_text_format is missing';
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_website_url_format'
  ) then
    raise exception 'profiles_website_url_format is missing';
  end if;

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.profiles'::regclass
      and tgname = 'profiles_enforce_reserved_handle'
      and not tgisinternal
      and position('is_public' in pg_get_triggerdef(oid)) > 0
  ) then
    raise exception 'reserved-handle trigger does not run on is_public updates';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.reserved_handles'::regclass) then
    raise exception 'RLS is disabled on public.reserved_handles';
  end if;

  if (select relforcerowsecurity from pg_class where oid = 'public.reserved_handles'::regclass) then
    raise exception 'reserved_handles has FORCE ROW LEVEL SECURITY enabled';
  end if;

  if exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'reserved_handles'
  ) then
    raise exception 'reserved_handles must not have client policies';
  end if;

  if exists (
    select 1
    from pg_class
    where oid = 'public.public_profiles'::regclass
      and coalesce('security_invoker=true' = any(reloptions), false)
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

  if position('is_public' in pg_get_viewdef('public.public_profiles'::regclass, true)) = 0 then
    raise exception 'public_profiles does not filter on is_public';
  end if;

  -- View grants: SELECT only for client roles.
  if not has_table_privilege('anon', 'public.public_profiles', 'SELECT')
     or not has_table_privilege('authenticated', 'public.public_profiles', 'SELECT') then
    raise exception 'public_profiles is not readable by anon/authenticated';
  end if;

  if has_table_privilege('anon', 'public.public_profiles', 'INSERT')
     or has_table_privilege('anon', 'public.public_profiles', 'UPDATE')
     or has_table_privilege('anon', 'public.public_profiles', 'DELETE')
     or has_table_privilege('authenticated', 'public.public_profiles', 'INSERT')
     or has_table_privilege('authenticated', 'public.public_profiles', 'UPDATE')
     or has_table_privilege('authenticated', 'public.public_profiles', 'DELETE') then
    raise exception 'public_profiles has write privileges';
  end if;

  if not has_type_privilege('anon', 'public.career_track', 'USAGE')
     or not has_type_privilege('anon', 'public.availability_status', 'USAGE')
     or not has_type_privilege('authenticated', 'public.career_track', 'USAGE')
     or not has_type_privilege('authenticated', 'public.availability_status', 'USAGE') then
    raise exception 'Client roles lack USAGE on the profile enum types';
  end if;

  -- Base table: no anon access at all.
  if has_table_privilege('anon', 'public.profiles', 'SELECT')
     or has_table_privilege('anon', 'public.profiles', 'INSERT')
     or has_table_privilege('anon', 'public.profiles', 'UPDATE')
     or has_table_privilege('anon', 'public.profiles', 'DELETE') then
    raise exception 'anon has privileges on public.profiles';
  end if;

  foreach c in array array[
    'id',
    'handle',
    'display_name',
    'headline',
    'bio',
    'location',
    'website_url',
    'primary_track',
    'availability',
    'is_public',
    'published_at',
    'avatar_url',
    'github_username',
    'role',
    'created_at',
    'updated_at'
  ] loop
    if has_column_privilege('anon', 'public.profiles', c, 'SELECT')
       or has_column_privilege('anon', 'public.profiles', c, 'INSERT')
       or has_column_privilege('anon', 'public.profiles', c, 'UPDATE') then
      raise exception 'anon has column privilege on public.profiles.%', c;
    end if;
  end loop;

  -- Base table: authenticated can only SELECT at table level; writes are
  -- column-scoped.
  if not has_table_privilege('authenticated', 'public.profiles', 'SELECT') then
    raise exception 'authenticated lost SELECT on public.profiles';
  end if;

  if has_table_privilege('authenticated', 'public.profiles', 'INSERT')
     or has_table_privilege('authenticated', 'public.profiles', 'UPDATE')
     or has_table_privilege('authenticated', 'public.profiles', 'DELETE') then
    raise exception 'authenticated has table-level write privileges on public.profiles';
  end if;

  -- Privileges that bypass or sit outside the column allowlist.
  foreach c in array array['TRUNCATE', 'REFERENCES', 'TRIGGER'] loop
    if has_table_privilege('anon', 'public.profiles', c)
       or has_table_privilege('authenticated', 'public.profiles', c) then
      raise exception 'client role has % privilege on public.profiles', c;
    end if;
  end loop;

  -- Allowed column-level writes.
  foreach c in array array[
    'handle',
    'display_name',
    'headline',
    'bio',
    'location',
    'website_url',
    'primary_track',
    'availability',
    'is_public'
  ] loop
    if not has_column_privilege('authenticated', 'public.profiles', c, 'UPDATE') then
      raise exception 'authenticated cannot UPDATE public.profiles.%', c;
    end if;
  end loop;

  foreach c in array array[
    'id',
    'handle',
    'display_name',
    'headline',
    'bio',
    'location',
    'website_url',
    'primary_track',
    'availability',
    'is_public'
  ] loop
    if not has_column_privilege('authenticated', 'public.profiles', c, 'INSERT') then
      raise exception 'authenticated cannot INSERT public.profiles.%', c;
    end if;
  end loop;

  -- Forbidden column-level writes.
  foreach c in array array[
    'role',
    'avatar_url',
    'github_username',
    'published_at',
    'created_at',
    'updated_at'
  ] loop
    if has_column_privilege('authenticated', 'public.profiles', c, 'INSERT')
       or has_column_privilege('authenticated', 'public.profiles', c, 'UPDATE') then
      raise exception 'authenticated can write forbidden column public.profiles.%', c;
    end if;
  end loop;

  if has_column_privilege('authenticated', 'public.profiles', 'id', 'UPDATE') then
    raise exception 'authenticated can UPDATE public.profiles.id';
  end if;

  foreach c in array array[
    'SELECT',
    'INSERT',
    'UPDATE',
    'DELETE',
    'TRUNCATE',
    'REFERENCES',
    'TRIGGER'
  ] loop
    if has_table_privilege('anon', 'public.reserved_handles', c)
       or has_table_privilege('authenticated', 'public.reserved_handles', c) then
      raise exception 'client role has % privilege on public.reserved_handles', c;
    end if;
  end loop;

  -- Trigger and signup-only helper functions must not be client-callable.
  foreach c in array array[
    'public.handle_new_user()',
    'public.enforce_reserved_handle()',
    'public.sync_published_at()',
    'public.set_updated_at()',
    'public.sanitize_profile_text(text, integer)'
  ] loop
    if has_function_privilege('anon', c, 'EXECUTE')
       or has_function_privilege('authenticated', c, 'EXECUTE') then
      raise exception 'client role can execute %', c;
    end if;
  end loop;
end
$$;

notify pgrst, 'reload schema';

commit;

/*
-- ---------------------------------------------------------------------------
-- Manual recovery (do not run automatically)
-- ---------------------------------------------------------------------------
-- Non-destructive: keeps the new columns, enum types and existing handles.
-- Run only after the M2 migration committed. The M2-only constraints are
-- dropped so M1 behaviour works. Signup names remain capped by the fixed
-- handle_new_user() function.
--
-- Pre-check:
--   select count(*) from public.profiles
--   where handle is not null
--     and handle !~ '^[a-zA-Z0-9._-]{3,30}$';
--   -- expect 0
--
-- begin;
--
-- drop view if exists public.public_profiles;
--
-- drop trigger if exists profiles_sync_published_at on public.profiles;
-- drop trigger if exists profiles_enforce_reserved_handle on public.profiles;
-- drop function if exists public.sync_published_at();
-- drop function if exists public.enforce_reserved_handle();
-- drop table if exists public.reserved_handles;
--
-- alter table public.profiles drop constraint if exists profiles_text_limits;
-- alter table public.profiles drop constraint if exists profiles_text_format;
-- alter table public.profiles drop constraint if exists profiles_website_url_format;
-- alter table public.profiles drop constraint if exists profiles_publishable;
--
-- alter table public.profiles drop constraint if exists profiles_handle_format;
-- alter table public.profiles add constraint profiles_handle_format
--   check (handle is null or handle ~ '^[a-zA-Z0-9._-]{3,30}$');
--
-- -- Remove M2 column-level grants explicitly before restoring M1.
-- do $$
-- begin
--   if exists (
--     select 1
--     from information_schema.columns
--     where table_schema = 'public'
--       and table_name = 'profiles'
--       and column_name = 'bio'
--   ) then
--     execute $sql$
--       revoke insert (
--         id, handle, display_name, headline, bio, location, website_url,
--         primary_track, availability, is_public
--       ) on table public.profiles from authenticated
--     $sql$;
--     execute $sql$
--       revoke update (
--         handle, display_name, headline, bio, location, website_url,
--         primary_track, availability, is_public
--       ) on table public.profiles from authenticated
--     $sql$;
--   end if;
-- end
-- $$;
--
-- revoke all on table public.profiles from anon;
-- revoke all on table public.profiles from authenticated;
-- revoke all on table public.profiles from public;
--
-- grant select on table public.profiles to authenticated;
-- grant insert (id, handle, display_name, headline, avatar_url, github_username)
--   on table public.profiles to authenticated;
-- grant update (handle, display_name, headline, avatar_url, github_username)
--   on table public.profiles to authenticated;
--
-- notify pgrst, 'reload schema';
--
-- commit;
--
-- The M2 replacement of public.handle_new_user() remains in place. It is
-- backward compatible with M1 and keeps signup safe when the M2 constraint is
-- removed.
--
-- Retained after recovery and inert under M1:
--   columns bio, location, website_url, primary_track, availability,
--           is_public (NOT NULL DEFAULT false), published_at (nullable)
--   enum types career_track, availability_status
--   validation helpers profile_text_is_valid(), is_valid_profile_website_url()
--           and sanitize_profile_text() (the last is still used by signup)
--   existing is_public / published_at values (no view, no trigger, no policy)
-- Dropped by recovery: view, M2 triggers and trigger functions, reserved_handles,
--   profiles_text_limits, profiles_text_format, profiles_website_url_format,
--   profiles_publishable, M2 handle constraint.
-- ---------------------------------------------------------------------------
*/
