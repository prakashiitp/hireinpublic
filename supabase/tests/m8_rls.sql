-- M8 account deletion: authorization, cascade and isolation verification
--
-- Run this manually as the `postgres` role in a dedicated development database
-- AFTER applying M1 through M8 in order. Like the other verification scripts, it
-- is transactional and ends with ROLLBACK. It creates temporary auth.users rows
-- (and their trigger-created profiles plus fixtures), exercises deletion as two
-- different users, then rolls everything back.
--
-- What it proves:
--   1. Only a signed-in caller can execute the function; anon cannot.
--   2. The function takes no arguments, so it can never name another user.
--   3. Deleting a user removes their auth row, profile and every owned row.
--   4. Rows referencing the deleted user disappear, including rows owned by
--      other users (shortlist entries and meetings about them). No other
--      account, unrelated row or unrelated shortlist entry is modified.
--   5. A second call with a stale token cannot delete anything else; it raises.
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
-- A (phase8-a) and B (phase8-b) are public so they can be meeting candidates.
-- C (phase8-c) is a private recruiter. Every row is tracked by a temporary id
-- table so the assertions never depend on global counts.
create temporary table m8_ids (
  name text primary key,
  id uuid not null
) on commit drop;

insert into m8_ids (name, id)
values
  ('a_project', gen_random_uuid()),
  ('a_skill', gen_random_uuid()),
  ('a_achievement', gen_random_uuid()),
  ('a_task', gen_random_uuid()),
  ('b_project', gen_random_uuid()),
  ('b_skill', gen_random_uuid()),
  ('b_task', gen_random_uuid()),
  ('c_project', gen_random_uuid());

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
  );

update public.profiles
set
  handle = 'phase8-a',
  display_name = 'Phase Eight A',
  is_public = true,
  onboarding_completed_at = now()
where id = '11111111-1111-1111-1111-111111111111';

update public.profiles
set
  handle = 'phase8-b',
  display_name = 'Phase Eight B',
  is_public = true,
  onboarding_completed_at = now()
where id = '22222222-2222-2222-2222-222222222222';

update public.profiles
set
  handle = 'phase8-c',
  display_name = 'Phase Eight C',
  is_public = false,
  onboarding_completed_at = now()
where id = '33333333-3333-3333-3333-333333333333';

-- A owns one of each kind of row.
insert into public.projects (id, profile_id, title, summary)
values
  (
    (select id from m8_ids where name = 'a_project'),
    '11111111-1111-1111-1111-111111111111',
    'Phase Eight A project',
    'A project that must disappear with its owner.'
  ),
  (
    (select id from m8_ids where name = 'b_project'),
    '22222222-2222-2222-2222-222222222222',
    'Phase Eight B project',
    'B project must survive A deleting themself.'
  ),
  (
    (select id from m8_ids where name = 'c_project'),
    '33333333-3333-3333-3333-333333333333',
    'Phase Eight C project',
    'C project must always survive.'
  );

insert into public.skills (id, profile_id, name)
values
  (
    (select id from m8_ids where name = 'a_skill'),
    '11111111-1111-1111-1111-111111111111',
    'Phase Eight A skill'
  ),
  (
    (select id from m8_ids where name = 'b_skill'),
    '22222222-2222-2222-2222-222222222222',
    'Phase Eight B skill'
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
values
  (
    (select id from m8_ids where name = 'a_task'),
    '11111111-1111-1111-1111-111111111111',
    'Phase Eight A task'
  ),
  (
    (select id from m8_ids where name = 'b_task'),
    '22222222-2222-2222-2222-222222222222',
    'Phase Eight B task'
  );

-- Shortlist rows: two about A, one by A, one unrelated (B -> C).
insert into public.recruiter_shortlist (recruiter_id, candidate_handle, note)
values
  ('22222222-2222-2222-2222-222222222222', 'phase8-a', 'B saved A.'),
  ('33333333-3333-3333-3333-333333333333', 'phase8-a', 'C saved A.'),
  ('11111111-1111-1111-1111-111111111111', 'phase8-b', 'A saved B.'),
  ('22222222-2222-2222-2222-222222222222', 'phase8-c', 'B saved C: unrelated.');

-- Meetings: one by A, one for A, one unrelated recruiter C -> A.
insert into public.meetings (
  recruiter_id, candidate_handle, title, starts_at, duration_minutes
)
values
  (
    '11111111-1111-1111-1111-111111111111',
    'phase8-b',
    'A meets B',
    date_trunc('second', now()) + interval '3 days',
    30
  ),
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
  );

