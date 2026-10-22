-- M8 account deletion: authorization, cascade and isolation verification
--
-- Run this manually as the `postgres` role in a dedicated development database
-- AFTER applying M1 through M9 in order. Like the other verification scripts, it
-- is transactional and ends with ROLLBACK. It creates temporary auth.users rows
-- (and their trigger-created profiles plus fixtures), exercises deletion as two
-- different users, then rolls everything back.
--
-- What it proves:
--   1. Only a signed-in caller can execute the function; anon cannot.
--   2. The function takes no arguments, so it can never name another user.
--   3. Deleting a user removes their auth row, profile and every owned row.
--   4. Rows referencing the deleted user disappear, including rows owned by
--      other users. No other account, unrelated row or unrelated shortlist
--      entry is modified.
--   5. A second call with a stale token cannot delete anything else; it raises.
--
-- M9 role separation is exercised here too: A and D are candidates who own
-- candidate work; B and C are recruiters who own shortlist entries and meeting
-- requests about those candidates. No account owns both sides.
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
      and p.proname = 'delete_my_account'
  ) then
    raise exception 'M8 is not applied: public.delete_my_account() is missing';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 1. The function surface is narrow and fail-closed
-- ---------------------------------------------------------------------------
do $$
declare
  v_oid oid := 'public.delete_my_account()'::regprocedure;
  v_args text;
  v_overloads integer;
  v_prosrc text;
  v_proconfig text[];
  v_prosecdef boolean;
  v_owner oid;
begin
  v_args := pg_get_function_identity_arguments(v_oid);

  if v_args <> '' then
    raise exception 'delete_my_account takes arguments (%); it must take none', v_args;
  end if;

  select count(*) into v_overloads
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'delete_my_account';

  if v_overloads <> 1 then
    raise exception 'Expected one delete_my_account overload, found %', v_overloads;
  end if;

  select p.prosecdef, p.prosrc, p.proconfig, p.proowner
  into v_prosecdef, v_prosrc, v_proconfig, v_owner
  from pg_proc p
  where p.oid = v_oid;

  if not v_prosecdef then
    raise exception 'delete_my_account is not SECURITY DEFINER';
  end if;

  if not coalesce(
    exists (
      select 1
      from unnest(v_proconfig) cfg
      where cfg in ('search_path=', 'search_path=""')
    ),
    false
  ) then
    raise exception 'delete_my_account does not pin an empty search_path (%)', v_proconfig;
  end if;

  if position('auth.uid()' in v_prosrc) = 0 then
    raise exception 'delete_my_account does not target auth.uid()';
  end if;

  if not has_table_privilege(v_owner, 'auth.users', 'DELETE') then
    raise exception 'delete_my_account owner cannot DELETE from auth.users';
  end if;

  if has_function_privilege('anon', v_oid, 'EXECUTE') then
    raise exception 'anon can execute delete_my_account';
  end if;

  if not has_function_privilege('authenticated', v_oid, 'EXECUTE') then
    raise exception 'authenticated cannot execute delete_my_account';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Fixtures
-- ---------------------------------------------------------------------------
-- A and D are candidates (A owns candidate work). B and C are recruiters who
-- shortlist and request meetings with candidates. Every row is tracked by a
-- temporary id table so the assertions never depend on global counts.
create temporary table m8_ids (
  name text primary key,
  id uuid not null
) on commit drop;

insert into m8_ids (name, id)
values
  ('a_project', gen_random_uuid()),
  ('a_skill', gen_random_uuid()),
  ('a_achievement', gen_random_uuid()),
  ('a_task', gen_random_uuid());

select set_config('request.jwt.claim.sub', '', true);

