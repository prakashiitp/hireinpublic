-- M7 meeting consent, RLS, ACL and projection verification
--
-- Run this manually as the `postgres` role in a dedicated development database
-- AFTER applying M1 through M7 in order. Like the M2/M4/M5/M6 verification
-- scripts, it is transactional and ends with ROLLBACK. It creates temporary
-- auth.users rows (and their trigger-created profiles), exercises the meeting
-- lifecycle as both parties, an unrelated recruiter and anon, and rolls the
-- data back.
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

  if not has_schema_privilege('authenticated', 'public', 'USAGE') then
    raise exception 'authenticated lacks USAGE on schema public';
  end if;

  if not has_function_privilege('authenticated', 'auth.uid()', 'EXECUTE') then
    raise exception 'authenticated cannot call auth.uid()';
  end if;

  if not has_type_privilege('authenticated', 'public.meeting_status', 'USAGE') then
    raise exception 'authenticated lacks USAGE on public.meeting_status';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 1. Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data)
values
  (
    '88888888-8888-8888-8888-888888888888',
    'phase7-recruiter@example.test',
    jsonb_build_object('full_name', 'Phase Seven Recruiter', 'user_name', 'phase7-r')
  ),
  (
    '99999999-9999-9999-9999-999999999999',
    'phase7-candidate@example.test',
    jsonb_build_object('full_name', 'Phase Seven Candidate', 'user_name', 'phase7-c')
  ),
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'phase7-other@example.test',
    jsonb_build_object('full_name', 'Phase Seven Other', 'user_name', 'phase7-o')
  ),
  (
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    'phase7-private@example.test',
    jsonb_build_object('full_name', 'Phase Seven Private', 'user_name', 'phase7-p')
  );

update public.profiles
set
  handle = 'phase7-r',
  display_name = 'Phase Seven Recruiter',
  role = 'recruiter'::public.user_role,
  role_selected_at = now(),
  is_public = false,
  onboarding_completed_at = now()
where id = '88888888-8888-8888-8888-888888888888';

update public.profiles
set
  handle = 'phase7-c',
  display_name = 'Phase Seven Candidate',
  role_selected_at = now(),
  is_public = true,
  onboarding_completed_at = now()
where id = '99999999-9999-9999-9999-999999999999';

update public.profiles
set
  handle = 'phase7-o',
  display_name = 'Phase Seven Other',
  role_selected_at = now(),
  is_public = false,
  onboarding_completed_at = now()
where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

update public.profiles
set
  handle = 'phase7-p',
  display_name = 'Phase Seven Private',
  role_selected_at = now(),
  is_public = false,
  onboarding_completed_at = now()
where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

-- ---------------------------------------------------------------------------
-- 2. A recruiter proposes; nothing is confirmed yet
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '88888888-8888-8888-8888-888888888888', true);

do $$
declare
  v_id uuid;
  v_status public.meeting_status;
  v_responded timestamptz;
  v_next timestamptz := date_trunc('second', now()) + interval '3 days';
