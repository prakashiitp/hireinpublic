-- M5 task RLS, ACL and public-view verification
--
-- Run this manually as the `postgres` role in a dedicated development database
-- AFTER applying M1 through M5 in order. Like the M2 and M4 verification
-- scripts, it is transactional and ends with ROLLBACK. It creates temporary
-- auth.users rows (and their trigger-created profiles), exercises the task table
-- and the public_tasks view as the real `anon` and `authenticated` roles, and
-- rolls the data back.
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

  if not has_schema_privilege('anon', 'public', 'USAGE')
     or not has_schema_privilege('authenticated', 'public', 'USAGE') then
    raise exception 'Client roles lack USAGE on schema public';
  end if;

  if not has_schema_privilege('authenticated', 'auth', 'USAGE')
     or not has_function_privilege('authenticated', 'auth.uid()', 'EXECUTE') then
    raise exception 'authenticated cannot call auth.uid()';
  end if;

  if not has_type_privilege('anon', 'public.task_status', 'USAGE')
     or not has_type_privilege('authenticated', 'public.task_status', 'USAGE') then
    raise exception 'Client roles lack USAGE on public.task_status';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 1. Fixtures (created as postgres so all product tables can be seeded)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data)
values
  (
    '33333333-3333-3333-3333-333333333333',
    'phase5-a@example.test',
    jsonb_build_object('full_name', 'Phase Five A', 'user_name', 'phase5-a')
  ),
  (
    '44444444-4444-4444-4444-444444444444',
    'phase5-b@example.test',
    jsonb_build_object('full_name', 'Phase Five B', 'user_name', 'phase5-b')
  );

update public.profiles
set
  handle = 'phase5-a',
  display_name = 'Phase Five A',
  role_selected_at = now(),
  is_public = true,
  onboarding_completed_at = now()
where id = '33333333-3333-3333-3333-333333333333';

update public.profiles
set
  handle = 'phase5-b',
  display_name = 'Phase Five B',
  role_selected_at = now(),
  is_public = false,
  onboarding_completed_at = now()
where id = '44444444-4444-4444-4444-444444444444';

insert into public.tasks (
  id,
  profile_id,
  title,
  description,
  status,
  career_track,
  target_date,
  evidence_url,
  reflection,
  is_public
)
values
  (
    'dddd0000-0000-0000-0000-000000000001',
    '33333333-3333-3333-3333-333333333333',
    'Public todo',
    'Visible task',
    'todo'::public.task_status,
    'software'::public.career_track,
    date '2026-12-01',
    'https://example.test/evidence-a',
    null,
    true
  ),
  (
    'dddd0000-0000-0000-0000-000000000002',
    '33333333-3333-3333-3333-333333333333',
    'Public done',
    'Completed task',
    'completed'::public.task_status,
    null,
    null,
    null,
    'Finished it',
    true
  ),
  (
    'dddd0000-0000-0000-0000-000000000003',
    '33333333-3333-3333-3333-333333333333',
    'Private task',
    'Hidden task',
    'in_progress'::public.task_status,
    null,
    null,
    null,
    null,
    false
  ),
  (
    'eeee0000-0000-0000-0000-000000000001',
    '44444444-4444-4444-4444-444444444444',
    'Other profile task',
    'Task on a private profile',
    'todo'::public.task_status,
    null,
    null,
    null,
    null,
    true
  );

-- The completed fixture must have been stamped by the trigger.
do $$
begin
  if (
    select completed_at from public.tasks
    where id = 'dddd0000-0000-0000-0000-000000000002'
  ) is null then
    raise exception 'completed_at trigger did not stamp a completed task on insert';
  end if;

  if (
    select completed_at from public.tasks
    where id = 'dddd0000-0000-0000-0000-000000000001'
  ) is not null then
    raise exception 'completed_at was set for a non-completed task';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Authenticated owner writes and ownership rules
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);

do $$
declare
  v_task uuid;
  v_created_at timestamptz;
  v_updated_at timestamptz;