do $$
begin
  if (select count(*) from public.profiles where id in (
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222',
    '33333333-3333-3333-3333-333333333333'
  )) <> 3 then
    raise exception 'fixtures did not create three profiles';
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
    '33333333-3333-3333-3333-333333333333'
  )) <> 3 then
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

  -- Rows by A and rows *about* A are gone.
  if exists (
    select 1 from public.recruiter_shortlist
    where recruiter_id = '11111111-1111-1111-1111-111111111111'
  ) then
    raise exception 'A-owned shortlist rows survived';
  end if;

  if exists (
    select 1 from public.recruiter_shortlist
    where candidate_handle = 'phase8-a'
  ) then
    raise exception 'shortlist rows about A survived';
  end if;

  if exists (
    select 1 from public.meetings
    where recruiter_id = '11111111-1111-1111-1111-111111111111'
  ) then
    raise exception 'A-owned meetings survived';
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
    '33333333-3333-3333-3333-333333333333'
  )) <> 2 then
    raise exception 'B or C profile was deleted';
  end if;

  if (select count(*) from public.projects where id in (
    (select id from m8_ids where name = 'b_project'),
    (select id from m8_ids where name = 'c_project')
  )) <> 2 then
    raise exception 'B or C project was deleted';
  end if;

  if not exists (
    select 1 from public.skills
    where id = (select id from m8_ids where name = 'b_skill')
  ) then
    raise exception 'B skill was deleted';
  end if;

  if not exists (
    select 1 from public.tasks
    where id = (select id from m8_ids where name = 'b_task')
  ) then
    raise exception 'B task was deleted';
  end if;

  -- The one unrelated shortlist row (B -> C) survives.
  if (select count(*) from public.recruiter_shortlist) <> 1 then
    raise exception 'expected exactly one unrelated shortlist row, found %',
      (select count(*) from public.recruiter_shortlist);
  end if;

  if not exists (
    select 1 from public.recruiter_shortlist
    where recruiter_id = '22222222-2222-2222-2222-222222222222'
      and candidate_handle = 'phase8-c'
  ) then
    raise exception 'the unrelated B -> C shortlist row was deleted';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 6. B deletes their own account; C is untouched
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

  if exists (
    select 1 from public.projects
    where id = (select id from m8_ids where name = 'b_project')
  ) then
    raise exception 'B project survived';
  end if;

  if exists (
    select 1 from public.skills
    where id = (select id from m8_ids where name = 'b_skill')
  ) then
    raise exception 'B skill survived';
  end if;

  if exists (
    select 1 from public.tasks
    where id = (select id from m8_ids where name = 'b_task')
  ) then
    raise exception 'B task survived';
  end if;

  if exists (select 1 from public.recruiter_shortlist) then
    raise exception 'shortlist rows survived B';
  end if;

  -- C is still intact, including the profile and its project.
  if not exists (
    select 1 from public.profiles
    where id = '33333333-3333-3333-3333-333333333333'
      and handle = 'phase8-c'
  ) then
    raise exception 'C profile was deleted';
  end if;

  if not exists (
    select 1 from public.projects
    where id = (select id from m8_ids where name = 'c_project')
  ) then
    raise exception 'C project was deleted';
  end if;

  if not exists (
    select 1 from auth.users
    where id = '33333333-3333-3333-3333-333333333333'
  ) then
    raise exception 'C auth row was deleted';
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
end
$$;

rollback;