insert into auth.users (id, email, raw_user_meta_data)
values
  (
    '11111111-1111-1111-1111-111111111111',
    'phase8-a@example.test',
    jsonb_build_object('full_name', 'Phase Eight A', 'user_name', 'phase8-a')
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    'phase8-b@example.test',
    jsonb_build_object('full_name', 'Phase Eight B', 'user_name', 'phase8-b')
  ),
  (
    '33333333-3333-3333-3333-333333333333',
    'phase8-c@example.test',
    jsonb_build_object('full_name', 'Phase Eight C', 'user_name', 'phase8-c')
  ),
  (
    '44444444-4444-4444-4444-444444444444',
    'phase8-d@example.test',
    jsonb_build_object('full_name', 'Phase Eight D', 'user_name', 'phase8-d')
  );

update public.profiles
set
  handle = 'phase8-a',
  display_name = 'Phase Eight A',
  role = 'candidate'::public.user_role,
  role_selected_at = now(),
  is_public = true,
  onboarding_completed_at = now()
where id = '11111111-1111-1111-1111-111111111111';

update public.profiles
set
  handle = 'phase8-b',
  display_name = 'Phase Eight B',
  role = 'recruiter'::public.user_role,
  role_selected_at = now(),
  company = 'Phase Eight Recruiting',
  is_public = false,
  onboarding_completed_at = now()
where id = '22222222-2222-2222-2222-222222222222';

update public.profiles
set
  handle = 'phase8-c',
  display_name = 'Phase Eight C',
  role = 'recruiter'::public.user_role,
  role_selected_at = now(),
  is_public = false,
  onboarding_completed_at = now()
where id = '33333333-3333-3333-3333-333333333333';

update public.profiles
set
  handle = 'phase8-d',
  display_name = 'Phase Eight D',
  role = 'candidate'::public.user_role,
  role_selected_at = now(),
  is_public = true,
  onboarding_completed_at = now()
where id = '44444444-4444-4444-4444-444444444444';

-- A owns one of each kind of candidate row.
insert into public.projects (id, profile_id, title, summary)
values (
  (select id from m8_ids where name = 'a_project'),
  '11111111-1111-1111-1111-111111111111',
  'Phase Eight A project',
  'A project that must disappear with its owner.'
);

insert into public.skills (id, profile_id, name)
values (
  (select id from m8_ids where name = 'a_skill'),
  '11111111-1111-1111-1111-111111111111',
  'Phase Eight A skill'
);

insert into public.achievements (id, profile_id, title)
values (
  (select id from m8_ids where name = 'a_achievement'),
  '11111111-1111-1111-1111-111111111111',
  'Phase Eight A achievement'
);

insert into public.skill_evidence (skill_id, project_id)
values (
  (select id from m8_ids where name = 'a_skill'),
  (select id from m8_ids where name = 'a_project')
);

insert into public.tasks (id, profile_id, title)
values (
  (select id from m8_ids where name = 'a_task'),
  '11111111-1111-1111-1111-111111111111',
  'Phase Eight A task'
);

-- Shortlist rows: two about A, two unrelated (B -> D and C -> D).
insert into public.recruiter_shortlist (recruiter_id, candidate_handle, note)
values
  ('22222222-2222-2222-2222-222222222222', 'phase8-a', 'B saved A.'),
  ('33333333-3333-3333-3333-333333333333', 'phase8-a', 'C saved A.'),
  ('22222222-2222-2222-2222-222222222222', 'phase8-d', 'B saved D: unrelated to A.'),
  ('33333333-3333-3333-3333-333333333333', 'phase8-d', 'C saved D: unrelated to A.');

-- Meetings: two about A, one unrelated (C -> D).
insert into public.meetings (
  recruiter_id, candidate_handle, title, starts_at, duration_minutes
)
values
  (
    '22222222-2222-2222-2222-222222222222',
    'phase8-a',
    'B meets A',
    date_trunc('second', now()) + interval '4 days',
    30
  ),
  (
    '33333333-3333-3333-3333-333333333333',
    'phase8-a',
    'C meets A',
    date_trunc('second', now()) + interval '5 days',
    30
  ),
  (
    '33333333-3333-3333-3333-333333333333',
    'phase8-d',
    'C meets D',
    date_trunc('second', now()) + interval '6 days',
    30
  );

