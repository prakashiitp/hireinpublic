-- M2 RLS and ACL verification
--
-- Run this manually in the Supabase SQL Editor as the `postgres` role against
-- the hosted development project AFTER applying
-- supabase/migrations/20261021120000_candidate_profile.sql.
--
-- The script is transactional and ends with ROLLBACK. It creates temporary
-- auth.users rows (and their trigger-created profiles), exercises the policies
-- as the real `anon` and `authenticated` roles, and rolls the data back.
--
-- ROLLBACK SAFETY: the final ROLLBACK only runs if every preceding statement
-- succeeds. An uncaught assertion aborts the transaction and skips it. Run this
-- only in a dedicated hosted development database/session. After any failure,
-- run `ROLLBACK;` manually before retrying, and never run this script against
-- production.
--
-- Do not use this as an application helper. Each assertion is a top-level role
-- switch plus a DO block; there are no helper functions or EXECUTE grants in
-- this file.

begin;

-- ---------------------------------------------------------------------------
-- 0. Environment guard: fail with a clear message if the roles or helper
--    functions are not the ones the application expects.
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

  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'auth'
      and p.proname = 'uid'
      and (
        p.prosrc like '%request.jwt.claim.sub%'
        or p.prosrc like '%request.jwt.claims%'
      )
  ) then
    raise exception 'auth.uid() does not read request.jwt claims';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 1. Static structure and ACL assertions
