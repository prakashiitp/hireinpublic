-- M9: role separation
--
-- M1 introduced `profiles.role` but deliberately made it admin-managed, and
-- every account created by the sign-up trigger was a candidate. M9 completes
-- the two-sided product:
--
--   * a signed-in user chooses candidate or recruiter exactly once, through a
--     SECURITY DEFINER function (never through a query parameter or a direct
--     column update);
--   * the choice is locked with `role_selected_at`, so a candidate workspace
--     can never silently turn into a recruiter workspace (or the reverse);
--   * recruiters can never publish a candidate profile or own candidate work;
--   * candidates can never shortlist or propose meetings;
--   * the public discovery views expose candidates only.
--
-- This migration is written to be safely re-runnable.

-- ---------------------------------------------------------------------------
-- 1. Profile columns
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists company text;

alter table public.profiles
  add column if not exists role_selected_at timestamptz;

alter table public.profiles drop constraint if exists profiles_company;
alter table public.profiles add constraint profiles_company check (
  company is null
  or (
    char_length(company) between 1 and 120
    and company = btrim(company)
    and company !~ '[[:cntrl:]]'
  )
);

-- Existing completed profiles predate role selection. Mark them as candidates
-- (their current role) so they cannot switch roles later through the new
-- function. Incomplete profiles stay selectable.
update public.profiles
set role_selected_at = coalesce(onboarding_completed_at, created_at)
where role_selected_at is null
  and onboarding_completed_at is not null;

-- Recruiters must never be discoverable as candidates.
update public.profiles
set is_public = false,
    published_at = null
where role = 'recruiter'::public.user_role
  and (is_public = true or published_at is not null);

alter table public.profiles drop constraint if exists profiles_recruiter_not_public;
alter table public.profiles add constraint profiles_recruiter_not_public check (
  role <> 'recruiter'::public.user_role
  or (is_public = false and published_at is null)
);

-- ---------------------------------------------------------------------------
-- 2. One-time role selection
-- ---------------------------------------------------------------------------
-- The function is the only write path for `role`. It refuses to run after the
-- first choice, and refuses to run once onboarding has completed. Recruiters
-- are forced private in the same statement, so the new check constraint can
-- never be bypassed.
create or replace function public.set_my_role(desired public.user_role)
returns public.user_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'Sign in before choosing an account type.'
      using errcode = '42501';
  end if;

  if desired is null then
    raise exception 'Choose candidate or recruiter.'
      using errcode = '22023';
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_uid
  for update;

  if not found then
    raise exception 'Your profile could not be found.'
      using errcode = 'P0002';
  end if;

  if v_profile.role_selected_at is not null then
    raise exception 'Your account type has already been set.'
      using errcode = '42501';
  end if;

  if v_profile.onboarding_completed_at is not null then
    raise exception 'Your account setup is already complete.'
      using errcode = '42501';
  end if;

  update public.profiles
  set role = desired,
      role_selected_at = now(),
      is_public = false,
      published_at = null
  where id = v_uid;

  return desired;
end
$$;

comment on function public.set_my_role(public.user_role) is
  'One-time, server-authoritative account type selection. Recruiters are forced private.';

revoke execute on function public.set_my_role(public.user_role)
  from public, anon, authenticated;
grant execute on function public.set_my_role(public.user_role)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Database-level role guards
-- ---------------------------------------------------------------------------
-- Application guards are the first line of defence; these triggers make the
-- separation true even if a server action is forgotten or a client calls
-- PostgREST directly.

create or replace function public.enforce_candidate_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid := new.profile_id;
begin
  if not exists (
    select 1
    from public.profiles p
    where p.id = v_profile_id
      and p.role = 'candidate'::public.user_role
      and p.role_selected_at is not null
  ) then
    raise exception 'Only candidate accounts can manage candidate work.'
      using errcode = '42501';
  end if;

  return new;
end
$$;

comment on function public.enforce_candidate_activity() is
  'Rejects candidate work for accounts that are not onboarded candidates.';

drop trigger if exists projects_role_guard on public.projects;
create trigger projects_role_guard
  before insert or update on public.projects
  for each row
  execute function public.enforce_candidate_activity();

