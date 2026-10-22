-- M7: Meetings with candidate consent
--
-- Closes the recruiter loop: shortlist -> reach out -> propose a time -> the
-- candidate decides. The product rule is enforced in the schema, not just the
-- UI:
--
--   1. A meeting request is created as `proposed`. It is NOT confirmed.
--   2. Only the candidate can move it to `accepted` or `declined`.
--   3. Only `accepted` is confirmed. There is no state that confirms a meeting
--      on the recruiter's behalf.
--   4. If the recruiter changes the time or details of an accepted meeting, it
--      drops back to `proposed` and `responded_at` is cleared, so consent has to
--      be given again.
--   5. Meetings are never public and are never deleted: cancelling is a status
--      change, so the record survives.
--
-- Privacy: a meeting is readable only by its two participants. A minimal
-- `public.meeting_participants` projection gives each side the other's name and
-- avatar (recruiters are usually not public, so `public_profiles` cannot do
-- this) and nothing else.
--
-- Ranking rule: nothing here feeds discovery ordering or evidence_score.
--
-- This migration is written to be safely re-runnable. It is intended to be
-- reviewed and applied manually after M1 through M6. It does not run
-- automatically from the application.
--
-- Pre-flight:
--   1. M1 through M6 are applied (public.profiles.handle must be unique and
--      public.profile_text_is_valid / is_valid_profile_website_url must exist).
--   2. Export public.profiles to CSV before applying if the project is already
--      hosted.
--
-- Rollback (manual):
--   drop view if exists public.meeting_participants;
--   drop table if exists public.meetings;
--   drop type if exists public.meeting_status;

begin;

-- ---------------------------------------------------------------------------
-- 1. Status
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_type
    where typname = 'meeting_status'
      and typnamespace = 'public'::regnamespace
  ) then
    create type public.meeting_status as enum (
      'proposed', 'accepted', 'declined', 'cancelled'
    );
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Meetings
-- ---------------------------------------------------------------------------
-- The candidate is referenced by handle, matching the shortlist: the public
-- identity crosses the boundary, ON UPDATE CASCADE follows a handle rename, and
-- the row survives the candidate unpublishing their profile. Times are stored
-- as timestamptz (an absolute instant); the UI converts to the viewer's clock.
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  recruiter_id uuid not null references public.profiles (id) on delete cascade,
  candidate_handle text not null
    references public.profiles (handle) on update cascade on delete cascade,
  title text not null,
  agenda text,
  location_url text,
  starts_at timestamptz not null,
  duration_minutes smallint not null default 30,
  status public.meeting_status not null default 'proposed',
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.meetings is
  'Private meeting requests between a recruiter and a candidate. Readable only by the two participants. Only the candidate can accept or decline; only an accepted meeting is confirmed. Never public and never used for ranking.';

comment on column public.meetings.status is
  'proposed until the candidate answers. Only accepted means confirmed.';

comment on column public.meetings.responded_at is
  'Set when the candidate accepts or declines. Cleared whenever the meeting returns to proposed.';

comment on column public.meetings.duration_minutes is
  'Planned length in minutes. A multiple of 15 between 15 and 180.';

alter table public.meetings drop constraint if exists meetings_title_limits;
alter table public.meetings add constraint meetings_title_limits check (
  char_length(title) between 3 and 120
  and title ~ '[^[:space:]]'
);

alter table public.meetings drop constraint if exists meetings_title_format;
alter table public.meetings add constraint meetings_title_format check (
  public.profile_text_is_valid(title, false)
);

alter table public.meetings drop constraint if exists meetings_agenda_limits;
alter table public.meetings add constraint meetings_agenda_limits check (
  agenda is null or char_length(agenda) <= 1000
);

alter table public.meetings drop constraint if exists meetings_agenda_format;
alter table public.meetings add constraint meetings_agenda_format check (
  agenda is null or public.profile_text_is_valid(agenda, true)
);

alter table public.meetings drop constraint if exists meetings_duration_range;
alter table public.meetings add constraint meetings_duration_range check (
  duration_minutes between 15 and 180
  and duration_minutes % 15 = 0
);

alter table public.meetings drop constraint if exists meetings_location_format;
alter table public.meetings add constraint meetings_location_format check (
  public.is_valid_profile_website_url(location_url)
);

