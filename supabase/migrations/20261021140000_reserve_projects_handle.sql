-- M3 discovery: reserve the /projects route handle
--
-- The public project browser uses the static /projects route. A static route
-- takes precedence over /[handle], so a profile claiming "projects" would
-- become unreachable. Reserve the handle before the route is deployed.
--
-- This migration is written to be safely re-runnable. It must be reviewed and
-- applied manually after the M1, M2 and M3 migrations.
--
-- Pre-flight: no existing profile may already use the handle "projects".

begin;

-- Fail with an actionable list before inserting the reservation.
do $$
declare
  v_detail text;
begin
  select string_agg(id::text, ', ' order by id)
  into v_detail
  from (
    select id
    from public.profiles
    where handle = 'projects'
    order by id
    limit 20
  ) conflicts;

  if v_detail is not null then
    raise exception 'Existing profiles use the reserved handle "projects" (ids: %); rename them before applying',
      v_detail;
  end if;
end
$$;

insert into public.reserved_handles (handle)
values ('projects')
on conflict (handle) do nothing;

-- Fail closed if the reservation did not land.
do $$
begin
  if not exists (
    select 1
    from public.reserved_handles
    where handle = 'projects'
  ) then
    raise exception 'The projects handle is missing from public.reserved_handles';
  end if;
end
$$;

notify pgrst, 'reload schema';

commit;
