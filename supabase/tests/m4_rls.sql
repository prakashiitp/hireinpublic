-- M4 RLS, ACL and public-view verification
--
-- Run this manually as the `postgres` role in a dedicated development database
-- AFTER applying M1 through M4 in order. Like the M2 verification script, it is
-- transactional and ends with ROLLBACK. It creates temporary auth.users rows
-- (and their trigger-created profiles), exercises the Phase 2 tables and public
-- views as the real `anon` and `authenticated` roles, and rolls the data back.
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

  if not has_language_privilege('anon', 'plpgsql', 'USAGE')
     or not has_language_privilege('authenticated', 'plpgsql', 'USAGE') then
    raise exception 'Client roles cannot run plpgsql DO blocks';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 1. Fixtures (created as postgres so all product tables can be seeded)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data)
values
  (
    '11111111-1111-1111-1111-111111111111',
    'phase2-a@example.test',
    jsonb_build_object(
      'full_name', 'Phase Two A',
      'user_name', 'phase2-a',
      'avatar_url', 'https://example.test/a.png'
    )
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    'phase2-b@example.test',
    jsonb_build_object('full_name', 'Phase Two B', 'user_name', 'phase2-b')
  );

update public.profiles
set
  handle = 'phase2-a',
  display_name = 'Phase Two A',
  role_selected_at = now(),
  headline = 'Backend learner',
  bio = 'Public bio',
  location = 'Remote',
  website_url = 'https://example.test/a',
  primary_track = 'software'::public.career_track,
  availability = 'open_to_opportunities'::public.availability_status,
  is_public = true,
  target_roles = array['backend_engineering', 'cloud_devops'],
  interests = array['distributed systems', 'developer tooling'],
  onboarding_completed_at = now()
where id = '11111111-1111-1111-1111-111111111111';

update public.profiles
set
  handle = 'phase2-b',
  display_name = 'Phase Two B',
  role_selected_at = now(),
  is_public = false,
  target_roles = array['data_engineering'],
  interests = array['postgres']
where id = '22222222-2222-2222-2222-222222222222';

insert into public.projects (
  id,
  profile_id,
  title,
  summary,
  repository_url,
  demo_url,
  video_url,
  status,
  is_public
)
values
  (
    'aaaaaaaa-0000-0000-0000-000000000001',
    '11111111-1111-1111-1111-111111111111',
    'Public project',
    'Visible project summary',
    'https://example.test/repo-a',
    null,
    'https://example.test/video-a',
    'done'::public.project_status,
    true
  ),
  (
    'aaaaaaaa-0000-0000-0000-000000000002',
    '11111111-1111-1111-1111-111111111111',
    'Private project',
    'Hidden project summary',
    null,
    null,
    null,
    'in_progress'::public.project_status,
    false
  ),
  (
    'bbbbbbbb-0000-0000-0000-000000000001',
    '22222222-2222-2222-2222-222222222222',
    'Other public project',
    'Project on a private profile',
    null,
    null,
    null,
    'planned'::public.project_status,
    true
  );

insert into public.skills (id, profile_id, name, is_public)
values (
  'bbbbbbbb-2222-0000-0000-000000000001',
  '22222222-2222-2222-2222-222222222222',
  'Other profile skill',
  true
);

insert into public.achievements (id, profile_id, title, is_public)
values (
  'bbbbbbbb-1111-0000-0000-000000000001',
  '22222222-2222-2222-2222-222222222222',
  'Other profile achievement',
  true
);

-- ---------------------------------------------------------------------------
-- 2. Authenticated owner writes and ownership rules
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);

do $$
declare
  v_public_skill uuid;
  v_private_skill uuid;
  v_public_achievement uuid;
  v_private_achievement uuid;
  v_created_at timestamptz;
  v_updated_at timestamptz;