drop trigger if exists skills_role_guard on public.skills;
create trigger skills_role_guard
  before insert or update on public.skills
  for each row
  execute function public.enforce_candidate_activity();

drop trigger if exists achievements_role_guard on public.achievements;
create trigger achievements_role_guard
  before insert or update on public.achievements
  for each row
  execute function public.enforce_candidate_activity();

drop trigger if exists tasks_role_guard on public.tasks;
create trigger tasks_role_guard
  before insert or update on public.tasks
  for each row
  execute function public.enforce_candidate_activity();

create or replace function public.enforce_skill_evidence_activity()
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

  if not exists (
    select 1
    from public.profiles p
    where p.id = v_profile_id
      and p.role = 'candidate'::public.user_role
      and p.role_selected_at is not null
  ) then
    raise exception 'Only candidate accounts can manage candidate work.'
      using errcode = '42501';
  end if;

  return new;
end
$$;

drop trigger if exists skill_evidence_role_guard on public.skill_evidence;
create trigger skill_evidence_role_guard
  before insert or update on public.skill_evidence
  for each row
  execute function public.enforce_skill_evidence_activity();

create or replace function public.enforce_recruiter_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.profiles p
    where p.id = new.recruiter_id
      and p.role = 'recruiter'::public.user_role
      and p.role_selected_at is not null
  ) then
    raise exception 'Only recruiter accounts can use recruiter tools.'
      using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.profiles c
    where c.handle = new.candidate_handle
  ) and not exists (
    select 1
    from public.profiles c
    where c.handle = new.candidate_handle
      and c.role = 'candidate'::public.user_role
      and c.role_selected_at is not null
  ) then
    raise exception 'You can only shortlist a candidate profile.'
      using errcode = '23514';
  end if;

  return new;
end
$$;

drop trigger if exists recruiter_shortlist_role_guard on public.recruiter_shortlist;
create trigger recruiter_shortlist_role_guard
  before insert or update on public.recruiter_shortlist
  for each row
  execute function public.enforce_recruiter_activity();

-- ---------------------------------------------------------------------------
-- 4. Meetings: both sides must have the right role
-- ---------------------------------------------------------------------------
-- Re-declare guard_meeting() from M7 with role checks added. The existing
-- consent, ownership, and scheduling rules are unchanged.
create or replace function public.guard_meeting()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_candidate_id uuid;
  v_candidate_open boolean;
  v_candidate_role public.user_role;
  v_candidate_selected timestamptz;
  v_material_change boolean;
