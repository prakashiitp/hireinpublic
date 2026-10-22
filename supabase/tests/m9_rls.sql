-- M9 role separation: schema, function and database-guard verification
--
-- Run this manually as the `postgres` role in a dedicated development database
-- AFTER applying M1 through M11 in order. Like the other verification scripts, it
-- is transactional and ends with ROLLBACK.
--
-- What it proves:
--   1. A signed-in user chooses candidate or recruiter exactly once, through
--      set_my_role(); nobody can write profiles.role directly.
--   2. Recruiters are forced private and never appear in public_profiles.
--   3. Candidate work is rejected for recruiters, even when RLS is bypassed.
--   4. Shortlists and meetings are rejected for candidates, and shortlists can
--      only target candidates.
--   5. The one-time role function is hardened and not executable by anon.
--
-- ROLLBACK SAFETY: the final ROLLBACK only runs if every preceding statement
-- succeeds. An uncaught assertion aborts the transaction and skips it. Run this
-- only in a dedicated disposable database/session. After any failure, run
-- `ROLLBACK;` manually before retrying.

begin;

-- ---------------------------------------------------------------------------
-- 0. Environment guard
-- ---------------------------------------------------------------------------
do $$
declare
  v_columns integer;
begin
  if current_user <> 'postgres' then
    raise exception 'Run this test as postgres (current_user=%)', current_user;
  end if;

  if not pg_has_role(current_user, 'anon', 'SET')
     or not pg_has_role(current_user, 'authenticated', 'SET') then
    raise exception 'Current role cannot SET ROLE to anon/authenticated';
  end if;

  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'set_my_role'
  ) then
    raise exception 'M9 is not applied: public.set_my_role() is missing';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'role_selected_at'
  ) then
    raise exception 'M9 is not applied: profiles.role_selected_at is missing';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'company'
  ) then
    raise exception 'M9 is not applied: profiles.company is missing';
  end if;

  select count(*) into v_columns
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'public_profiles';

  if v_columns <> 18 then
    raise exception 'public_profiles must keep 18 columns, found %', v_columns;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 1. The function surface is narrow and fail-closed
-- ---------------------------------------------------------------------------
do $$
declare
  v_oid oid := 'public.set_my_role(public.user_role)'::regprocedure;
  v_args text;
  v_overloads integer;
  v_prosrc text;
  v_proconfig text[];
  v_prosecdef boolean;
begin
  v_args := pg_get_function_identity_arguments(v_oid);

  if v_args <> 'desired user_role' then
    raise exception 'set_my_role has an unexpected signature (%)', v_args;
  end if;

  select count(*) into v_overloads
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'set_my_role';

  if v_overloads <> 1 then
    raise exception 'Expected one set_my_role overload, found %', v_overloads;
  end if;

  select p.prosecdef, p.prosrc, p.proconfig
  into v_prosecdef, v_prosrc, v_proconfig
  from pg_proc p
  where p.oid = v_oid;

  if not v_prosecdef then
    raise exception 'set_my_role is not SECURITY DEFINER';
  end if;

  if not coalesce(
    exists (
      select 1
      from unnest(v_proconfig) cfg
      where cfg in ('search_path=', 'search_path=""')
    ),
    false
  ) then
    raise exception 'set_my_role does not pin an empty search_path (%)', v_proconfig;
  end if;

  if position('auth.uid()' in v_prosrc) = 0 then
    raise exception 'set_my_role does not target auth.uid()';
  end if;

  if has_function_privilege('anon', v_oid, 'EXECUTE') then
    raise exception 'anon can execute set_my_role';
  end if;

  if not has_function_privilege('authenticated', v_oid, 'EXECUTE') then
    raise exception 'authenticated cannot execute set_my_role';
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_recruiter_not_public'
  ) then
    raise exception 'profiles_recruiter_not_public constraint is missing';
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_onboarding_requires_role'
  ) then
    raise exception 'profiles_onboarding_requires_role constraint is missing';
  end if;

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

-- ---------------------------------------------------------------------------
-- 2. Fixtures
-- ---------------------------------------------------------------------------
-- A: onboarded public candidate. R: onboarded private recruiter.
-- E: fresh account used to choose a role. F: fresh, public account used to
-- prove recruiter selection forces privacy.
insert into auth.users (id, email, raw_user_meta_data)
values
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'phase9-a@example.test',
    jsonb_build_object('full_name', 'Phase Nine Candidate', 'user_name', 'phase9-a')
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    'phase9-r@example.test',
    jsonb_build_object('full_name', 'Phase Nine Recruiter', 'user_name', 'phase9-r')
  ),
  (
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    'phase9-e@example.test',
    jsonb_build_object('full_name', 'Phase Nine Chooser', 'user_name', 'phase9-e')
  ),
  (
    'ffffffff-ffff-4fff-8fff-ffffffffffff',
    'phase9-f@example.test',
    jsonb_build_object('full_name', 'Phase Nine Privacy', 'user_name', 'phase9-f')
  );

