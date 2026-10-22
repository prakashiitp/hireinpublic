-- M10: reserve the role workspace root segments as handles
--
-- Public profiles live at `/{handle}`, so a profile handle that matches a
-- top-level route is unreachable: Next.js serves the static route first. M9
-- introduced `/candidate` and `/recruiter`; M9 onboarding added `/onboarding`.
-- `/candidates` is the existing public discovery route. None of these may be
-- claimed as a handle.
--
-- This migration is written to be safely re-runnable.

do $$
declare
  v_conflicts text;
begin
  select string_agg(handle, ', ' order by handle)
  into v_conflicts
  from public.profiles
  where handle in ('candidate', 'candidates', 'onboarding', 'recruiter');

  if v_conflicts is not null then
    raise exception 'Cannot reserve role route handles; existing profiles use: %',
      v_conflicts
      using errcode = '23514';
  end if;
end
$$;

insert into public.reserved_handles (handle)
values
  ('candidate'),
  ('candidates'),
  ('onboarding'),
  ('recruiter')
on conflict (handle) do nothing;

do $$
begin
  if (
    select count(*)
    from public.reserved_handles
    where handle in ('candidate', 'candidates', 'onboarding', 'recruiter')
  ) <> 4 then
    raise exception 'The role route handles are not fully reserved.';
  end if;
end
$$;