begin
  if tg_op = 'INSERT' then
    if v_actor is not null and new.recruiter_id <> v_actor then
      raise exception 'A meeting request must be sent from your own account.'
        using errcode = '42501';
    end if;

    if not exists (
      select 1
      from public.profiles p
      where p.id = new.recruiter_id
        and p.role = 'recruiter'::public.user_role
        and p.role_selected_at is not null
    ) then
      raise exception 'Only recruiter accounts can request meetings.'
        using errcode = '42501';
    end if;

    if new.status <> 'proposed'::public.meeting_status then
      raise exception 'A new meeting request starts as proposed.'
        using errcode = '23514';
    end if;

    if new.responded_at is not null then
      raise exception 'A new meeting request cannot carry a response.'
        using errcode = '23514';
    end if;

    if new.starts_at <= now() then
      raise exception 'Choose a time in the future.'
        using errcode = '23514';
    end if;

    if new.starts_at > now() + interval '1 year' then
      raise exception 'Choose a time within the next year.'
        using errcode = '23514';
    end if;

    select
      p.id,
      (p.is_public and p.handle is not null),
      p.role,
      p.role_selected_at
    into
      v_candidate_id,
      v_candidate_open,
      v_candidate_role,
      v_candidate_selected
    from public.profiles p
    where p.handle = new.candidate_handle;

    if v_candidate_id is null then
      raise exception 'That profile could not be found.'
        using errcode = '23503';
    end if;

    if v_candidate_role <> 'candidate'::public.user_role
       or v_candidate_selected is null then
      raise exception 'That profile cannot receive meeting requests.'
        using errcode = '23514';
    end if;

    if not coalesce(v_candidate_open, false) then
      raise exception 'That candidate is not accepting meeting requests.'
        using errcode = '23514';
    end if;

    if v_candidate_id = new.recruiter_id then
      raise exception 'You cannot request a meeting with yourself.'
        using errcode = '23514';
    end if;

    return new;
  end if;

  -- UPDATE: the parties cannot be reassigned.
  if new.recruiter_id <> old.recruiter_id
     or new.candidate_handle <> old.candidate_handle then
    raise exception 'A meeting cannot be reassigned.'
      using errcode = '42501';
  end if;

  v_material_change :=
       new.starts_at is distinct from old.starts_at
    or new.duration_minutes is distinct from old.duration_minutes
    or new.title is distinct from old.title
    or new.agenda is distinct from old.agenda
    or new.location_url is distinct from old.location_url;

  select p.id into v_candidate_id
  from public.profiles p
  where p.handle = old.candidate_handle;

  if v_actor is not null then
    if v_actor = v_candidate_id then
      -- The candidate answers, or cancels. Nothing else is theirs to edit.
      if v_material_change then
        raise exception 'Candidates can only accept, decline or cancel a meeting.'
          using errcode = '42501';
      end if;

      if new.status not in ('accepted', 'declined', 'cancelled') then
        raise exception 'A candidate can only accept, decline or cancel a meeting.'
          using errcode = '42501';
      end if;

      if old.status in ('declined', 'cancelled') then
        raise exception 'That meeting is already closed.'
          using errcode = '23514';
      end if;

      if old.status = 'accepted' and new.status = 'declined' then
        raise exception 'An accepted meeting can only be cancelled.'
          using errcode = '23514';
      end if;

      if new.status = old.status then
        raise exception 'That meeting is already in that state.'
          using errcode = '23514';
      end if;

      new.responded_at := case
        when new.status in ('accepted', 'declined') then now()
        else null
      end;
    elsif v_actor = old.recruiter_id then
      -- An accepted meeting cannot be moved while it stays accepted: that would
      -- change a time the candidate already agreed to. Re-propose or cancel.
      if old.status = 'accepted'
         and new.status = 'accepted'
         and v_material_change then
        raise exception 'Changing an accepted meeting requires a new request.'
          using errcode = '23514';
      end if;

      -- The recruiter proposes, reschedules or cancels. Never confirms.
      if new.status not in ('proposed', 'cancelled') then
        raise exception 'Only the candidate can accept or decline a meeting.'
          using errcode = '42501';
      end if;

      if old.status in ('declined', 'cancelled') and new.status = 'cancelled' then
        raise exception 'That meeting is already closed.'
          using errcode = '23514';
      end if;

      if new.status = 'proposed' and not v_material_change and old.status = 'proposed' then
        raise exception 'Change the time or details to send a new request.'
          using errcode = '23514';
      end if;

      if new.status = 'proposed' and new.starts_at <= now() then
        raise exception 'Choose a time in the future.'
          using errcode = '23514';
      end if;

      if new.status = 'proposed' and new.starts_at > now() + interval '1 year' then
        raise exception 'Choose a time within the next year.'
          using errcode = '23514';
      end if;

      new.responded_at := null;
    else
      raise exception 'You are not part of this meeting.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. Public projection: candidates only
-- ---------------------------------------------------------------------------
-- Same eighteen columns as M6; only the filter changes. The recruiter-private
-- check constraint already makes this unreachable for recruiters, but the view
-- states the invariant explicitly.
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
    and p.role = 'candidate'::public.user_role
) b;

comment on view public.public_profiles is
  'Public projection of published candidate profiles. Eighteen allowlisted columns; never add private fields. Recruiters are never public.';

-- ---------------------------------------------------------------------------
-- 6. Client ACLs
-- ---------------------------------------------------------------------------
-- The recruiter profile adds company to the existing allowlist. `role` and
-- `role_selected_at` remain deliberately not granted: only set_my_role() can
-- write them.
revoke insert (company) on table public.profiles from public, anon, authenticated;
revoke update (company) on table public.profiles from public, anon, authenticated;
grant insert (company) on table public.profiles to authenticated;
grant update (company) on table public.profiles to authenticated;