update public.profiles
set
  handle = 'phase9-a',
  display_name = 'Phase Nine Candidate',
  role = 'candidate'::public.user_role,
  role_selected_at = now(),
  is_public = true,
  onboarding_completed_at = now()
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

update public.profiles
set
  handle = 'phase9-r',
  display_name = 'Phase Nine Recruiter',
  role = 'recruiter'::public.user_role,
  role_selected_at = now(),
  company = 'Phase Nine Recruiting',
  is_public = false,
  onboarding_completed_at = now()
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

-- F is public while still an unselected candidate (the only state in which a
-- public profile can later become a recruiter).
update public.profiles
set
  handle = 'phase9-f',
  display_name = 'Phase Nine Privacy',
  is_public = true,
  published_at = now()
where id = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

-- ---------------------------------------------------------------------------
-- 3. anon cannot choose a role
-- ---------------------------------------------------------------------------
set local role anon;

do $$
begin
  begin
    perform public.set_my_role('candidate'::public.user_role);
    raise exception 'anon could execute set_my_role';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 4. The role is chosen once, then locked
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', true);

do $$
declare
  v_role public.user_role;
begin
  select role into v_role
  from public.profiles
  where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

  if v_role <> 'candidate'::public.user_role then
    raise exception 'a fresh profile did not default to candidate';
  end if;

  if (select role_selected_at from public.profiles where id = auth.uid()) is not null then
    raise exception 'a fresh profile already has a role selection';
  end if;

  perform public.set_my_role('candidate'::public.user_role);

  if not exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'candidate'::public.user_role
      and role_selected_at is not null
      and is_public = false
      and published_at is null
  ) then
    raise exception 'choosing candidate did not lock and reset the profile';
  end if;
end
$$;

-- A second choice, even the same one, is rejected.
do $$
begin
  begin
    perform public.set_my_role('candidate'::public.user_role);
    raise exception 'set_my_role could be called twice';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

do $$
begin
  begin
    perform public.set_my_role('recruiter'::public.user_role);
    raise exception 'set_my_role could switch an existing candidate to recruiter';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

reset role;

-- Choosing recruiter forces the profile private.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);

do $$
begin
  begin
    update public.profiles
    set onboarding_completed_at = now()
    where id = auth.uid();
    raise exception 'onboarding could complete before choosing a role';
  exception
    when check_violation then null;
  end;

  perform public.set_my_role('recruiter'::public.user_role);

  if not exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'recruiter'::public.user_role
      and role_selected_at is not null
      and is_public = false
      and published_at is null
  ) then
    raise exception 'choosing recruiter did not force the profile private';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 5. Direct writes to role columns are impossible; company is allowlisted
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', true);

do $$
begin
  begin
    update public.profiles set role = 'recruiter'::public.user_role where id = auth.uid();
    raise exception 'authenticated could update profiles.role directly';
  exception
    when insufficient_privilege then null;
  end;

  begin
    update public.profiles set role_selected_at = now() where id = auth.uid();
    raise exception 'authenticated could update profiles.role_selected_at directly';
  exception
    when insufficient_privilege then null;
  end;

  -- Company is writable, but the check constraint applies.
  update public.profiles set company = 'Phase Nine Co' where id = auth.uid();

  begin
    update public.profiles set company = ' Phase Nine Co ' where id = auth.uid();
    raise exception 'profiles_company accepted surrounding whitespace';
  exception
    when check_violation then null;
  end;
end
$$;

reset role;

-- A recruiter cannot be made public or published through the check constraint.
do $$
begin
  begin
    update public.profiles
    set is_public = true
    where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    raise exception 'a recruiter could be made public';
  exception
    when check_violation then null;
  end;
end
$$;

-- The published_at branch of the same constraint. The profile trigger normally
-- discards direct published_at writes, so disable user triggers for this check.
set local session_replication_role = replica;

do $$
begin
  begin
    update public.profiles
    set published_at = now()
    where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    raise exception 'a recruiter could be published';
  exception
    when check_violation then null;
  end;
end
$$;

set local session_replication_role = origin;

-- The recruiter onboarding/profile payload must be writable with the current
-- column allowlist. In particular, published_at is trigger-owned and must not be
-- included by the application.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);

do $$
begin
  update public.profiles
  set
    handle = 'phase9-r',
    display_name = 'Phase Nine Recruiter',
    headline = 'Hiring for early-career builders',
    company = 'Phase Nine Recruiting',
    location = 'Remote',
    website_url = 'https://example.test',
    avatar_url = 'https://example.test/avatar.png',
    bio = 'Private recruiter profile.',
    is_public = false,
    onboarding_completed_at = now()
  where id = auth.uid();

  if not exists (
    select 1 from public.profiles
    where id = auth.uid()
      and handle = 'phase9-r'
      and company = 'Phase Nine Recruiting'
      and is_public = false
      and published_at is null
  ) then
    raise exception 'the recruiter profile payload did not save';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 6. Public discovery exposes candidates only