begin
  insert into public.tasks (
    profile_id,
    title,
    description,
    status,
    career_track,
    target_date,
    evidence_url,
    reflection,
    is_public
  )
  values (
    '33333333-3333-3333-3333-333333333333',
    'New owner task',
    'Created by the owner',
    'todo'::public.task_status,
    'software'::public.career_track,
    date '2026-12-15',
    'https://example.test/evidence-new',
    'Starting now',
    true
  )
  returning id, created_at, updated_at into v_task, v_created_at, v_updated_at;

  if v_task is null then
    raise exception 'owner could not insert a task';
  end if;

  if (select status from public.tasks where id = v_task) <> 'todo'::public.task_status then
    raise exception 'new task did not default to todo';
  end if;

  if (select completed_at from public.tasks where id = v_task) is not null then
    raise exception 'new task unexpectedly has completed_at';
  end if;

  update public.tasks set status = 'completed'::public.task_status where id = v_task;

  if (select completed_at from public.tasks where id = v_task) is null then
    raise exception 'completed_at was not stamped when moving to completed';
  end if;

  if (select updated_at from public.tasks where id = v_task) < v_created_at then
    raise exception 'tasks.updated_at regressed';
  end if;

  update public.tasks set status = 'in_progress'::public.task_status where id = v_task;

  if (select completed_at from public.tasks where id = v_task) is not null then
    raise exception 'completed_at was not cleared when moving back to in_progress';
  end if;

  update public.tasks set status = 'completed'::public.task_status where id = v_task;

  if (select completed_at from public.tasks where id = v_task) is null then
    raise exception 'completed_at was not stamped on the second completion';
  end if;

  update public.tasks
  set title = 'Renamed owner task', is_public = false
  where id = v_task;

  if (select title from public.tasks where id = v_task) <> 'Renamed owner task' then
    raise exception 'owner could not update a task title';
  end if;

  -- completed_at is server-owned, not client-writable.
  begin
    insert into public.tasks (profile_id, title, completed_at)
    values (
      '33333333-3333-3333-3333-333333333333',
      'Forbidden insert',
      now()
    );
    raise exception 'client could write tasks.completed_at on insert';
  exception
    when insufficient_privilege then null;
  end;

  begin
    update public.tasks set completed_at = now() where id = v_task;
    raise exception 'client could write tasks.completed_at on update';
  exception
    when insufficient_privilege then null;
  end;

  begin
    update public.tasks
    set profile_id = '44444444-4444-4444-4444-444444444444'
    where id = v_task;
    raise exception 'cross-profile task update was allowed';
  exception
    when insufficient_privilege then null;
  end;

  -- RLS hides other profiles' rows.
  if (
    select count(*) from public.tasks
    where profile_id = '44444444-4444-4444-4444-444444444444'
  ) <> 0 then
    raise exception 'RLS exposed another profile''s tasks';
  end if;

  if (select count(*) from public.tasks where profile_id = '33333333-3333-3333-3333-333333333333') <> 4 then
    raise exception 'owner should see exactly four tasks';
  end if;

  begin
    insert into public.tasks (profile_id, title)
    values ('44444444-4444-4444-4444-444444444444', 'Stolen task');
    raise exception 'RLS allowed a task insert for another profile';
  exception
    when insufficient_privilege then null;
  end;

  -- The owner can delete their own task.
  delete from public.tasks where id = v_task;

  if exists (select 1 from public.tasks where id = v_task) then
    raise exception 'owner could not delete their own task';
  end if;

  perform v_updated_at;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 3. Anonymous public view reads
-- ---------------------------------------------------------------------------
set local role anon;

do $$
begin
  if (select count(*) from public.public_tasks where handle = 'phase5-a') <> 2 then
    raise exception 'public_tasks should expose exactly two public tasks';
  end if;

  if exists (
    select 1 from public.public_tasks
    where handle = 'phase5-a' and title = 'Private task'
  ) then
    raise exception 'public_tasks exposed a private task';
  end if;

  -- Tasks on an unpublished profile stay hidden even when the task is public.
  if exists (
    select 1 from public.public_tasks
    where handle = 'phase5-b' or title = 'Other profile task'
  ) then
    raise exception 'public_tasks exposed a task on a private profile';
  end if;

  if (
    select status from public.public_tasks
    where id = 'dddd0000-0000-0000-0000-000000000002'
  ) <> 'completed'::public.task_status then
    raise exception 'public_tasks did not expose the task status';
  end if;

  if exists (
    select 1 from public.public_tasks
    where id = 'dddd0000-0000-0000-0000-000000000002' and completed_at is null
  ) then
    raise exception 'public_tasks did not expose completed_at';
  end if;

  -- Base table stays unreadable to anon.
  begin
    perform count(*) from public.tasks;
    raise exception 'anon could read public.tasks';
  exception
    when insufficient_privilege then null;
  end;

  -- Public views are read-only.
  begin
    insert into public.public_tasks (id, handle, title, status)
    values (gen_random_uuid(), 'phase5-a', 'Anon task', 'todo'::public.task_status);
    raise exception 'anon could write public_tasks';
  exception
    when sqlstate '55000' then null;
    when insufficient_privilege then null;
  end;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 4. Authenticated public view reads
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);

do $$
begin
  if (select count(*) from public.public_tasks where handle = 'phase5-a') <> 2 then
    raise exception 'authenticated public_tasks should still exclude private tasks';
  end if;

  -- The owner can read their own private rows directly, but not through the view.
  if (
    select count(*) from public.tasks
    where profile_id = '33333333-3333-3333-3333-333333333333'
  ) <> 3 then
    raise exception 'owner should see their three remaining tasks in the base table';
  end if;
end
$$;

reset role;

rollback;