alter table public.meetings drop constraint if exists meetings_responded_at_matches_status;
alter table public.meetings add constraint meetings_responded_at_matches_status check (
  (status in ('proposed', 'cancelled') and responded_at is null)
  or (status in ('accepted', 'declined') and responded_at is not null)
);

create index if not exists meetings_recruiter_starts_idx
  on public.meetings (recruiter_id, starts_at desc);

create index if not exists meetings_candidate_starts_idx
  on public.meetings (candidate_handle, starts_at desc);

-- The same recruiter cannot hold two open requests with the same candidate at
-- the same instant. Declined and cancelled rows do not block a new request for
-- the same slot.
create unique index if not exists meetings_active_slot_idx
  on public.meetings (recruiter_id, candidate_handle, starts_at)
  where status in ('proposed', 'accepted');

drop trigger if exists meetings_set_updated_at on public.meetings;
create trigger meetings_set_updated_at
  before update on public.meetings
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Consent guard
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER so the guard can resolve the candidate's profile id without
-- relying on the caller's RLS. Only static messages are raised.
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
  v_material_change boolean;
begin
  if tg_op = 'INSERT' then
    if v_actor is not null and new.recruiter_id <> v_actor then
      raise exception 'A meeting request must be sent from your own account.'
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

    select p.id, (p.is_public and p.handle is not null)
      into v_candidate_id, v_candidate_open
    from public.profiles p
    where p.handle = new.candidate_handle;

    if v_candidate_id is null then
      raise exception 'That profile could not be found.'
        using errcode = '23503';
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

drop trigger if exists meetings_guard_insert on public.meetings;
create trigger meetings_guard_insert
  before insert on public.meetings
  for each row
  execute function public.guard_meeting();

drop trigger if exists meetings_guard_update on public.meetings;
create trigger meetings_guard_update
  before update on public.meetings
  for each row
  execute function public.guard_meeting();

-- ---------------------------------------------------------------------------
-- 4. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.meetings enable row level security;

-- The candidate is identified through their profile handle, so the policy works
-- with the caller's own visible profile row and never needs a broader read.
drop policy if exists meetings_select_participant on public.meetings;
create policy meetings_select_participant
  on public.meetings
  for select
  to authenticated
  using (
    recruiter_id = (select auth.uid())
    or exists (
      select 1
      from public.profiles p
      where p.handle = meetings.candidate_handle
        and p.id = (select auth.uid())
    )
  );

drop policy if exists meetings_insert_recruiter on public.meetings;
create policy meetings_insert_recruiter
  on public.meetings
  for insert
  to authenticated
  with check (recruiter_id = (select auth.uid()));

drop policy if exists meetings_update_participant on public.meetings;
create policy meetings_update_participant
  on public.meetings
  for update
  to authenticated
  using (
    recruiter_id = (select auth.uid())
    or exists (
      select 1
      from public.profiles p
      where p.handle = meetings.candidate_handle
        and p.id = (select auth.uid())
    )
  )
  with check (
    recruiter_id = (select auth.uid())
    or exists (
      select 1
      from public.profiles p
      where p.handle = meetings.candidate_handle
        and p.id = (select auth.uid())
    )
  );

-- There is deliberately no DELETE policy and no DELETE grant: cancelling is a
-- status change so the record survives.

-- ---------------------------------------------------------------------------
-- 5. Participant projection
-- ---------------------------------------------------------------------------
-- Recruiters are usually not public, so public_profiles cannot give a candidate
-- the name of the person asking for their time. This view exposes the minimum
-- identity of the people the caller already has a meeting with, and only to
-- authenticated users. It never exposes bio, email, links or evidence.
create or replace view public.meeting_participants
with (security_invoker = false) as
select
  p.id,
  p.handle,
  p.display_name,
  p.headline,
  p.avatar_url,
  p.role
from public.profiles p
where p.id <> auth.uid()
  and exists (
    select 1
    from public.meetings m
    where
      -- The caller is the recruiter: show the candidate they invited.
      (m.recruiter_id = auth.uid() and p.handle = m.candidate_handle)
      or
      -- The caller is the candidate: show the recruiter who invited them.
      (
        m.recruiter_id = p.id
        and m.candidate_handle = (
          select own.handle
          from public.profiles own
          where own.id = auth.uid()
        )
      )
  );