begin
  insert into public.skills (profile_id, name, is_public)
  values ('11111111-1111-1111-1111-111111111111', 'PostgreSQL', true)
  returning id into v_public_skill;

  insert into public.skills (profile_id, name, is_public)
  values ('11111111-1111-1111-1111-111111111111', 'Private Skill', false)
  returning id into v_private_skill;

  insert into public.achievements (
    profile_id,
    title,
    issuer,
    issued_on,
    description,
    url,
    is_public
  )
  values (
    '11111111-1111-1111-1111-111111111111',
    'Public award',
    'Example Org',
    date '2024-01-01',
    'Public achievement',
    'https://example.test/award',
    true
  )
  returning id into v_public_achievement;

  insert into public.achievements (profile_id, title, is_public)
  values ('11111111-1111-1111-1111-111111111111', 'Private award', false)
  returning id into v_private_achievement;

  insert into public.skill_evidence (skill_id, project_id)
  values (v_public_skill, 'aaaaaaaa-0000-0000-0000-000000000001');

  insert into public.skill_evidence (skill_id, project_id)
  values (v_public_skill, 'aaaaaaaa-0000-0000-0000-000000000002');

  insert into public.skill_evidence (skill_id, achievement_id)
  values (v_public_skill, v_public_achievement);

  insert into public.skill_evidence (skill_id, project_id)
  values (v_private_skill, 'aaaaaaaa-0000-0000-0000-000000000001');

  if (select count(*) from public.skills where profile_id = '11111111-1111-1111-1111-111111111111') <> 2 then
    raise exception 'owner should see exactly two skills';
  end if;

  if (select count(*) from public.achievements where profile_id = '11111111-1111-1111-1111-111111111111') <> 2 then
    raise exception 'owner should see exactly two achievements';
  end if;

  if (select count(*) from public.skill_evidence where skill_id = v_public_skill) <> 3 then
    raise exception 'public skill should have three evidence links';
  end if;

  select created_at, updated_at into v_created_at, v_updated_at
  from public.skills
  where id = v_public_skill;

  update public.skills set name = 'PostgreSQL 18' where id = v_public_skill;

  if (select name from public.skills where id = v_public_skill) <> 'PostgreSQL 18' then
    raise exception 'owner could not update a skill name';
  end if;

  if (select updated_at from public.skills where id = v_public_skill) < v_created_at then
    raise exception 'skills updated_at regressed';
  end if;

  -- A skill cannot be reassigned to another profile (column privilege).
  begin
    update public.skills
    set profile_id = '22222222-2222-2222-2222-222222222222'
    where id = v_public_skill;
    raise exception 'cross-profile skill update was allowed';
  exception
    when insufficient_privilege then null;
  end;

  -- `source` is server-owned, not client-writable.
  begin
    insert into public.skills (profile_id, name, source, is_public)
    values ('11111111-1111-1111-1111-111111111111', 'Source Skill', 'verified', true);
    raise exception 'client could write skills.source';
  exception
    when insufficient_privilege then null;
  end;

  -- Evidence cannot point at another profile's project.
  begin
    insert into public.skill_evidence (skill_id, project_id)
    values (v_public_skill, 'bbbbbbbb-0000-0000-0000-000000000001');
    raise exception 'cross-profile evidence link was allowed';
  exception
    when check_violation then null;
  end;

  -- Exactly one target per evidence row.
  begin
    insert into public.skill_evidence (skill_id, project_id, achievement_id)
    values (v_public_skill, 'aaaaaaaa-0000-0000-0000-000000000001', v_public_achievement);
    raise exception 'two-target evidence link was allowed';
  exception
    when check_violation then null;
  end;

  -- RLS hides other profiles' rows.
  if (select count(*) from public.skills where profile_id = '22222222-2222-2222-2222-222222222222') <> 0 then
    raise exception 'RLS exposed another profile''s skills';
  end if;

  begin
    insert into public.skills (profile_id, name, is_public)
    values ('22222222-2222-2222-2222-222222222222', 'Stolen skill', true);
    raise exception 'RLS allowed a skill insert for another profile';
  exception
    when insufficient_privilege then null;
  end;

  -- Keep references alive to avoid "unused variable" assumptions in stricter linters.
  perform v_private_achievement, v_updated_at;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 3. Anonymous public view reads
