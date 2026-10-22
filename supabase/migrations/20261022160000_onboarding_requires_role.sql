-- M11: onboarding completion requires a role choice
--
-- `profiles.onboarding_completed_at` is client-writable so the candidate
-- onboarding and skip flows can finish setup. Without this constraint a client
-- could mark onboarding complete while `role_selected_at` is still null, leaving
-- the account in a state where `/onboarding` redirects to a workspace that sends
-- it back to `/onboarding` (a redirect loop), and `set_my_role()` refuses to
-- recover because setup is already "complete".
--
-- M9 already backfilled `role_selected_at` for every completed profile. This
-- migration makes the invariant permanent.
--
-- This migration is written to be safely re-runnable.

do $$
declare
  v_conflicts text;
begin
  select string_agg(id::text, ', ' order by id)
  into v_conflicts
  from public.profiles
  where onboarding_completed_at is not null
    and role_selected_at is null;

  if v_conflicts is not null then
    raise exception 'Profiles completed onboarding without a role choice: %',
      v_conflicts
      using errcode = '23514';
  end if;
end
$$;

alter table public.profiles drop constraint if exists profiles_onboarding_requires_role;
alter table public.profiles add constraint profiles_onboarding_requires_role check (
  onboarding_completed_at is null
  or role_selected_at is not null
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_onboarding_requires_role'
  ) then
    raise exception 'profiles_onboarding_requires_role constraint is missing';
  end if;
end
$$;