-- ---------------------------------------------------------------------------
do $$
declare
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
  if not (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass) then
    raise exception 'RLS is disabled on public.profiles';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.reserved_handles'::regclass) then
    raise exception 'RLS is disabled on public.reserved_handles';
  end if;

  if (select relforcerowsecurity from pg_class where oid = 'public.reserved_handles'::regclass) then
    raise exception 'public.reserved_handles has FORCE ROW LEVEL SECURITY enabled';
  end if;

  if (select relowner from pg_class where oid = 'public.public_profiles'::regclass)
     <> (select relowner from pg_class where oid = 'public.profiles'::regclass) then
    raise exception 'public_profiles owner is not the public.profiles owner';
  end if;

  if (select relforcerowsecurity from pg_class where oid = 'public.profiles'::regclass) then
    raise exception 'public.profiles has FORCE ROW LEVEL SECURITY enabled';
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_handle_format'
  ) then
    raise exception 'profiles_handle_format is missing';
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_text_limits'
  ) then
    raise exception 'profiles_text_limits is missing';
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
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_publishable'
  ) then
    raise exception 'profiles_publishable is missing';
  end if;

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.profiles'::regclass
      and tgname = 'profiles_enforce_reserved_handle'
      and not tgisinternal
  ) then
    raise exception 'reserved-handle trigger is missing';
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

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.profiles'::regclass
      and tgname = 'profiles_sync_published_at'
      and not tgisinternal
  ) then
    raise exception 'published_at trigger is missing';
  end if;

  if not exists (select 1 from public.reserved_handles) then
    raise exception 'reserved_handles is empty';
  end if;

  if exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'reserved_handles'
  ) then
    raise exception 'reserved_handles must not have client policies';
  end if;

  if coalesce(
    (select 'security_invoker=true' = any(reloptions)
     from pg_class
     where oid = 'public.public_profiles'::regclass),
    false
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

  if not has_table_privilege('anon', 'public.public_profiles', 'SELECT')
     or not has_table_privilege('authenticated', 'public.public_profiles', 'SELECT') then
    raise exception 'public_profiles is not readable by client roles';
  end if;

  if not has_type_privilege('anon', 'public.career_track', 'USAGE')
     or not has_type_privilege('anon', 'public.availability_status', 'USAGE')
     or not has_type_privilege('authenticated', 'public.career_track', 'USAGE')
     or not has_type_privilege('authenticated', 'public.availability_status', 'USAGE') then
    raise exception 'Client roles lack USAGE on the profile enum types';
  end if;

  if has_table_privilege('anon', 'public.public_profiles', 'INSERT')
     or has_table_privilege('anon', 'public.public_profiles', 'UPDATE')
     or has_table_privilege('anon', 'public.public_profiles', 'DELETE')
     or has_table_privilege('authenticated', 'public.public_profiles', 'INSERT')
     or has_table_privilege('authenticated', 'public.public_profiles', 'UPDATE')
     or has_table_privilege('authenticated', 'public.public_profiles', 'DELETE') then
    raise exception 'public_profiles has write privileges';
  end if;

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

-- Capture any pre-existing public rows so the visibility totals below do not
-- assume an empty development database.
do $$
declare
  v_count integer;
begin
  select count(*) into v_count from public.public_profiles;
  perform set_config('test.public_baseline', v_count::text, true);
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Anonymous context: no base table, no user identity, no private columns,
--    no writes, no reserved-handle table.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

do $$
begin
  if current_user <> 'anon' then
    raise exception 'anon block ran as %', current_user;
  end if;

  begin
    if auth.uid() is not null then
      raise exception 'auth.uid() returned a user for anon';
    end if;
  exception when insufficient_privilege then
    -- Anon may or may not have EXECUTE on auth.uid(); either way it must never
    -- return a user. The anon claims above contain no subject.
    null;
  end;

  begin
    perform count(*) from public.profiles;
    raise exception 'anon can read public.profiles';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform count(*) from public.reserved_handles;
    raise exception 'anon can read public.reserved_handles';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform role from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.role';
  exception when undefined_column then
    null;
  end;

  begin
    perform is_public from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.is_public';
  exception when undefined_column then
    null;
  end;

  begin
    perform id from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.id';
  exception when undefined_column then
    null;
  end;

  begin
    perform avatar_url from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.avatar_url';
  exception when undefined_column then
    null;
  end;

  begin
    perform github_username from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.github_username';
  exception when undefined_column then
    null;
  end;

  begin
    perform created_at from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.created_at';
  exception when undefined_column then
    null;
  end;

  begin
    perform updated_at from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.updated_at';
  exception when undefined_column then
    null;
  end;

  begin
    update public.public_profiles set display_name = display_name;
    raise exception 'anon can update public_profiles';
  exception when insufficient_privilege or object_not_in_prerequisite_state then
    null;
  end;

  begin
    insert into public.public_profiles (handle, display_name)
    values ('anon-write', 'Anon');
    raise exception 'anon can insert into public_profiles';
  exception when insufficient_privilege or object_not_in_prerequisite_state then
    null;
  end;

  begin
    delete from public.public_profiles;
    raise exception 'anon can delete from public_profiles';
  exception when insufficient_privilege or object_not_in_prerequisite_state then
    null;
  end;

  begin
    insert into public.profiles (id, display_name)
    values (gen_random_uuid(), 'Anon');
    raise exception 'anon can insert into public.profiles';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.profiles set display_name = display_name;
    raise exception 'anon can update public.profiles';
  exception when insufficient_privilege then
    null;
  end;

  begin
    delete from public.profiles;
    raise exception 'anon can delete from public.profiles';
  exception when insufficient_privilege then
    null;
  end;
end
$$;

reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{}', true);

-- ---------------------------------------------------------------------------
-- 3. Create two temporary auth users. The signup trigger must create one
--    profile per user; no test helper function is used.
-- ---------------------------------------------------------------------------
do $$
declare
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
begin
  insert into auth.users (
    id,
    aud,
    role,
    email,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  values
    (
      v_user_a,
      'authenticated',
      'authenticated',
      v_user_a::text || '@example.test',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Test User A"}'::jsonb,
      now(),
      now()
    ),
    (
      v_user_b,
      'authenticated',
      'authenticated',
      v_user_b::text || '@example.test',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Test User B"}'::jsonb,
      now(),
      now()
    );

  if not exists (select 1 from public.profiles where id = v_user_a) then
    raise exception 'signup trigger did not create profile A';
  end if;

  if not exists (select 1 from public.profiles where id = v_user_b) then
    raise exception 'signup trigger did not create profile B';
  end if;

  perform set_config('test.user_a', v_user_a::text, true);
  perform set_config('test.user_b', v_user_b::text, true);
  perform set_config(
    'test.handle_a',
    't-a-' || substr(v_user_a::text, 1, 8),
    true
  );
  perform set_config(
    'test.handle_b',
    't-b-' || substr(v_user_b::text, 1, 8),
    true
  );

  update public.profiles
  set handle = current_setting('test.handle_b'),
      display_name = 'Test User B'
  where id = v_user_b;
end
$$;

-- 3b. Signup-trigger edge cases: overlong name, empty full_name fallback, and
--     no usable name at all. These must create profiles without aborting auth.
do $$
declare
  v_user_c uuid := gen_random_uuid();
  v_user_d uuid := gen_random_uuid();
  v_user_e uuid := gen_random_uuid();
  v_user_f uuid := gen_random_uuid();
  v_user_g uuid := gen_random_uuid();
  v_display text;
begin
  insert into auth.users (
    id,
    aud,
    role,
    email,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  values
    (
      v_user_c,
      'authenticated',
      'authenticated',
      v_user_c::text || '@example.test',
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', repeat('A', 81)),
      now(),
      now()
    ),
    (
      v_user_d,
      'authenticated',
      'authenticated',
      v_user_d::text || '@example.test',
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', '', 'user_name', 'fallback-user'),
      now(),
      now()
    ),
    (
      v_user_e,
      'authenticated',
      'authenticated',
      null,
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb,
      now(),
      now()
    ),
    (
      v_user_f,
      'authenticated',
      'authenticated',
      v_user_f::text || '@example.test',
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', U&'Ananya\202E\200B\0001'),
      now(),
      now()
    ),
    (
      v_user_g,
      'authenticated',
      'authenticated',
      v_user_g::text || '@example.test',
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', E'Ananya\r\nRao'),
      now(),
      now()
    );

  select display_name into v_display
  from public.profiles
  where id = v_user_c;

  if v_display is null or char_length(v_display) <> 80 then
    raise exception 'overlong signup name was not capped at 80 characters';
  end if;

  select display_name into v_display
  from public.profiles
  where id = v_user_d;

  if v_display is distinct from 'fallback-user' then
    raise exception 'empty full_name did not fall back to user_name (got %)', v_display;
  end if;

  select display_name into v_display
  from public.profiles
  where id = v_user_e;

  if v_display is not null then
    raise exception 'signup with no usable name should store a null display_name';
  end if;

  select display_name into v_display
  from public.profiles
  where id = v_user_f;

  if v_display is distinct from 'Ananya' then
    raise exception 'signup metadata forbidden characters were not sanitized (got %)', v_display;
  end if;

  select display_name into v_display
  from public.profiles
  where id = v_user_g;

  if v_display is distinct from 'Ananya Rao' then
    raise exception 'signup metadata line breaks were not normalized (got %)', v_display;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 4. Authenticated context as user A.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', current_setting('test.user_a'), true);
select set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', current_setting('test.user_a'),
    'role', 'authenticated'
  )::text,
  true
);

set local role authenticated;

do $$
declare
  expected uuid := current_setting('test.user_a')::uuid;
  other uuid := current_setting('test.user_b')::uuid;
  v_uid uuid;
  v_rows integer;
  v_published timestamptz;
  v_published_again timestamptz;
begin
  if current_user <> 'authenticated' then
    raise exception 'authenticated block ran as %', current_user;
  end if;

  v_uid := auth.uid();
  if v_uid is distinct from expected then
    raise exception 'auth.uid() returned %, expected %', v_uid, expected;
  end if;

  select count(*) into v_rows from public.profiles;
  if v_rows <> 1 then
    raise exception 'authenticated sees % profile rows, expected 1', v_rows;
  end if;

  if not exists (select 1 from public.profiles where id = expected) then
    raise exception 'authenticated cannot see own profile';
  end if;

  if exists (select 1 from public.profiles where id = other) then
    raise exception 'authenticated can see another user profile';
  end if;

  -- Publish via the same columns the editor uses.
  update public.profiles
  set handle = current_setting('test.handle_a'),
      display_name = 'Test User A',
      headline = 'Test headline',
      bio = 'Test bio',
      location = 'Test location',
      website_url = 'https://example.test/a',
      primary_track = 'software',
      availability = 'open_to_opportunities',
      is_public = true
  where id = expected;

  get diagnostics v_rows = row_count;
  if v_rows <> 1 then
    raise exception 'publish update changed % rows', v_rows;
  end if;

  select published_at into v_published
  from public.profiles
  where id = expected;

  if v_published is null then
    raise exception 'published_at was not set on publish';
  end if;

  -- Repeated update with visibility unchanged must not move published_at.
  update public.profiles
  set headline = 'Updated headline'
  where id = expected;

  select published_at into v_published_again
  from public.profiles
  where id = expected;

  if v_published_again is distinct from v_published then
    raise exception 'published_at changed on a normal update';
  end if;

  -- Unpublish clears it; republish sets it again.
  update public.profiles set is_public = false where id = expected;
  select published_at into v_published_again from public.profiles where id = expected;
  if v_published_again is not null then
    raise exception 'published_at was not cleared on unpublish';
  end if;

  update public.profiles set is_public = true where id = expected;
  select published_at into v_published_again from public.profiles where id = expected;
  if v_published_again is null then
    raise exception 'published_at was not set on republish';
  end if;

  -- Forbidden columns.
  begin
    update public.profiles set role = 'recruiter' where id = expected;
    raise exception 'authenticated can update role';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.profiles
    set avatar_url = 'https://example.test/avatar.png'
    where id = expected;
    raise exception 'authenticated can update avatar_url';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.profiles set github_username = 'test' where id = expected;
    raise exception 'authenticated can update github_username';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.profiles
    set published_at = '2000-01-01T00:00:00Z'
    where id = expected;
    raise exception 'authenticated can update published_at';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.profiles
    set created_at = '2000-01-01T00:00:00Z'
    where id = expected;
    raise exception 'authenticated can update created_at';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.profiles
    set updated_at = '2000-01-01T00:00:00Z'
    where id = expected;
    raise exception 'authenticated can update updated_at';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.profiles set id = gen_random_uuid() where id = expected;
    raise exception 'authenticated can update id';
  exception when insufficient_privilege then
    null;
  end;

  -- Inserting a row for another auth user is blocked by RLS.
  begin
    insert into public.profiles (id, display_name)
    values (other, 'Injected');
    raise exception 'authenticated can insert another user profile';
  exception when insufficient_privilege then
    null;
  end;

  -- Updating another user's row is filtered by RLS and must affect zero rows.
  update public.profiles
  set display_name = 'Hacked'
  where id = other;

  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'authenticated updated another user profile (% rows)', v_rows;
  end if;

  -- Authenticated has no DELETE grant at all.
  begin
    delete from public.profiles where id = other;
    raise exception 'authenticated can delete another user profile';
  exception when insufficient_privilege then
    null;
  end;

  -- Database contract for handles.
  begin
    update public.profiles set handle = 'Bad Handle!' where id = expected;
    raise exception 'invalid handle was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles set handle = 'test..profile' where id = expected;
    raise exception 'repeated handle separator was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles set handle = '12345' where id = expected;
    raise exception 'all-numeric handle was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles set handle = 'admin' where id = expected;
    raise exception 'reserved handle was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set handle = current_setting('test.handle_b')
    where id = expected;
    raise exception 'duplicate handle was accepted';
  exception when unique_violation then
    null;
  end;

  -- Database text contract for direct PostgREST writes.
  begin
    update public.profiles
    set display_name = U&'Ananya\202E'
    where id = expected;
    raise exception 'bidi display name was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set display_name = U&'Ananya\200B'
    where id = expected;
    raise exception 'zero-width display name was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set display_name = U&'Ananya\0001'
    where id = expected;
    raise exception 'control character in display name was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set display_name = E'Ananya\nRao'
    where id = expected;
    raise exception 'newline in display name was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set headline = E'line\nbreak'
    where id = expected;
    raise exception 'newline in headline was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set location = E'line\rbreak'
    where id = expected;
    raise exception 'carriage return in location was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set bio = U&'hello\200Bworld'
    where id = expected;
    raise exception 'zero-width bio was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set bio = U&'hello\202Eworld'
    where id = expected;
    raise exception 'bidi bio was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set bio = E'line\rbreak'
    where id = expected;
    raise exception 'carriage return in bio was accepted';
  exception when check_violation then
    null;
  end;

  -- Database URL contract: malformed and userinfo URLs must be rejected.
  begin
    update public.profiles
    set website_url = 'https://trusted.example@evil.example'
    where id = expected;
    raise exception 'userinfo website URL was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set website_url = 'https://user:pass@example.test'
    where id = expected;
    raise exception 'credential website URL was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set website_url = 'https://@evil.example'
    where id = expected;
    raise exception 'empty-userinfo website URL was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set website_url = 'https:///path'
    where id = expected;
    raise exception 'website URL with a missing authority was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set website_url = 'https://.'
    where id = expected;
    raise exception 'website URL with a separator-only host was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set website_url = 'https://example.test:abc'
    where id = expected;
    raise exception 'website URL with a non-numeric port was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set website_url = 'https://example.test:99999'
    where id = expected;
    raise exception 'website URL with an out-of-range port was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set is_public = true, handle = null
    where id = expected;
    raise exception 'publish without a handle was accepted';
  exception when check_violation then
    null;
  end;

  begin
    update public.profiles
    set is_public = true, display_name = '   '
    where id = expected;
    raise exception 'publish with a whitespace display name was accepted';
  exception when check_violation then
    null;
  end;
end
$$;

reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{}', true);

-- The cross-user UPDATE above must not have changed B.
do $$
declare
  v_display text;
begin
  select display_name into v_display
  from public.profiles
  where id = current_setting('test.user_b')::uuid;

  if v_display is distinct from 'Test User B' then
    raise exception 'cross-user UPDATE changed B (display_name=%)', v_display;
  end if;
end
$$;

-- Publishing must re-check the reserved table, not only handle changes.
-- Temporarily reserve B's existing private handle, then try to publish as B.
insert into public.reserved_handles (handle)
values (current_setting('test.handle_b'));

select set_config('request.jwt.claim.sub', current_setting('test.user_b'), true);
select set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', current_setting('test.user_b'),
    'role', 'authenticated'
  )::text,
  true
);