do $$
begin
  if (select count(*) from public.profiles where id in (
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222',
    '33333333-3333-3333-3333-333333333333',
    '44444444-4444-4444-4444-444444444444'
  )) <> 4 then
    raise exception 'fixtures did not create four profiles';
  end if;

  if (select count(*) from public.recruiter_shortlist) <> 4 then
    raise exception 'fixtures did not create four shortlist rows';
  end if;

  if (select count(*) from public.meetings) <> 3 then
    raise exception 'fixtures did not create three meetings';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 3. anon cannot call it
-- ---------------------------------------------------------------------------
set local role anon;

do $$
begin
  begin
    perform public.delete_my_account();
    raise exception 'anon could execute delete_my_account';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 4. authenticated cannot bypass the function and delete auth rows directly
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);

do $$
begin
  begin
    delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
    raise exception 'authenticated could DELETE from auth.users directly';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

reset role;

-- Nothing was deleted by the failed attempt.
do $$
begin
  if (select count(*) from auth.users where id in (
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222',
    '33333333-3333-3333-3333-333333333333',
    '44444444-4444-4444-4444-444444444444'
  )) <> 4 then
    raise exception 'the direct auth.users delete changed data';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. Deleting A removes A and only A-owned or A-referencing rows
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);

do $$
begin
  if (select count(*) from public.profiles) <> 1 then
    raise exception 'A should only see their own profile before deletion';
  end if;

  perform public.delete_my_account();

  if exists (select 1 from public.profiles) then
    raise exception 'A profile survived its own deletion';
  end if;
end
$$;

-- A stale token cannot delete anything else: the function finds no auth row.
do $$
begin
  begin
    perform public.delete_my_account();
    raise exception 'a deleted account could run delete_my_account again';
  exception
    when no_data_found then null;
  end;
end
$$;

reset role;

do $$
begin
  -- The auth row is gone.
  if exists (
    select 1 from auth.users
    where id = '11111111-1111-1111-1111-111111111111'
  ) then
    raise exception 'A auth row survived';
  end if;

  -- Every row A owned is gone.
  if exists (
    select 1 from public.projects
    where id = (select id from m8_ids where name = 'a_project')
  ) then
    raise exception 'A project survived';
  end if;

  if exists (
    select 1 from public.skills
    where id = (select id from m8_ids where name = 'a_skill')
  ) then
    raise exception 'A skill survived';
  end if;

  if exists (
    select 1 from public.achievements
    where id = (select id from m8_ids where name = 'a_achievement')
  ) then
    raise exception 'A achievement survived';
  end if;

  if exists (
    select 1 from public.skill_evidence
    where skill_id = (select id from m8_ids where name = 'a_skill')
  ) then
    raise exception 'A skill evidence survived';
  end if;

  if exists (
    select 1 from public.tasks
    where id = (select id from m8_ids where name = 'a_task')
  ) then
    raise exception 'A task survived';
  end if;

  -- Rows about A are gone, whoever owned them.
  if exists (
    select 1 from public.recruiter_shortlist
    where candidate_handle = 'phase8-a'
  ) then
    raise exception 'shortlist rows about A survived';
  end if;

  if exists (
    select 1 from public.meetings
    where candidate_handle = 'phase8-a'
  ) then
    raise exception 'meetings about A survived';
  end if;

  -- Nobody else was touched.
  if (select count(*) from public.profiles where id in (
    '22222222-2222-2222-2222-222222222222',
    '33333333-3333-3333-3333-333333333333',
    '44444444-4444-4444-4444-444444444444'
  )) <> 3 then
    raise exception 'B, C or D profile was deleted';
  end if;

  -- The two shortlist rows about D and the meeting with D survive.
  if (select count(*) from public.recruiter_shortlist) <> 2 then
    raise exception 'expected exactly two unrelated shortlist rows, found %',
      (select count(*) from public.recruiter_shortlist);
  end if;

  if not exists (
    select 1 from public.recruiter_shortlist
    where recruiter_id = '22222222-2222-2222-2222-222222222222'
      and candidate_handle = 'phase8-d'
  ) then
    raise exception 'the unrelated B -> D shortlist row was deleted';
  end if;

  if not exists (
    select 1 from public.recruiter_shortlist
    where recruiter_id = '33333333-3333-3333-3333-333333333333'
      and candidate_handle = 'phase8-d'
  ) then
    raise exception 'the unrelated C -> D shortlist row was deleted';
  end if;

  if (select count(*) from public.meetings) <> 1 then
    raise exception 'expected exactly one unrelated meeting, found %',
      (select count(*) from public.meetings);
  end if;

  if not exists (
    select 1 from public.meetings
    where recruiter_id = '33333333-3333-3333-3333-333333333333'
      and candidate_handle = 'phase8-d'
  ) then
    raise exception 'the unrelated C -> D meeting was deleted';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 6. B deletes their own account; C and D are untouched
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);

