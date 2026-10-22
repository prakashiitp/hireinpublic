-- M8: Self-service account deletion
--
-- A signed-in user can permanently delete their own account. This removes the
-- Supabase Auth row, which cascades to `public.profiles` and from there to every
-- row the user owns: projects, tasks, skills, achievements, linked evidence,
-- shortlist entries and meetings. There is no soft-delete, grace period or
-- restore path: the operation is immediate and irreversible.
--
-- Security model:
--
--   1. The function takes NO parameters. It can only ever act on `auth.uid()`,
--      so a crafted RPC call cannot name another user.
--   2. It is SECURITY DEFINER because `authenticated` has no privilege on
--      `auth.users`. The owner (the migration role) must be able to DELETE from
--      `auth.users`; the post-migration assertions fail closed otherwise.
--   3. `search_path` is empty and every identifier is schema-qualified, so a
--      caller cannot shadow `auth.uid()` or `auth.users`.
--   4. EXECUTE is revoked from PUBLIC and `anon` and granted only to
--      `authenticated`. A missing session raises 42501 before any write.
--
-- Cascade consequence (intentional, and part of honouring the deletion): rows
-- that other people created *about* this user disappear too, specifically their
-- `recruiter_shortlist` entries and `meetings` that reference the deleted
-- profile. No other account, profile or unrelated row is modified. The deleted
-- user's rows are never reassigned to someone else.
--
-- Deletion also ends every Supabase session and removes the auth identities,
-- MFA factors and one-time tokens that reference the user (auth.* cascades).
-- `auth.scim_users` is the single exception: its FK is ON DELETE SET NULL, which
-- keeps the SCIM directory entry but detaches it from the deleted user.
--
-- This migration is written to be safely re-runnable. It is intended to be
-- reviewed and applied manually after M1 through M7. It does not run
-- automatically from the application.
--
-- Pre-flight:
--   1. M1 through M7 are applied and every user-owned foreign key still uses
--      ON DELETE CASCADE (the assertions below verify this).
--   2. Export public.profiles to CSV before applying if the project is already
--      hosted.
--
-- Rollback (manual):
--   drop function if exists public.delete_my_account();

begin;

-- ---------------------------------------------------------------------------
-- 1. The deletion function
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  -- Redundant with the EXECUTE grant, but this is the one authorization check
  -- that must hold even if the ACLs are ever edited by hand.
  if v_uid is null then
    raise exception 'You must be signed in to delete your account.'
      using errcode = '42501';
  end if;

  delete from auth.users
  where id = v_uid;

  if not found then
    raise exception 'Your account could not be found. It may already be deleted.'
      using errcode = 'P0002';
  end if;
end
$$;

comment on function public.delete_my_account() is
  'Permanently deletes the caller''s own Supabase Auth user (auth.uid()) and, by cascade, their profile and all user-owned data. Takes no arguments, so it can never target another user. Immediate and irreversible.';

-- ---------------------------------------------------------------------------
-- 2. Client ACLs
-- ---------------------------------------------------------------------------
revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
revoke all on function public.delete_my_account() from authenticated;

grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Fail-closed post-migration assertions
-- ---------------------------------------------------------------------------
do $$
declare
  v_oid oid := 'public.delete_my_account()'::regprocedure;
  v_owner oid;
  v_args text;
  v_overloads integer;
  v_prosrc text;
  v_proconfig text[];
  v_prosecdef boolean;
  r record;
begin
  -- 3a. Exactly one zero-argument overload exists.
  v_args := pg_get_function_identity_arguments(v_oid);

  if v_args <> '' then
    raise exception 'delete_my_account must take no arguments, found (%)', v_args;
  end if;

  select count(*) into v_overloads
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'delete_my_account';

  if v_overloads <> 1 then
    raise exception 'Expected exactly one delete_my_account overload, found %', v_overloads;
  end if;

  select p.prosecdef, p.prosrc, p.proconfig, p.proowner
  into v_prosecdef, v_prosrc, v_proconfig, v_owner
  from pg_proc p
  where p.oid = v_oid;

  if not v_prosecdef then
    raise exception 'delete_my_account must be SECURITY DEFINER';
  end if;

  if not coalesce(
    exists (
      select 1
      from unnest(v_proconfig) cfg
      where cfg in ('search_path=', 'search_path=""')
    ),
    false
  ) then
    raise exception 'delete_my_account must pin an empty search_path (proconfig=%)', v_proconfig;
  end if;

  if position('auth.uid()' in v_prosrc) = 0 then
    raise exception 'delete_my_account does not derive the target from auth.uid()';
  end if;

  if position('delete from auth.users' in lower(v_prosrc)) = 0 then
    raise exception 'delete_my_account does not delete from auth.users';
  end if;

  -- 3b. The definer can actually reach and delete auth users.
  if not has_schema_privilege(v_owner, 'auth', 'USAGE') then
    raise exception 'delete_my_account owner lacks USAGE on schema auth';
  end if;

  if not has_table_privilege(v_owner, 'auth.users', 'DELETE') then
    raise exception 'delete_my_account owner cannot DELETE from auth.users';
  end if;

  -- 3c. Only signed-in users may run it.
  if has_function_privilege('anon', v_oid, 'EXECUTE') then
    raise exception 'anon can execute delete_my_account';
  end if;

  if not has_function_privilege('authenticated', v_oid, 'EXECUTE') then
    raise exception 'authenticated cannot execute delete_my_account';
  end if;

  -- 3d. The whole owned graph must cascade, or deletion would fail at runtime.
  if not exists (
    select 1
    from pg_constraint c
    join pg_attribute a
      on a.attrelid = c.conrelid
     and a.attnum = any (c.conkey)
    where c.contype = 'f'
      and c.conrelid = 'public.profiles'::regclass
      and c.confrelid = 'auth.users'::regclass
      and c.confdeltype = 'c'
      and a.attname = 'id'
  ) then
    raise exception 'public.profiles.id must cascade from auth.users';
  end if;

  for r in
    select * from (values
      ('public.projects', 'profile_id'),
      ('public.skills', 'profile_id'),
      ('public.achievements', 'profile_id'),
      ('public.tasks', 'profile_id'),
      ('public.skill_evidence', 'skill_id'),
      ('public.skill_evidence', 'project_id'),
      ('public.skill_evidence', 'achievement_id'),
      ('public.recruiter_shortlist', 'recruiter_id'),
      ('public.recruiter_shortlist', 'candidate_handle'),
      ('public.meetings', 'recruiter_id'),
      ('public.meetings', 'candidate_handle')
    ) as expected (tbl, col)
  loop
    if not exists (
      select 1
      from pg_constraint c
      join pg_attribute a
        on a.attrelid = c.conrelid
       and a.attnum = any (c.conkey)
      where c.contype = 'f'
        and c.confdeltype = 'c'
        and c.conrelid = r.tbl::regclass
        and a.attname = r.col
    ) then
      raise exception 'Missing ON DELETE CASCADE on %.%', r.tbl, r.col;
    end if;
  end loop;
end
$$;

notify pgrst, 'reload schema';

commit;