set local role authenticated;

do $$
begin
  begin
    update public.profiles
    set is_public = true
    where id = current_setting('test.user_b')::uuid;
    raise exception 'publishing a reserved handle was accepted';
  exception when check_violation then
    null;
  end;
end
$$;

reset role;
delete from public.reserved_handles
where handle = current_setting('test.handle_b');
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{}', true);

-- ---------------------------------------------------------------------------
-- 5. Anonymous public view after user A published.
-- ---------------------------------------------------------------------------
set local role anon;

do $$
declare
  v_rows integer;
  v_published timestamptz;
  v_baseline integer := current_setting('test.public_baseline')::integer;
  v_handle_a text := current_setting('test.handle_a');
  v_handle_b text := current_setting('test.handle_b');
begin
  if current_user <> 'anon' then
    raise exception 'public block ran as %', current_user;
  end if;

  select count(*) into v_rows
  from public.public_profiles
  where handle = v_handle_a;

  if v_rows <> 1 then
    raise exception 'anon sees % published A rows, expected 1', v_rows;
  end if;

  select count(*) into v_rows
  from public.public_profiles
  where handle = v_handle_b;

  if v_rows <> 0 then
    raise exception 'anon sees % private B rows, expected 0', v_rows;
  end if;

  select count(*) into v_rows from public.public_profiles;

  if v_rows <> v_baseline + 1 then
    raise exception 'anon sees % public profiles, expected baseline + 1', v_rows;
  end if;

  select published_at into v_published
  from public.public_profiles
  where handle = v_handle_a;

  if v_published is null then
    raise exception 'public view exposes a null published_at';
  end if;

  if not exists (
    select 1
    from public.public_profiles
    where handle = v_handle_a
      and display_name = 'Test User A'
      and headline = 'Updated headline'
      and primary_track = 'software'
      and availability = 'open_to_opportunities'
  ) then
    raise exception 'public view did not expose the expected fields';
  end if;

  -- Private columns must not exist on the view.
  begin
    perform role from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.role';
  exception when undefined_column then
    null;
  end;

  begin
    perform is_public from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.is_public';
  exception when undefined_column then
    null;
  end;

  begin
    perform id from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.id';
  exception when undefined_column then
    null;
  end;

  begin
    perform avatar_url from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.avatar_url';
  exception when undefined_column then
    null;
  end;

  begin
    perform github_username from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.github_username';
  exception when undefined_column then
    null;
  end;

  begin
    perform created_at from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.created_at';
  exception when undefined_column then
    null;
  end;

  begin
    perform updated_at from public.public_profiles limit 1;
    raise exception 'anon can read public_profiles.updated_at';
  exception when undefined_column then
    null;
  end;