do $$
begin
  perform public.delete_my_account();
end
$$;

reset role;

do $$
begin
  if exists (
    select 1 from auth.users
    where id = '22222222-2222-2222-2222-222222222222'
  ) then
    raise exception 'B auth row survived';
  end if;

  if exists (
    select 1 from public.profiles
    where id = '22222222-2222-2222-2222-222222222222'
  ) then
    raise exception 'B profile survived';
  end if;

  -- B's shortlist rows are gone; C's unrelated row remains.
  if exists (
    select 1 from public.recruiter_shortlist
    where recruiter_id = '22222222-2222-2222-2222-222222222222'
  ) then
    raise exception 'B-owned shortlist rows survived';
  end if;

  if (select count(*) from public.recruiter_shortlist) <> 1 then
    raise exception 'expected one C-owned shortlist row after B deleted, found %',
      (select count(*) from public.recruiter_shortlist);
  end if;

  if not exists (
    select 1 from public.recruiter_shortlist
    where recruiter_id = '33333333-3333-3333-3333-333333333333'
      and candidate_handle = 'phase8-d'
  ) then
    raise exception 'C -> D shortlist row was deleted with B';
  end if;

  -- C and D are still intact, including C's meeting with D.
  if not exists (
    select 1 from public.profiles
    where id = '33333333-3333-3333-3333-333333333333'
      and handle = 'phase8-c'
  ) then
    raise exception 'C profile was deleted';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = '44444444-4444-4444-4444-444444444444'
      and handle = 'phase8-d'
  ) then
    raise exception 'D profile was deleted';
  end if;

  if not exists (
    select 1 from public.meetings
    where recruiter_id = '33333333-3333-3333-3333-333333333333'
      and candidate_handle = 'phase8-d'
  ) then
    raise exception 'C -> D meeting was deleted with B';
  end if;

  if not exists (
    select 1 from auth.users
    where id = '33333333-3333-3333-3333-333333333333'
  ) or not exists (
    select 1 from auth.users
    where id = '44444444-4444-4444-4444-444444444444'
  ) then
    raise exception 'C or D auth row was deleted';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 7. The deleted handles are free again
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from public.reserved_handles
    where handle in ('phase8-a', 'phase8-b')
  ) then
    raise exception 'a fixture handle leaked into reserved_handles';
  end if;

  if exists (
    select 1 from public.profiles where handle in ('phase8-a', 'phase8-b')
  ) then
    raise exception 'a deleted handle is still attached to a profile';
  end if;

  if (select count(*) from public.profiles where handle in ('phase8-c', 'phase8-d')) <> 2 then
    raise exception 'a surviving fixture handle disappeared';
  end if;
end
$$;

rollback;
