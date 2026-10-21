# HireInPublic — Project Handoff

Last updated: 2026-10-21  
Project location: `C:\Users\Prakash Kumar Jha\Desktop\hireinpublic`

## Current status

Phases 2 and 3 are implemented and verified locally. The application now covers
signup, onboarding, candidate profiles, projects, skills, achievements, linked
evidence, expanded public profile pages and a public work log with tasks.

- All application checks pass: `npm test` (6 files, 60 tests), `npm run typecheck`,
  `npm run lint`, `npm run format:check` and `npm run build`.
- Migrations M1 through M5 apply cleanly to PostgreSQL 18.
- M5 is re-runnable.
- The M2 RLS suite passes against an M1–M3 database.
- The M4 RLS/ACL/view suite passes against an M1–M4 database.
- The new M5 RLS/ACL/view suite passes against an M1–M5 database.
- Neither M4 nor M5 has been applied to a hosted database.
- Nothing has been deployed.
- Focus sessions, streaks, recruiter tooling, rankings, jobs and monetization
  are not implemented; they belong to later phases.

## Milestones

1. **M1 — authentication foundation**
   `20261021000000_profiles_and_roles.sql`
   Profiles table, role handling, signup trigger and RLS.

2. **M2 — candidate profile**
   `20261021120000_candidate_profile.sql`
   Profile completion fields, reserved handles, validation constraints and the
   initial `public_profiles` view.

3. **M3 — projects**
   `20261021130000_projects.sql`
   Project records, project RLS, public project projection and discovery.
   `20261021140000_reserve_projects_handle.sql` reserves the `/projects` route handle.

4. **M4 — Phase 2 evidence profile**
   `20261021150000_phase2_evidence.sql`
   Onboarding fields, target roles, interests, skills, achievements,
   skill-to-evidence links, project video URLs and the expanded public
   projections.

5. **M5 — Tasks and public work log**
   `20261021160000_tasks.sql`
   `public.task_status` enum, the `tasks` table, the `completed_at` and
   `updated_at` triggers, task RLS, client ACLs and the `public_tasks` view.

## Phase 3 implementation

- **Task model** — a task has a title, optional description, a status
  (`todo` → `in_progress` → `completed`), optional career track, optional target
  date, optional evidence URL, optional reflection and an `is_public` switch.
- **Public by default** — `tasks.is_public` defaults to `true` per the product
  decision. The hide paths are the per-task private switch and an unpublished
  profile, both enforced in the `public_tasks` view.
- **Server-owned completion** — `completed_at` is stamped by a database trigger
  when a task first reaches `completed` and cleared when it moves back. It is not
  a client-writable column.
- **Task manager** — `/account/tasks` groups tasks into To do, In progress and
  Completed, with create, status, visibility, edit and delete controls.
- **Public work log** — `/[handle]` renders the profile's public tasks with
  status, description, reflection, target/completion dates and evidence links.
- **Account hub** — a "Manage tasks" link was added to `/account`.

## Phase 2 implementation

- **Signup and onboarding** — GitHub OAuth redirects new users to `/onboarding`.
  Onboarding collects handle, display name, headline, bio, location, website,
  target roles, interests and initial skills. An explicit skip path marks
  onboarding complete.
- **Candidate profile** — `/account/profile` edits avatar, target roles,
  interests and the existing profile fields.
- **Evidence manager** — `/account/evidence` manages skills and achievements,
  links evidence to projects or achievements, and controls public/private
  visibility. Evidence replacement diffs existing links instead of
  delete-all/re-insert.
- **Projects** — project create/edit forms and query layers include a video URL.
- **Public profile** — `/[handle]` shows avatar, target roles, interests, public
  skills with linked evidence, public achievements, public projects and the
  public work log.
- **Source labels** — `self_reported`, `imported` and `verified`; the current UI
  writes self-reported evidence and reserves the other values for later flows.

## Data and security notes

- Phase 2 tables: `public.skills`, `public.achievements`, `public.skill_evidence`.
- Phase 3 table: `public.tasks`.
- New columns: `profiles.target_roles`, `profiles.interests`,
  `profiles.onboarding_completed_at`, `projects.video_url`.
- New enums: `public.evidence_source`, `public.task_status`.
- Skills and achievements are private by default at the database level; tasks
  are public by default with an explicit private switch.
- Public views: `public_profiles` (12 columns), `public_projects` (10 columns),
  `public_skills`, `public_achievements`, `public_skill_evidence` and
  `public_tasks` (13 columns).
- Public views expose a row only when the row and its parent profile are public;
  linked evidence is hidden when its target is private.
- `skill_evidence` has an ownership trigger so a forged project or achievement
  id cannot cross profile boundaries.
- `tasks` has `tasks_set_updated_at` and `tasks_set_completed_at` triggers, and
  `completed_at` is excluded from client INSERT/UPDATE grants.
- M4 and M5 both end with fail-closed assertions covering view shape, RLS,
  policies, constraints, triggers and ACLs.

## Verification performed

- `npm test` — 7 files, 66 tests passing.
- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm run build` — passed; routes include `/onboarding`, `/account/tasks`,
  `/account/evidence`, `/account/profile`, `/account/projects`, `/[handle]`,
  `/candidates`, `/projects` and `/sign-in`.
- Disposable PostgreSQL 18 cluster:
  - M1 → M5 applied in order.
  - M5 re-run successfully.
  - `supabase/tests/m2_rls.sql` passed against an M1–M3 database.
  - `supabase/tests/m4_rls.sql` passed against an M1–M4 database.
  - `supabase/tests/m5_rls.sql` passed against an M1–M5 database.

## Known limitations

1. **Hosted migration not applied.** M4 and M5 must be applied to the
   development Supabase project before the Phase 2/3 routes work outside local
   unit tests.
2. **No browser smoke against a real database.** The local environment has no
   Supabase stack (PostgREST and GoTrue), so the SQL suites were run directly
   against a disposable PostgreSQL cluster with Supabase-compatible `auth`
   stubs instead.
3. **M2 test ordering.** `supabase/tests/m2_rls.sql` expects the M2 public view
   shape. Run it after M2 and before M4.
4. **Development-only audit advisories.** The existing `braces` advisory in the
   `eslint-config-next` chain remains. Do not run `npm audit fix --force`, since
   the production dependency audit is clean.
5. **Visual QA still recommended.** Automated checks pass, but browser-based
   visual and interaction QA has not been recorded.

## Exact next steps

1. **Back up the development database** and confirm no profile uses the
   reserved handle `onboarding` and every existing avatar URL is a valid HTTPS
   URL.
2. **Apply migrations in order** to the development Supabase project:
   M1 → M2 → M3 → reserve-projects-handle → M4 → M5.
3. **Run the SQL suites** as `postgres` in the development database:
   `supabase/tests/m2_rls.sql` after M2 (or earlier), then `m4_rls.sql` after M4,
   then `m5_rls.sql` after M5.
4. **Smoke the Phase 2/3 flows** against the development project:
   signup → onboarding → profile save → skills/achievements/evidence →
   tasks create/status/visibility → public profile work log and project
   discovery.
5. **Commit and push** the Phase 3 work when approved.
6. **Continue with Phase 5** — minimal recruiter candidate discovery, then the
   remaining later phases (focus sessions, rankings, jobs, monetization).
