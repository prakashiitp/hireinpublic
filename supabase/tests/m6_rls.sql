-- M6 recruiter shortlist RLS, ACL and public-view verification
--
-- Run this manually as the `postgres` role in a dedicated development database
-- AFTER applying M1 through M6 in order. Like the M2, M4 and M5 verification
-- scripts, it is transactional and ends with ROLLBACK. It creates temporary
-- auth.users rows (and their trigger-created profiles), exercises the
-- recruiter_shortlist table as two separate recruiters plus the shortlisted
-- candidate, checks the new public_profiles columns, and rolls the data back.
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

  if not has_function_privilege('authenticated', 'auth.uid()', 'EXECUTE') then
    raise exception 'authenticated cannot call auth.uid()';
  end if;

  if not has_type_privilege('anon', 'public.experience_level', 'USAGE')
     or not has_type_privilege('authenticated', 'public.experience_level', 'USAGE') then
    raise exception 'Client roles lack USAGE on public.experience_level';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 1. Fixtures (created as postgres so all product tables can be seeded)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data)
values
  (
    '55555555-5555-5555-5555-555555555555',
    'phase6-recruiter-a@example.test',
    jsonb_build_object('full_name', 'Phase Six Recruiter A', 'user_name', 'phase6-ra')
  ),
  (
    '66666666-6666-6666-6666-666666666666',
    'phase6-recruiter-b@example.test',
    jsonb_build_object('full_name', 'Phase Six Recruiter B', 'user_name', 'phase6-rb')
  ),
  (
    '77777777-7777-7777-7777-777777777777',
    'phase6-candidate@example.test',
    jsonb_build_object('full_name', 'Phase Six Candidate', 'user_name', 'phase6-c')
  );

update public.profiles
set
  handle = 'phase6-ra',
  display_name = 'Phase Six Recruiter A',
  role = 'recruiter'::public.user_role,
  role_selected_at = now(),
  is_public = false,
  onboarding_completed_at = now()
where id = '55555555-5555-5555-5555-555555555555';

update public.profiles
set
  handle = 'phase6-rb',
  display_name = 'Phase Six Recruiter B',
  role = 'recruiter'::public.user_role,
  role_selected_at = now(),
  is_public = false,
  onboarding_completed_at = now()
where id = '66666666-6666-6666-6666-666666666666';

update public.profiles
set
  handle = 'phase6-c',
  display_name = 'Phase Six Candidate',
  role_selected_at = now(),
  is_public = true,
  experience_level = 'entry'::public.experience_level,
  work_modes = array['remote', 'hybrid'],
  onboarding_completed_at = now()
where id = '77777777-7777-7777-7777-777777777777';

-- Evidence counts on the public projection: two public projects, two public
-- skills and one public task. The private rows must not be counted.
insert into public.projects (profile_id, title, summary, status, is_public)
values
  (
    '77777777-7777-7777-7777-777777777777',
    'Public project one',
    'Counted',
    'done'::public.project_status,
    true
  ),
  (
    '77777777-7777-7777-7777-777777777777',
    'Public project two',
    'Counted',
    'done'::public.project_status,
    true
  ),
  (
    '77777777-7777-7777-7777-777777777777',
    'Private project',
    'Not counted',
    'in_progress'::public.project_status,
    false
  );

insert into public.skills (profile_id, name, is_public)
values
  ('77777777-7777-7777-7777-777777777777', 'TypeScript', true),
  ('77777777-7777-7777-7777-777777777777', 'React', true),
  ('77777777-7777-7777-7777-777777777777', 'Rust', false);

insert into public.tasks (profile_id, title, status, is_public)
values
  (
    '77777777-7777-7777-7777-777777777777',
    'Public task',
    'completed'::public.task_status,
    true
  ),
  (
    '77777777-7777-7777-7777-777777777777',
    'Private task',
    'todo'::public.task_status,
    false
  );

-- ---------------------------------------------------------------------------
-- 2. Recruiter A owns a shortlist entry and a private note
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '55555555-5555-5555-5555-555555555555', true);

do $$
declare
  v_entry uuid;
  v_created_at timestamptz;
  v_updated_at timestamptz;