begin
  insert into public.meetings (
    recruiter_id, candidate_handle, title, agenda, starts_at, duration_minutes
  )
  values (
    '88888888-8888-8888-8888-888888888888',
    'phase7-c',
    'Intro chat about the work log',
    'Walk through the public projects.',
    v_next,
    30
  )
  returning id, status, responded_at into v_id, v_status, v_responded;

  if v_status <> 'proposed'::public.meeting_status then
    raise exception 'a new meeting should be proposed, got %', v_status;
  end if;

  if v_responded is not null then
    raise exception 'a proposed meeting must not have responded_at';
  end if;

  -- A proposal is not confirmed anywhere.
  if exists (select 1 from public.meetings where id = v_id and responded_at is not null) then
    raise exception 'a proposal carried a confirmation';
  end if;

  -- Past times are refused.
  begin
    insert into public.meetings (recruiter_id, candidate_handle, title, starts_at, duration_minutes)
    values (
      '88888888-8888-8888-8888-888888888888', 'phase7-c', 'Past meeting',
      now() - interval '1 hour', 30
    );
    raise exception 'a past time was accepted';
  exception
    when check_violation then null;
  end;

  -- Times beyond a year are refused.
  begin
    insert into public.meetings (recruiter_id, candidate_handle, title, starts_at, duration_minutes)
    values (
      '88888888-8888-8888-8888-888888888888', 'phase7-c', 'Far future',
      now() + interval '400 days', 30
    );
    raise exception 'a time beyond a year was accepted';
  exception
    when check_violation then null;
  end;

  -- Bad durations are refused.
  begin
    insert into public.meetings (recruiter_id, candidate_handle, title, starts_at, duration_minutes)
    values (
      '88888888-8888-8888-8888-888888888888', 'phase7-c', 'Odd duration',
      v_next + interval '1 hour', 37
    );
    raise exception 'a non-quarter-hour duration was accepted';
  exception
    when check_violation then null;
  end;

  -- Non-https meeting links are refused.
  begin
    insert into public.meetings (
      recruiter_id, candidate_handle, title, starts_at, duration_minutes, location_url
    )
    values (
      '88888888-8888-8888-8888-888888888888', 'phase7-c', 'Bad link',
      v_next + interval '2 hours', 30, 'http://meet.example.test/room'
    );
    raise exception 'a non-https meeting link was accepted';
  exception
    when check_violation then null;
  end;

  -- A private profile is not accepting requests.
  begin
    insert into public.meetings (recruiter_id, candidate_handle, title, starts_at, duration_minutes)
    values (
      '88888888-8888-8888-8888-888888888888', 'phase7-p', 'Private person',
      v_next + interval '3 hours', 30
    );
    raise exception 'a private profile accepted a meeting request';
  exception
    when check_violation then null;
  end;

  -- Unknown handles are refused.
  begin
    insert into public.meetings (recruiter_id, candidate_handle, title, starts_at, duration_minutes)
    values (
      '88888888-8888-8888-8888-888888888888', 'phase7-nobody', 'Unknown',
      v_next + interval '4 hours', 30
    );
    raise exception 'an unknown handle accepted a meeting request';
  exception
    when foreign_key_violation then null;
  end;

  -- The recruiter cannot request a meeting with themself.
  begin
    insert into public.meetings (recruiter_id, candidate_handle, title, starts_at, duration_minutes)
    values (
      '88888888-8888-8888-8888-888888888888', 'phase7-r', 'Me',
      v_next + interval '5 hours', 30
    );
    raise exception 'a self meeting was accepted';
  exception
    when check_violation then null;
  end;

  -- Server-owned columns are not client-writable on insert.
  begin
    insert into public.meetings (
      recruiter_id, candidate_handle, title, starts_at, duration_minutes, status
    )
    values (
      '88888888-8888-8888-8888-888888888888', 'phase7-c', 'Instant yes',
      v_next + interval '6 hours', 30, 'accepted'::public.meeting_status
    );
    raise exception 'a client could insert an accepted meeting';
  exception
    when insufficient_privilege then null;
  end;

  -- The same open slot cannot be duplicated.
  begin
    insert into public.meetings (recruiter_id, candidate_handle, title, starts_at, duration_minutes)
    values (
      '88888888-8888-8888-8888-888888888888', 'phase7-c', 'Duplicate', v_next, 30
    );
    raise exception 'a duplicate open slot was accepted';
  exception
    when unique_violation then null;
  end;

  -- The recruiter cannot accept on the candidate's behalf.
  begin
    update public.meetings
    set status = 'accepted'::public.meeting_status
    where id = v_id;
    raise exception 'the recruiter could confirm a meeting';
  exception
    when insufficient_privilege then null;
  end;

  -- Rescheduling keeps it proposed and clears any response.
  update public.meetings
  set starts_at = v_next + interval '1 day'
  where id = v_id;

  if (select status from public.meetings where id = v_id) <> 'proposed'::public.meeting_status then
    raise exception 'rescheduling changed the status to %',
      (select status from public.meetings where id = v_id);
  end if;

  if (select responded_at from public.meetings where id = v_id) is not null then
    raise exception 'rescheduling set responded_at';
  end if;

  if (select count(*) from public.meetings) <> 1 then
    raise exception 'the recruiter should see exactly one meeting';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 3. The candidate accepts; only then is it confirmed
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);

do $$
declare
  v_id uuid;
begin
  select id into v_id from public.meetings limit 1;

  if v_id is null then
    raise exception 'the candidate could not see the request';
  end if;

  -- The candidate cannot edit the recruiter's details.
  begin
    update public.meetings set title = 'Candidate rewrote this' where id = v_id;
    raise exception 'the candidate edited the meeting title';
  exception
    when insufficient_privilege then null;
  end;

  -- The candidate cannot decline straight from accepted later; accepting first
  -- is the normal path.
  update public.meetings
  set status = 'accepted'::public.meeting_status
  where id = v_id;

  if (select status from public.meetings where id = v_id) <> 'accepted'::public.meeting_status then
    raise exception 'the candidate could not accept';
  end if;

  if (select responded_at from public.meetings where id = v_id) is null then
    raise exception 'accepting did not stamp responded_at';
  end if;

  -- An accepted meeting cannot be declined after the fact; only cancelled.
  begin
    update public.meetings set status = 'declined'::public.meeting_status where id = v_id;
    raise exception 'an accepted meeting was declined after the fact';
  exception
    when check_violation then null;
  end;

  if (select status from public.meetings where id = v_id) <> 'accepted'::public.meeting_status then
    raise exception 'the rejected decline still changed the status';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 4. An unrelated recruiter sees nothing and can touch nothing
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', true);

do $$
declare
  v_affected integer;
  v_id uuid;