comment on view public.meeting_participants is
  'Minimal identity of the counterparties the caller shares a meeting with. Authenticated only; never exposes bio, email or links.';

-- ---------------------------------------------------------------------------
-- 6. Client ACLs
-- ---------------------------------------------------------------------------
revoke all on table public.meetings from anon;
revoke all on table public.meetings from authenticated;
revoke all on table public.meetings from public;

-- Table-level REVOKE does not remove column grants, so clear the surface first.
revoke insert (
  id,
  recruiter_id,
  candidate_handle,
  title,
  agenda,
  location_url,
  starts_at,
  duration_minutes,
  status,
  responded_at,
  created_at,
  updated_at
) on table public.meetings from public, anon, authenticated;
revoke update (
  id,
  recruiter_id,
  candidate_handle,
  title,
  agenda,
  location_url,
  starts_at,
  duration_minutes,
  status,
  responded_at,
  created_at,
  updated_at
) on table public.meetings from public, anon, authenticated;

grant select on table public.meetings to authenticated;
grant insert (
  recruiter_id,
  candidate_handle,
  title,
  agenda,
  location_url,
  starts_at,
  duration_minutes
) on table public.meetings to authenticated;
grant update (
  title,
  agenda,
  location_url,
  starts_at,
  duration_minutes,
  status
) on table public.meetings to authenticated;

revoke all on public.meeting_participants from public, anon, authenticated;
grant select on public.meeting_participants to authenticated;

grant usage on type public.meeting_status to authenticated;

revoke execute on function public.guard_meeting() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Fail-closed post-migration assertions
-- ---------------------------------------------------------------------------
do $$
declare
  v_cols text[];
  c text;
  v_owner oid;
  v_super boolean;
  v_bypass boolean;
  meeting_cols text[] := array[
    'id',
    'recruiter_id',
    'candidate_handle',
    'title',
    'agenda',
    'location_url',
    'starts_at',
    'duration_minutes',
    'status',
    'responded_at',
    'created_at',
    'updated_at'
  ];
  participant_cols text[] := array[
    'id',
    'handle',
    'display_name',
    'headline',
    'avatar_url',
    'role'
  ];
