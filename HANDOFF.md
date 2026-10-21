# HireInPublic — Project Handoff

Last updated: 2026-10-21  
Project location: `C:\Users\Prakash Kumar Jha\Desktop\hireinpublic`

## Current status

Phases 2, 3 and the Phase 5 core recruiter tooling are implemented and verified
locally. The application now covers signup, onboarding, candidate profiles,
projects, skills, achievements, linked evidence, expanded public profile pages, a
public work log with tasks, recruiter-first candidate discovery and a private
recruiter shortlist with notes.

- All application checks pass: `npm test` (7 files, 71 tests), `npm run typecheck`,
  `npm run lint`, `npm run format:check` and `npm run build`.
- Migrations M1 through M6 apply cleanly to PostgreSQL 18.
- M6 is re-runnable.
- The M2 RLS suite passes against an M1–M3 database.
- The M4 RLS/ACL/view suite passes against an M1–M6 database.
- The M5 RLS/ACL/view suite passes against an M1–M6 database.
- The new M6 shortlist/ACL/view suite passes against an M1–M6 database.
- `scripts/apply-migrations.ps1` is ledger-driven and was verified end to end
  (first run applied 7 migrations, second run skipped all 7).
- **No migration has been applied to the hosted Supabase project yet.** The
  hosted project currently has only M1, and no DDL credential (`DATABASE_URL`,
  `SUPABASE_DB_PASSWORD` or an access token) exists in `.env.local` or the
  environment, so M2–M6 are still pending there.
- Nothing has been deployed.
- Focus sessions, streaks, ranked lists, meetings, jobs and monetization are not
  implemented; they belong to later phases.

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

6. **M6 — Recruiter tooling**
   `20261021170000_recruiter_tooling.sql`
   `public.experience_level` enum, `profiles.experience_level` and
   `profiles.work_modes`, the private `recruiter_shortlist` table with note
   constraints and RLS, and an eighteen-column `public_profiles` view that adds
   the filters plus derived `project_count`, `skill_count`, `task_count` and
   `evidence_score`.

## Phase 5 core implementation

- **Experience level** — `student`, `intern`, `entry`, `mid`, `senior`. Optional
  and self-declared; used only as a discovery filter.
- **Work arrangements** — `work_modes text[]` restricted to `remote`, `hybrid`
  and `onsite`, at most three entries. Discovery filters with array overlap.
- **Most evidence sort** — the counts are computed in the `public_profiles`
  view, so ordering and pagination happen in SQL. `evidence_score` is the sum of
  public projects, skills and tasks; nothing private, paid or shortlisted feeds
  into it.
- **Private shortlist** — `public.recruiter_shortlist` references the candidate
  by handle (`on update cascade`), keeps a 1,000-character private note, and is
  keyed by `(recruiter_id, candidate_handle)`. Entries survive the candidate
  unpublishing their profile.
- **Shortlist RLS** — select/insert/update/delete are all limited to
  `recruiter_id = auth.uid()`. `anon` has no privileges on the table, the
  candidate cannot read entries about themself, and `note` is the only
  client-updatable column.
- **Recruiter UI** — `/[handle]` shows a save/remove control and a private note
  editor for signed-in users, `/account/shortlist` is the workspace, and
  `/candidates` gains Experience, Work arrangement and Sort controls plus a
  "Saved" badge on tiles.
- **Profile editor** — `/account/profile` now collects experience level and work
  arrangements. Onboarding sends the new fields through validation but does not
  yet prompt for them.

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
- Phase 5 table: `public.recruiter_shortlist` (`id`, `recruiter_id`,
  `candidate_handle`, `note`, `created_at`, `updated_at`).
- New columns: `profiles.target_roles`, `profiles.interests`,
  `profiles.onboarding_completed_at`, `projects.video_url`,
  `profiles.experience_level`, `profiles.work_modes`.
- New enums: `public.evidence_source`, `public.task_status`,
  `public.experience_level`.
- New constraints: `profiles_work_modes_valid` (array length ≤ 3 and only
  `remote` / `hybrid` / `onsite`), `recruiter_shortlist_note_length` (≤ 1,000
  characters), `recruiter_shortlist_note_format` (no control characters),
  `recruiter_shortlist_recruiter_candidate_key` (unique pair) and
  `recruiter_shortlist_not_self` (a recruiter cannot shortlist themself).
- Skills and achievements are private by default at the database level; tasks
  are public by default with an explicit private switch.
- Public views: `public_profiles` (18 columns), `public_projects` (10 columns),
  `public_skills`, `public_achievements`, `public_skill_evidence` and
  `public_tasks` (13 columns).
- `public_profiles` keeps `security_invoker = false`, preserves the original
  twelve columns in order, and appends `experience_level`, `work_modes`,
  `project_count`, `skill_count`, `task_count` and `evidence_score`. The counts
  are `security_invoker`-independent subqueries over the public child rows, so
  they match what a visitor can actually see.
- Public views expose a row only when the row and its parent profile are public;
  linked evidence is hidden when its target is private.
- `skill_evidence` has an ownership trigger so a forged project or achievement
  id cannot cross profile boundaries.