begin
  select id into v_id from public.meetings limit 1;

  if (select count(*) from public.meetings) <> 0 then
    raise exception 'RLS exposed a meeting to an unrelated user';
  end if;

  update public.meetings set status = 'cancelled'::public.meeting_status where id = v_id;
  get diagnostics v_affected = row_count;

  if v_affected <> 0 then
    raise exception 'an unrelated user updated a meeting';
  end if;

  if exists (select 1 from public.meeting_participants) then
    raise exception 'an unrelated user saw meeting participants';
  end if;

  -- They cannot create a meeting owned by someone else.
  begin
    insert into public.meetings (recruiter_id, candidate_handle, title, starts_at, duration_minutes)
    values (
      '88888888-8888-8888-8888-888888888888', 'phase7-c', 'Forged',
      now() + interval '10 days', 30
    );
    raise exception 'an unrelated user created a meeting for someone else';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 5. Participants see only the counterparty's minimal identity
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);

do $$
declare
  v_name text;
begin
  select display_name into v_name
  from public.meeting_participants
  where id = '88888888-8888-8888-8888-888888888888';

  if v_name is distinct from 'Phase Seven Recruiter' then
    raise exception 'the candidate could not see the recruiter name (got %)', v_name;
  end if;

  if exists (
    select 1 from public.meeting_participants where id = '99999999-9999-9999-9999-999999999999'
  ) then
    raise exception 'the projection exposed the caller themself';
  end if;

  if (select count(*) from public.meeting_participants) <> 1 then
    raise exception 'the projection returned % rows, expected 1',
      (select count(*) from public.meeting_participants);
  end if;
end
$$;

reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '88888888-8888-8888-8888-888888888888', true);

do $$
begin
  if (
    select display_name from public.meeting_participants
    where handle = 'phase7-c'
  ) is distinct from 'Phase Seven Candidate' then
    raise exception 'the recruiter could not see the candidate name';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 6. Editing an accepted meeting demands fresh consent
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '88888888-8888-8888-8888-888888888888', true);

do $$
declare
  v_id uuid;
begin
  select id into v_id from public.meetings limit 1;

  -- Moving an accepted meeting without re-proposing is refused.
  begin
    update public.meetings
    set starts_at = starts_at + interval '2 hours'
    where id = v_id;
    raise exception 'an accepted meeting was moved without a new request';
  exception
    when check_violation then null;
  end;

  -- Re-proposing is allowed and clears the old confirmation.
  update public.meetings
  set
    starts_at = starts_at + interval '2 hours',
    status = 'proposed'::public.meeting_status
  where id = v_id;

  if (select status from public.meetings where id = v_id) <> 'proposed'::public.meeting_status then
    raise exception 're-proposing did not reset the status';
  end if;

  if (select responded_at from public.meetings where id = v_id) is not null then
    raise exception 're-proposing kept the old confirmation timestamp';
  end if;

  -- Changing nothing is not a new request.
  begin
    update public.meetings set title = title where id = v_id;
    raise exception 'a no-op update was treated as a new request';
  exception
    when check_violation then null;
  end;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 7. Cancelling is a status change, never a delete
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);

do $$
declare
  v_id uuid;
begin
  select id into v_id from public.meetings limit 1;

  update public.meetings
  set status = 'cancelled'::public.meeting_status
  where id = v_id;

  if (select status from public.meetings where id = v_id) <> 'cancelled'::public.meeting_status then
    raise exception 'the candidate could not cancel';
  end if;

  if (select responded_at from public.meetings where id = v_id) is not null then
    raise exception 'cancelling kept responded_at';
  end if;

  -- Nobody can delete a meeting.
  begin
    delete from public.meetings where id = v_id;
    raise exception 'a meeting was deleted';
  exception
    when insufficient_privilege then null;
  end;

  -- A closed meeting cannot be accepted after the fact.
  begin
    update public.meetings set status = 'accepted'::public.meeting_status where id = v_id;
    raise exception 'a cancelled meeting was accepted';
  exception
    when check_violation then null;
  end;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 8. A closed slot can be re-requested
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '88888888-8888-8888-8888-888888888888', true);

do $$
declare
  v_slot timestamptz;
begin
  select starts_at into v_slot from public.meetings limit 1;

  insert into public.meetings (recruiter_id, candidate_handle, title, starts_at, duration_minutes)
  values (
    '88888888-8888-8888-8888-888888888888', 'phase7-c', 'Second attempt', v_slot, 30
  );

  if (select count(*) from public.meetings) <> 2 then
    raise exception 'a closed slot could not be re-requested';
  end if;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 9. Anonymous access is closed
-- ---------------------------------------------------------------------------
set local role anon;

do $$
begin
  begin
    perform count(*) from public.meetings;
    raise exception 'anon could read public.meetings';
  exception
    when insufficient_privilege then null;
  end;

  begin
    perform count(*) from public.meeting_participants;
    raise exception 'anon could read public.meeting_participants';
  exception
    when insufficient_privilege then null;
  end;

  begin
    insert into public.meetings (recruiter_id, candidate_handle, title, starts_at, duration_minutes)
    values (
      '88888888-8888-8888-8888-888888888888', 'phase7-c', 'Anon',
      now() + interval '20 days', 30
    );
    raise exception 'anon could insert a meeting';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

reset role;

rollback;