begin
  insert into public.recruiter_shortlist (recruiter_id, candidate_handle, note)
  values (
    '55555555-5555-5555-5555-555555555555',
    'phase6-c',
    'Strong React evidence. Ask about the deployment.'
  )
  returning id, created_at, updated_at into v_entry, v_created_at, v_updated_at;

  if v_entry is null then
    raise exception 'recruiter A could not shortlist a candidate';
  end if;

  if v_created_at is null or v_updated_at is null then
    raise exception 'shortlist timestamps were not defaulted';
  end if;

  -- Re-saving the same candidate must be rejected by the unique index rather
  -- than silently creating a duplicate entry.
  begin
    insert into public.recruiter_shortlist (recruiter_id, candidate_handle)
    values ('55555555-5555-5555-5555-555555555555', 'phase6-c');
    raise exception 'duplicate shortlist entry was allowed';
  exception
    when unique_violation then null;
  end;

  -- The note can be edited.
  update public.recruiter_shortlist
  set note = 'Called on Monday. Waiting on a portfolio link.'
  where id = v_entry;

  if (
    select note from public.recruiter_shortlist where id = v_entry
  ) <> 'Called on Monday. Waiting on a portfolio link.' then
    raise exception 'recruiter A could not update their note';
  end if;

  if (select updated_at from public.recruiter_shortlist where id = v_entry) < v_updated_at then
    raise exception 'recruiter_shortlist.updated_at regressed';
  end if;

  -- Notes are bounded and text-validated.
  begin
    update public.recruiter_shortlist
    set note = repeat('a', 1001)
    where id = v_entry;
    raise exception 'an over-long note was accepted';
  exception
    when check_violation then null;
  end;

  begin
    update public.recruiter_shortlist
    set note = 'bad' || chr(7) || 'note'
    where id = v_entry;
    raise exception 'a note with a control character was accepted';
  exception
    when check_violation then null;
  end;

  -- A candidate handle must exist.
  begin
    insert into public.recruiter_shortlist (recruiter_id, candidate_handle)
    values ('55555555-5555-5555-5555-555555555555', 'does-not-exist');
    raise exception 'a shortlist entry for an unknown handle was allowed';
  exception
    when foreign_key_violation then null;
  end;

  -- Server-owned columns are not client-writable.
  begin
    insert into public.recruiter_shortlist (recruiter_id, candidate_handle, created_at)
    values ('55555555-5555-5555-5555-555555555555', 'phase6-c', now());
    raise exception 'client could write recruiter_shortlist.created_at on insert';
  exception
    when insufficient_privilege then null;
  end;

  begin
    update public.recruiter_shortlist set candidate_handle = 'phase6-ra' where id = v_entry;
    raise exception 'client could move a shortlist entry to another candidate';
  exception
    when insufficient_privilege then null;
  end;

  -- A recruiter cannot create an entry owned by someone else.
  begin
    insert into public.recruiter_shortlist (recruiter_id, candidate_handle)
    values ('66666666-6666-6666-6666-666666666666', 'phase6-c');
    raise exception 'RLS allowed an entry for another recruiter';
  exception
    when insufficient_privilege then null;
  end;

  if (select count(*) from public.recruiter_shortlist) <> 1 then
    raise exception 'recruiter A should see exactly one shortlist entry';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 3. Recruiter B cannot see or touch recruiter A's shortlist
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '66666666-6666-6666-6666-666666666666', true);

do $$
declare
  v_affected integer;
begin
  if (select count(*) from public.recruiter_shortlist) <> 0 then
    raise exception 'RLS exposed another recruiter''s shortlist';
  end if;

  update public.recruiter_shortlist
  set note = 'hijacked'
  where candidate_handle = 'phase6-c';
  get diagnostics v_affected = row_count;

  if v_affected <> 0 then
    raise exception 'recruiter B updated another recruiter''s note';
  end if;

  delete from public.recruiter_shortlist where candidate_handle = 'phase6-c';
  get diagnostics v_affected = row_count;

  if v_affected <> 0 then
    raise exception 'recruiter B deleted another recruiter''s entry';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 4. The shortlisted candidate never sees the entry
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '77777777-7777-7777-7777-777777777777', true);

do $$
begin
  if (select count(*) from public.recruiter_shortlist) <> 0 then
    raise exception 'a candidate could read a shortlist entry about themself';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 5. Anonymous access is closed
-- ---------------------------------------------------------------------------
set local role anon;

do $$
begin
  begin
    perform count(*) from public.recruiter_shortlist;
    raise exception 'anon could read public.recruiter_shortlist';
  exception
    when insufficient_privilege then null;
  end;

  begin
    insert into public.recruiter_shortlist (recruiter_id, candidate_handle)
    values ('55555555-5555-5555-5555-555555555555', 'phase6-c');
    raise exception 'anon could insert into public.recruiter_shortlist';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 6. New public_profiles columns
-- ---------------------------------------------------------------------------
set local role anon;

do $$
declare
  v_level public.experience_level;
  v_modes text[];
  v_score integer;
begin
  select experience_level, work_modes, evidence_score
  into v_level, v_modes, v_score
  from public.public_profiles
  where handle = 'phase6-c';

  if v_level is distinct from 'entry'::public.experience_level then
    raise exception 'public_profiles did not expose experience_level (got %)', v_level;
  end if;

  if v_modes is distinct from array['remote', 'hybrid']::text[] then
    raise exception 'public_profiles did not expose work_modes (got %)', v_modes;
  end if;

  if v_score <> 5 then
    raise exception 'evidence_score should be 5 (2 projects + 2 skills + 1 task), got %', v_score;
  end if;

  if not exists (
    select 1
    from public.public_profiles
    where handle = 'phase6-c'
      and project_count = 2
      and skill_count = 2
      and task_count = 1
  ) then
    raise exception 'public_profiles did not expose the evidence counts';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 7. Unpublishing hides the profile but keeps the recruiter's private entry
-- ---------------------------------------------------------------------------
update public.profiles set is_public = false where id = '77777777-7777-7777-7777-777777777777';

set local role anon;

do $$
begin
  if exists (select 1 from public.public_profiles where handle = 'phase6-c') then
    raise exception 'public_profiles still exposed an unpublished profile';
  end if;
end
$$;

reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '55555555-5555-5555-5555-555555555555', true);

do $$
begin
  if (select count(*) from public.recruiter_shortlist where candidate_handle = 'phase6-c') <> 1 then
    raise exception 'the recruiter lost their entry when the candidate unpublished';
  end if;

  -- The recruiter can still remove the entry after the candidate is private.
  delete from public.recruiter_shortlist where candidate_handle = 'phase6-c';

  if exists (select 1 from public.recruiter_shortlist) then
    raise exception 'the recruiter could not remove their shortlist entry';
  end if;
end
$$;

reset role;

rollback;