end
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 6. Published-at trigger: INSERT, forged update, unpublish and republish.
-- ---------------------------------------------------------------------------
do $$
declare
  v_user_b uuid := current_setting('test.user_b')::uuid;
  v_handle_b text := current_setting('test.handle_b');
  v_published timestamptz;
begin
  -- Recreate B's profile with is_public=true on INSERT. The trigger must set
  -- published_at even though the INSERT does not provide it.
  delete from public.profiles where id = v_user_b;

  insert into public.profiles (id, handle, display_name, is_public)
  values (v_user_b, v_handle_b, 'Test User B', true);

  select published_at into v_published
  from public.profiles
  where id = v_user_b;

  if v_published is null then
    raise exception 'published_at was not set on INSERT with is_public=true';
  end if;
end
$$;

do $$
declare
  v_user_a uuid := current_setting('test.user_a')::uuid;
  v_published timestamptz;
  v_published_again timestamptz;
begin
  select published_at into v_published
  from public.profiles
  where id = v_user_a;

  if v_published is null then
    raise exception 'A is not published before the trigger test';
  end if;

  -- A forged write is discarded because visibility did not change.
  update public.profiles
  set published_at = '2000-01-01T00:00:00Z'
  where id = v_user_a;

  select published_at into v_published_again
  from public.profiles
  where id = v_user_a;

  if v_published_again is distinct from v_published then
    raise exception 'published_at forge was not discarded';
  end if;

  -- A normal field update must also preserve the timestamp.
  update public.profiles
  set bio = 'Updated bio'
  where id = v_user_a;

  select published_at into v_published_again
  from public.profiles
  where id = v_user_a;

  if v_published_again is distinct from v_published then
    raise exception 'published_at changed on a normal update';
  end if;

  update public.profiles set is_public = false where id = v_user_a;

  select published_at into v_published_again
  from public.profiles
  where id = v_user_a;

  if v_published_again is not null then
    raise exception 'published_at was not cleared on unpublish';
  end if;