revoke insert (role, role_selected_at) on table public.profiles
  from public, anon, authenticated;
revoke update (role, role_selected_at) on table public.profiles
  from public, anon, authenticated;

-- Trigger functions are invoked by the table owner, never by clients.
revoke execute on function public.enforce_candidate_activity()
  from public, anon, authenticated;
revoke execute on function public.enforce_skill_evidence_activity()
  from public, anon, authenticated;
revoke execute on function public.enforce_recruiter_activity()
  from public, anon, authenticated;
revoke execute on function public.guard_meeting()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Fail-closed post-migration assertions
-- ---------------------------------------------------------------------------
do $$
declare
  v_columns integer;
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'company'
  ) then
    raise exception 'profiles.company is missing';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'role_selected_at'
  ) then
    raise exception 'profiles.role_selected_at is missing';
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_recruiter_not_public'
  ) then
    raise exception 'profiles_recruiter_not_public constraint is missing';
  end if;

  -- A completed onboarding is locked.
  if exists (
    select 1
    from public.profiles
    where onboarding_completed_at is not null
      and role_selected_at is null
  ) then
    raise exception 'a completed profile has no role selection';
  end if;

  if exists (
    select 1
    from public.profiles
    where role = 'recruiter'::public.user_role
      and (is_public = true or published_at is not null)
  ) then
    raise exception 'a recruiter is publicly discoverable';
  end if;

  -- The public view keeps its eighteen-column shape and candidate filter.
  select count(*)
  into v_columns
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'public_profiles';

  if v_columns <> 18 then
    raise exception 'public_profiles must keep 18 columns, found %', v_columns;
  end if;

  if position(
    'role' in pg_get_viewdef('public.public_profiles'::regclass, true)
  ) = 0 then
    raise exception 'public_profiles does not filter on role';
  end if;

  -- Role columns are not client-writable.
  if has_column_privilege('authenticated', 'public.profiles', 'role', 'INSERT')
     or has_column_privilege('authenticated', 'public.profiles', 'role', 'UPDATE') then
    raise exception 'authenticated can write profiles.role';
  end if;

  if has_column_privilege('authenticated', 'public.profiles', 'role_selected_at', 'INSERT')
     or has_column_privilege('authenticated', 'public.profiles', 'role_selected_at', 'UPDATE') then
    raise exception 'authenticated can write profiles.role_selected_at';
  end if;

  if not has_column_privilege('authenticated', 'public.profiles', 'company', 'UPDATE') then
    raise exception 'authenticated cannot update profiles.company';
  end if;

  -- The role chooser is authenticated-only and hardened.
  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'set_my_role'
      and p.prosecdef = true
      and exists (
        select 1
        from unnest(p.proconfig) cfg
        where cfg in ('search_path=', 'search_path=""')
      )
  ) then
    raise exception 'set_my_role is missing or not hardened';
  end if;

  if has_function_privilege('anon', 'public.set_my_role(public.user_role)', 'EXECUTE') then
    raise exception 'anon can execute set_my_role';
  end if;

  if not has_function_privilege(
    'authenticated',
    'public.set_my_role(public.user_role)',
    'EXECUTE'
  ) then
    raise exception 'authenticated cannot execute set_my_role';
  end if;

  -- Every guard trigger is in place.
  if not exists (
    select 1 from pg_trigger
    where tgname = 'projects_role_guard'
      and tgrelid = 'public.projects'::regclass
      and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
    where tgname = 'skills_role_guard'
      and tgrelid = 'public.skills'::regclass
      and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
    where tgname = 'achievements_role_guard'
      and tgrelid = 'public.achievements'::regclass
      and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
    where tgname = 'tasks_role_guard'
      and tgrelid = 'public.tasks'::regclass
      and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
    where tgname = 'skill_evidence_role_guard'
      and tgrelid = 'public.skill_evidence'::regclass
      and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
    where tgname = 'recruiter_shortlist_role_guard'
      and tgrelid = 'public.recruiter_shortlist'::regclass
      and not tgisinternal
  ) then
    raise exception 'one or more role guard triggers are missing';
  end if;
end
$$;

notify pgrst, 'reload schema';