-- ---------------------------------------------------------------------------
set local role anon;

do $$
begin
  if not exists (
    select 1 from public.public_profiles where handle = 'phase9-a'
  ) then
    raise exception 'public_profiles omitted a published candidate';
  end if;

  if exists (
    select 1 from public.public_profiles where handle = 'phase9-r'
  ) then
    raise exception 'public_profiles exposed a recruiter';
  end if;

  if exists (
    select 1 from public.public_profiles where handle = 'phase9-f'
  ) then
    raise exception 'public_profiles exposed a recruiter selected from a public profile';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 7. Recruiters cannot own candidate work; candidates can
-- ---------------------------------------------------------------------------
do $$
begin
  begin
    insert into public.projects (profile_id, title, summary)
    values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Recruiter project', 'Rejected.');
    raise exception 'a recruiter could create a candidate project';
  exception
    when insufficient_privilege then null;
  end;

  begin
    insert into public.skills (profile_id, name)
    values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Recruiter skill');
    raise exception 'a recruiter could create a candidate skill';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);

do $$
declare
  v_project_id uuid;
begin
  insert into public.projects (profile_id, title, summary)
  values (auth.uid(), 'Phase Nine project', 'Candidate project.')
  returning id into v_project_id;

  insert into public.skills (profile_id, name)
  values (auth.uid(), 'Phase Nine skill');

  if v_project_id is null then
    raise exception 'a candidate could not create a project';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 8. Candidates cannot shortlist; recruiters cannot shortlist recruiters
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);

do $$
begin
  begin
    insert into public.recruiter_shortlist (recruiter_id, candidate_handle)
    values (auth.uid(), 'phase9-a');
    raise exception 'a candidate could shortlist';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);

do $$
begin
  insert into public.recruiter_shortlist (recruiter_id, candidate_handle, note)
  values (auth.uid(), 'phase9-a', 'Allowed.');

  if not exists (
    select 1 from public.recruiter_shortlist
    where recruiter_id = auth.uid()
      and candidate_handle = 'phase9-a'
  ) then
    raise exception 'a recruiter could not shortlist a candidate';
  end if;

  begin
    insert into public.recruiter_shortlist (recruiter_id, candidate_handle)
    values (auth.uid(), 'phase9-r');
    raise exception 'a recruiter could shortlist a recruiter';
  exception
    when check_violation then null;
  end;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 9. Candidates cannot request meetings; recruiters cannot target recruiters
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);

do $$
begin
  begin
    insert into public.meetings (
      recruiter_id, candidate_handle, title, starts_at, duration_minutes
    )
    values (
      auth.uid(), 'phase9-a', 'Self meeting', now() + interval '2 days', 30
    );
    raise exception 'a candidate could create a meeting request';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);

do $$
begin
  insert into public.meetings (
    recruiter_id, candidate_handle, title, starts_at, duration_minutes
  )
  values (
    auth.uid(), 'phase9-a', 'Phase Nine meeting',
    now() + interval '2 days', 30
  );

  if not exists (
    select 1 from public.meetings
    where recruiter_id = auth.uid()
      and candidate_handle = 'phase9-a'
  ) then
    raise exception 'a recruiter could not request a meeting with a candidate';
  end if;

  begin
    insert into public.meetings (
      recruiter_id, candidate_handle, title, starts_at, duration_minutes
    )
    values (
      auth.uid(), 'phase9-r', 'Recruiter to recruiter',
      now() + interval '2 days', 30
    );
    raise exception 'a meeting request targeted a recruiter';
  exception
    when check_violation then null;
  end;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 10. Views and columns keep their shape
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'public_profiles'
      and column_name in ('role', 'role_selected_at', 'company')
  ) then
    raise exception 'public_profiles exposed an internal role or company field';
  end if;

  if has_column_privilege('authenticated', 'public.profiles', 'role', 'UPDATE')
     or has_column_privilege('authenticated', 'public.profiles', 'role_selected_at', 'UPDATE') then
    raise exception 'authenticated can write an internal role column';
  end if;

  if has_column_privilege('authenticated', 'public.profiles', 'published_at', 'UPDATE') then
    raise exception 'authenticated can write profiles.published_at';
  end if;

  if not has_column_privilege('authenticated', 'public.profiles', 'company', 'UPDATE') then
    raise exception 'authenticated cannot update profiles.company';
  end if;
end
$$;

do $$
begin
  if exists (
    select 1
    from unnest(array['candidate', 'candidates', 'onboarding', 'recruiter']) h(handle)
    where not exists (
      select 1 from public.reserved_handles r where r.handle = h.handle
    )
  ) then
    raise exception 'A role workspace route segment is not reserved as a handle';
  end if;
end
$$;

rollback;