begin
  -- 7a. Structure.
  if not (select relrowsecurity from pg_class where oid = 'public.meetings'::regclass) then
    raise exception 'RLS is disabled on public.meetings';
  end if;

  if (select relforcerowsecurity from pg_class where oid = 'public.meetings'::regclass) then
    raise exception 'public.meetings has FORCE ROW LEVEL SECURITY enabled';
  end if;

  select array_agg(column_name::text order by ordinal_position)
  into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'meetings';

  if v_cols is distinct from meeting_cols then
    raise exception 'meetings columns are %, expected %', v_cols, meeting_cols;
  end if;

  foreach c in array array[
    'meetings_select_participant',
    'meetings_insert_recruiter',
    'meetings_update_participant'
  ] loop
    if not exists (
      select 1
      from pg_policies
      where schemaname = 'public'
        and tablename = 'meetings'
        and policyname = c
    ) then
      raise exception 'Missing meetings policy %', c;
    end if;
  end loop;

  if exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'meetings'
      and cmd = 'DELETE'
  ) then
    raise exception 'public.meetings must not have a DELETE policy';
  end if;

  foreach c in array array[
    'meetings_title_limits',
    'meetings_title_format',
    'meetings_agenda_limits',
    'meetings_agenda_format',
    'meetings_duration_range',
    'meetings_location_format',
    'meetings_responded_at_matches_status'
  ] loop
    if not exists (
      select 1
      from pg_constraint
      where conrelid = 'public.meetings'::regclass
        and conname = c
    ) then
      raise exception 'Missing meetings constraint %', c;
    end if;
  end loop;

  foreach c in array array[
    'meetings_set_updated_at',
    'meetings_guard_insert',
    'meetings_guard_update'
  ] loop
    if not exists (
      select 1
      from pg_trigger
      where tgrelid = 'public.meetings'::regclass
        and tgname = c
        and not tgisinternal
    ) then
      raise exception 'Missing meetings trigger %', c;
    end if;
  end loop;

  if not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'meetings'
      and indexname = 'meetings_active_slot_idx'
  ) then
    raise exception 'Missing meetings_active_slot_idx';
  end if;

  -- 7b. anon is completely closed out.
  foreach c in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] loop
    if has_table_privilege('anon', 'public.meetings', c) then
      raise exception 'anon has % on public.meetings', c;
    end if;
  end loop;

  if has_table_privilege('anon', 'public.meeting_participants', 'SELECT') then
    raise exception 'anon can read public.meeting_participants';
  end if;

  -- 7c. authenticated gets the narrow surface.
  if not has_table_privilege('authenticated', 'public.meetings', 'SELECT') then
    raise exception 'authenticated cannot SELECT public.meetings';
  end if;

  if has_table_privilege('authenticated', 'public.meetings', 'DELETE') then
    raise exception 'authenticated can DELETE public.meetings';
  end if;

  foreach c in array array['recruiter_id', 'candidate_handle', 'title', 'starts_at', 'duration_minutes'] loop
    if not has_column_privilege('authenticated', 'public.meetings', c, 'INSERT') then
      raise exception 'authenticated cannot INSERT public.meetings.%', c;
    end if;
  end loop;

  foreach c in array array['id', 'status', 'responded_at', 'created_at', 'updated_at'] loop
    if has_column_privilege('authenticated', 'public.meetings', c, 'INSERT') then
      raise exception 'authenticated can INSERT forbidden column public.meetings.%', c;
    end if;
  end loop;

  foreach c in array array['status', 'title', 'starts_at', 'duration_minutes'] loop
    if not has_column_privilege('authenticated', 'public.meetings', c, 'UPDATE') then
      raise exception 'authenticated cannot UPDATE public.meetings.%', c;
    end if;
  end loop;

  foreach c in array array['id', 'recruiter_id', 'candidate_handle', 'responded_at', 'created_at', 'updated_at'] loop
    if has_column_privilege('authenticated', 'public.meetings', c, 'UPDATE') then
      raise exception 'authenticated can UPDATE forbidden column public.meetings.%', c;
    end if;
  end loop;

  if not has_type_privilege('authenticated', 'public.meeting_status', 'USAGE') then
    raise exception 'authenticated lacks USAGE on public.meeting_status';
  end if;

  -- 7d. The participant projection is allowlisted and owner-filtered.
  select array_agg(column_name::text order by ordinal_position)
  into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'meeting_participants';

  if v_cols is distinct from participant_cols then
    raise exception 'meeting_participants columns are %, expected %', v_cols, participant_cols;
  end if;

  select relowner into v_owner
  from pg_class
  where oid = 'public.meeting_participants'::regclass;

  select rolsuper, rolbypassrls into v_super, v_bypass
  from pg_roles
  where oid = v_owner;

  if not (v_super or v_bypass) then
    raise exception 'meeting_participants owner cannot bypass RLS on public.profiles';
  end if;

  if coalesce(
    (select 'security_invoker=true' = any(reloptions)
     from pg_class
     where oid = 'public.meeting_participants'::regclass),
    false
  ) then
    raise exception 'meeting_participants must not use security_invoker=true';
  end if;

  if position('auth.uid()' in pg_get_viewdef('public.meeting_participants'::regclass, true)) = 0 then
    raise exception 'meeting_participants does not filter on auth.uid()';
  end if;

  if not has_table_privilege('authenticated', 'public.meeting_participants', 'SELECT') then
    raise exception 'authenticated cannot read public.meeting_participants';
  end if;

  if has_table_privilege('authenticated', 'public.meeting_participants', 'INSERT')
     or has_table_privilege('authenticated', 'public.meeting_participants', 'UPDATE')
     or has_table_privilege('authenticated', 'public.meeting_participants', 'DELETE') then
    raise exception 'public.meeting_participants has write privileges';
  end if;

  -- 7e. No public view leaks the meetings table.
  if exists (
    select 1
    from pg_class v
    join pg_namespace n on n.oid = v.relnamespace
    where n.nspname = 'public'
      and v.relkind = 'v'
      and v.relname <> 'meeting_participants'
      and position('meetings' in pg_get_viewdef(v.oid, true)) > 0
  ) then
    raise exception 'A public view references public.meetings';
  end if;
end
$$;

notify pgrst, 'reload schema';

commit;