-- ---------------------------------------------------------------------------
set local role anon;

do $$
declare
  v_roles text[];
  v_interests text[];
begin
  select target_roles, interests into v_roles, v_interests
  from public.public_profiles
  where handle = 'phase2-a';

  if v_roles is null
     or v_roles <> array['backend_engineering', 'cloud_devops']::text[] then
    raise exception 'public_profiles target_roles mismatch: %', v_roles;
  end if;

  if v_interests is null
     or v_interests <> array['distributed systems', 'developer tooling']::text[] then
    raise exception 'public_profiles interests mismatch: %', v_interests;
  end if;

  if (select count(*) from public.public_profiles where handle = 'phase2-b') <> 0 then
    raise exception 'public_profiles exposed a private profile';
  end if;

  if (select count(*) from public.public_projects where handle = 'phase2-a') <> 1 then
    raise exception 'public_projects should expose only the published project';
  end if;

  if (
    select video_url from public.public_projects
    where id = 'aaaaaaaa-0000-0000-0000-000000000001'
  ) <> 'https://example.test/video-a' then
    raise exception 'public_projects did not expose video_url';
  end if;

  if (select count(*) from public.public_skills where handle = 'phase2-a') <> 1 then
    raise exception 'public_skills should expose only the public skill';
  end if;

  if exists (
    select 1 from public.public_skills
    where handle = 'phase2-a' and name = 'Private Skill'
  ) then
    raise exception 'public_skills exposed a private skill';
  end if;

  if (select count(*) from public.public_achievements where handle = 'phase2-a') <> 1 then
    raise exception 'public_achievements should expose only the public achievement';
  end if;

  -- Public skill evidence: public project + public achievement only.
  if (select count(*) from public.public_skill_evidence where skill_name = 'PostgreSQL 18') <> 2 then
    raise exception 'public_skill_evidence should contain exactly two public links';
  end if;

  if exists (
    select 1 from public.public_skill_evidence
    where skill_name = 'Private Skill'
  ) then
    raise exception 'public_skill_evidence exposed a private skill';
  end if;

  if exists (
    select 1 from public.public_skill_evidence
    where project_id = 'aaaaaaaa-0000-0000-0000-000000000002'
  ) then
    raise exception 'public_skill_evidence exposed a private project';
  end if;

  -- Base evidence tables stay unreadable to anon.
  begin
    perform count(*) from public.skills;
    raise exception 'anon could read public.skills';
  exception
    when insufficient_privilege then null;
  end;

  begin
    perform count(*) from public.achievements;
    raise exception 'anon could read public.achievements';
  exception
    when insufficient_privilege then null;
  end;

  begin
    perform count(*) from public.skill_evidence;
    raise exception 'anon could read public.skill_evidence';
  exception
    when insufficient_privilege then null;
  end;

  -- Public views are read-only.
  begin
    insert into public.public_skills (id, handle, name, source, created_at, updated_at)
    values (
      gen_random_uuid(),
      'phase2-a',
      'Anon skill',
      'self_reported',
      now(),
      now()
    );
    raise exception 'anon could write public_skills';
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
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);

do $$
begin
  if (select count(*) from public.public_profiles where handle = 'phase2-a') <> 1 then
    raise exception 'authenticated could not read its published public profile';
  end if;

  -- The public projection stays public-only even for the owner.
  if (select count(*) from public.public_skills where handle = 'phase2-a') <> 1 then
    raise exception 'authenticated public_skills should still exclude private skills';
  end if;

  if (select count(*) from public.public_achievements where handle = 'phase2-a') <> 1 then
    raise exception 'authenticated public_achievements should still exclude private rows';
  end if;
end
$$;

reset role;

rollback;