- `tasks` has `tasks_set_updated_at` and `tasks_set_completed_at` triggers, and
  `completed_at` is excluded from client INSERT/UPDATE grants.
- `recruiter_shortlist` is private to its owner: all four policies compare
  `recruiter_id = auth.uid()`, `anon` holds no table privileges, and `note` is
  the only client-writable column. `updated_at` is trigger-maintained.
- A shortlist references the candidate by `candidate_handle` (FK to
  `profiles.handle`, `on update cascade`) so entry notes survive a candidate
  unpublishing, while the public projection disappears.
- Shortlist notes are never exposed by any view and never feed discovery,
  ordering or `evidence_score`.
- M4, M5 and M6 each end with fail-closed assertions covering view shape, RLS,
  policies, constraints, triggers and ACLs.

## Verification performed

- `npm test` — 7 files, 71 tests passing.
- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm run build` — passed; routes include `/onboarding`, `/account/tasks`,
  `/account/shortlist`, `/account/evidence`, `/account/profile`,
  `/account/projects`, `/[handle]`, `/candidates` and `/sign-in`.
- Disposable PostgreSQL 18 cluster (port 55433, throwaway data directory):
  - M1 → M6 applied in order, with Supabase-compatible `auth` stubs.
  - M6 re-run successfully (idempotent).
  - `supabase/tests/m2_rls.sql` passed against an M1–M3 database.
  - `supabase/tests/m4_rls.sql` passed against an M1–M6 database.
  - `supabase/tests/m5_rls.sql` passed against an M1–M6 database.
  - `supabase/tests/m6_rls.sql` passed against an M1–M6 database: cross-recruiter
    isolation, note length/format limits, unknown-handle FK rejection,
    server-owned column denial, duplicate rejection, unpublish keeps the entry,
    counts 2/2/1 and `evidence_score` 5.
- `scripts/apply-migrations.ps1` verified end to end: first run
  `Applied 7, skipped 0`, second run `Applied 0, skipped 7`, with the M4/M5/M6
  suites green in both runs.
- `npm run db:plan` verified with no credential present (prints the plan and
  contacts no database).

## Known limitations

1. **Hosted migration not applied.** The hosted project has **only M1**: probing
   it with the publishable key returns `PGRST205` for `public_profiles`,
   `tasks` and `recruiter_shortlist`. M2–M6 are pending there. No DDL credential
   (`DATABASE_URL`, `SUPABASE_DB_PASSWORD` or an access token) exists in
   `.env.local` or the environment, so applying them is blocked until one is
   added. `/candidates`, the landing showcase and profile pages therefore show
   empty states against the hosted project.
2. **No browser smoke against a real database.** The local environment has no
   Supabase stack (PostgREST and GoTrue), so the SQL suites were run directly
   against a disposable PostgreSQL cluster with Supabase-compatible `auth`
   stubs instead.
3. **M2 test ordering.** `supabase/tests/m2_rls.sql` asserts the twelve-column
   M2 public view, so it is only valid on a database stopped at M1–M3. It is
   deliberately excluded from `npm run db:apply:verify`.
4. **Shortlist notes are not encrypted at rest.** They are protected by RLS and
   by the fact that they are never projected into a public view, but a database
   operator can read them. Notes are also plain text, so recruiters should not
   paste sensitive candidate data into them.
5. **Onboarding does not prompt for the new fields.** Experience level and work
   arrangements can be set from `/account/profile`; onboarding passes them
   through validation but does not ask for them yet.
6. **Development-only audit advisories.** The existing `braces` advisory in the
   `eslint-config-next` chain remains. Do not run `npm audit fix --force`, since
   the production dependency audit is clean.
7. **Visual QA still recommended.** Automated checks pass, but browser-based
   visual and interaction QA has not been recorded.

## Exact next steps

1. **Add a DDL credential.** Put the Supabase connection string in `.env.local`
   as `DATABASE_URL=...` (dashboard → Connect → Session pooler / direct
   connection). Do not prefix it with `NEXT_PUBLIC_` and do not commit it.
2. **Preview, then apply.** `npm run db:plan` lists the seven migrations;
   `npm run db:apply` applies the pending ones and records them in
   `supabase_migrations.schema_migrations`. Back up the hosted project first if
   it holds real data.
3. **Verify the hosted schema.** `npm run db:apply:verify` runs the M4, M5 and
   M6 suites after applying. (`m2_rls.sql` only runs on a database stopped at
   M1–M3.)
4. **Smoke the flows** against the hosted project once M6 is applied:
   signup → onboarding → profile save (experience level + work arrangements) →
   skills/achievements/evidence → tasks create/status/visibility →
   `/candidates?level=entry&mode=remote&sort=evidence` → save a candidate →
   `/account/shortlist` → edit the private note → unpublish the candidate and
   confirm the entry survives.
5. **Commit and push** the Phase 5 core work when approved.
6. **Continue with the remaining later phases** — focus sessions, ranked lists,
   meetings (confirmed only after candidate acceptance), jobs and monetization.
   Payment and sponsorship must never influence discovery ordering.