end
$$;

-- Unpublished profile disappears from the public view.
set local role anon;

do $$
declare
  v_rows integer;
  v_baseline integer := current_setting('test.public_baseline')::integer;
  v_handle_a text := current_setting('test.handle_a');
  v_handle_b text := current_setting('test.handle_b');
begin
  select count(*) into v_rows
  from public.public_profiles
  where handle = v_handle_a;

  if v_rows <> 0 then
    raise exception 'anon sees % rows for the unpublished profile', v_rows;
  end if;

  select count(*) into v_rows
  from public.public_profiles
  where handle = v_handle_b;

  if v_rows <> 1 then
    raise exception 'anon sees % rows for the public B profile, expected 1', v_rows;
  end if;

  select count(*) into v_rows from public.public_profiles;

  if v_rows <> v_baseline + 1 then
    raise exception 'anon sees % public profiles after A unpublished, expected baseline + 1', v_rows;
  end if;
end
$$;

reset role;

-- Republish; the public view must show it again.
do $$
declare
  v_user_a uuid := current_setting('test.user_a')::uuid;
  v_published timestamptz;
begin
  update public.profiles set is_public = true where id = v_user_a;

  select published_at into v_published
  from public.profiles
  where id = v_user_a;

  if v_published is null then
    raise exception 'published_at was not set on republish';
  end if;
end
$$;

set local role anon;

do $$
declare
  v_rows integer;
  v_baseline integer := current_setting('test.public_baseline')::integer;
  v_handle_a text := current_setting('test.handle_a');
  v_handle_b text := current_setting('test.handle_b');
begin
  select count(*) into v_rows
  from public.public_profiles
  where handle = v_handle_a;

  if v_rows <> 1 then
    raise exception 'republished profile is not visible (rows=%)', v_rows;
  end if;

  select count(*) into v_rows
  from public.public_profiles
  where handle = v_handle_b;

  if v_rows <> 1 then
    raise exception 'public B profile is not visible (rows=%)', v_rows;
  end if;

  select count(*) into v_rows from public.public_profiles;

  if v_rows <> v_baseline + 2 then
    raise exception 'anon sees % public profiles after republish, expected baseline + 2', v_rows;
  end if;
end
$$;

reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{}', true);
select set_config('test.user_a', '', true);
select set_config('test.user_b', '', true);
select set_config('test.handle_a', '', true);
select set_config('test.handle_b', '', true);
select set_config('test.public_baseline', '', true);

-- Everything above is rolled back only when the final ROLLBACK runs. If any
-- assertion failed, run ROLLBACK; manually before retrying.
rollback;
