# HireInPublic

An evidence-backed professional record for early-career candidates and recruiters.

> Skills are easy to claim. Harder to prove.

## What is implemented

- Public marketing landing page
- GitHub OAuth signup and candidate onboarding
- Candidate profile with target roles, interests, avatar, headline, bio and links
- Project records with repository, demo and video links
- Skills and achievements with public/private visibility
- Skill evidence linked to projects or achievements
- Tasks with a To do → In progress → Completed work log
- Public profile pages with public skills, evidence, achievements, projects and a public work log
- Public candidate discovery by skill, hiring role, career track, experience level,
  work arrangement, availability and location, sortable by newest or most evidence
- Experience level and work arrangements (remote / hybrid / onsite) on profiles
- A private recruiter shortlist with notes only the owning recruiter can read
- Meeting requests where a recruiter proposes a time and only the candidate can
  accept or decline; changing an accepted meeting requires a fresh response
- Self-service account deletion that removes the Supabase Auth user and, by
  cascade, the profile plus every owned project, task, skill, achievement,
  evidence link, shortlist entry and meeting

Streaks, focus-sharing, rankings, job listings and monetization are later phases.

## Requirements

- Node.js 24 or newer
- npm 11 or newer
- A Supabase project for the running application

## Environment

Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

`.env.local` is gitignored. Never commit real project values. The optional
`SUPABASE_SERVICE_ROLE_KEY` is server-only and must never use the
`NEXT_PUBLIC_` prefix or be imported into client code.

Applying migrations additionally needs a Postgres connection string, read from
`DATABASE_URL` in `.env.local` or the environment. It is used only by
`scripts/apply-migrations.ps1`, is never sent to the browser, and must never use
the `NEXT_PUBLIC_` prefix.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification

```bash
npm test
npm run typecheck
npm run lint
npm run format:check
npm run build
```

The application unit tests run with Vitest. The database security suites are
plain SQL and are run manually against a development database; see
[Database migrations](#database-migrations).

## Database migrations

Migrations live in `supabase/migrations/` and are applied in this order:

1. `20261021000000_profiles_and_roles.sql` — M1 authentication foundation
2. `20261021120000_candidate_profile.sql` — M2 candidate profile and public projection
3. `20261021130000_projects.sql` — M3 project records and discovery
4. `20261021140000_reserve_projects_handle.sql` — reserves the `/projects` handle
5. `20261021150000_phase2_evidence.sql` — M4 Phase 2 evidence profile
6. `20261021160000_tasks.sql` — M5 tasks and the public work log
7. `20261021170000_recruiter_tooling.sql` — M6 experience level, work modes, evidence counts and the private recruiter shortlist
8. `20261022100000_meetings.sql` — M7 meeting requests with candidate consent
9. `20261022120000_delete_account.sql` — M8 self-service account deletion

Rules:

- Apply them in order against a development database first.
- Back up hosted data before applying anything to a hosted environment.
- M4 expects M1–M3 to already be applied.
- M5 expects M1–M4 to already be applied.
- M6 expects M1–M5 to already be applied.
- M7 expects M1–M6 to already be applied.
- M8 expects M1–M7 to already be applied. It asserts that the whole owned data
  graph still cascades before it creates the deletion function, so a changed
  foreign key fails the migration instead of leaving a half-working delete.
- The Phase 2 application routes depend on M4, `/account/tasks` depends on M5,
  `/account/shortlist` and the discovery filters depend on M6,
  `/account/meetings` plus the profile meeting panel depend on M7, and
  `/account/settings` depends on M8; they will not work against a database that
  only has the earlier migrations.

### Applying with the script

`scripts/apply-migrations.ps1` applies every pending migration in order and
records each one in `supabase_migrations.schema_migrations`, so re-running it
only applies what is still missing:

```bash
npm run db:plan            # show pending vs applied, read-only
npm run db:apply           # apply pending migrations
npm run db:apply:verify    # apply pending migrations, then run the SQL suites
```

The script reads `DATABASE_URL` from `.env.local` (or the environment) and finds
`psql` on `PATH` or in the standard PostgreSQL install directories. To replay a
single migration, delete its ledger row and re-run:

```sql
delete from supabase_migrations.schema_migrations where version = '20261021170000_recruiter_tooling.sql';
```

The script validates the connection string before using it. psql splits on the
first `@`, so a password containing `@`, `[`, `]`, `/`, `?` or `#` must be
percent-encoded, or copied pre-encoded from Supabase → Connect → Session pooler.
The script rejects such a string instead of failing later with a DNS error.

## Database security tests

The SQL suites are transactional and end with `ROLLBACK`, so they are safe to
run in a disposable development database:

- `supabase/tests/m2_rls.sql` — run after M2, before M4 changes the public view shape
- `supabase/tests/m4_rls.sql` — run after M4
- `supabase/tests/m5_rls.sql` — run after M5
- `supabase/tests/m6_rls.sql` — run after M6
- `supabase/tests/m7_rls.sql` — run after M7
- `supabase/tests/m8_rls.sql` — run after M8

`m2_rls.sql` asserts the twelve-column M2 view, so it stops being valid once M4
widens `public_profiles`. Everything else can be run against an M1–M8 database.

Run them as the `postgres` role, for example:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/m2_rls.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/m4_rls.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/m5_rls.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/m6_rls.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/m7_rls.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/m8_rls.sql
```

They exercise the real `anon` and `authenticated` roles, RLS policies,
column-level grants, ownership checks and public views.

Do not run these suites against the hosted/production project: they create
temporary `auth.users` rows (rolled back at the end) and assume a dedicated
database. Use a disposable cluster or a separate development project instead.

## Security model

- Base tables are private by default and protected by row-level security.
- Public pages read allowlisted projection views, never the base tables.
- Skills and achievements are private until their owner publishes them.
- Public evidence is shown only when the skill, the parent profile and the
  linked project or achievement are all public.
- Evidence is labelled by provenance: `self_reported`, `imported` or `verified`.
- Tasks are public by default; a per-task private switch and an unpublished
  profile are the hide paths, and `completed_at` is stamped by the database.
- Recruiter shortlist entries are private: RLS restricts every read and write to
  `recruiter_id = auth.uid()`, `anon` has no privileges at all, and the
  shortlisted candidate can never see the entry or its note.
- Meetings are private to their two participants and are never public. A row is
  created only as `proposed`; the database rejects any other insert state, and
  only the candidate can move it to `accepted` or `declined`. Only `accepted`
  means confirmed. A material edit to an accepted meeting is refused unless the
  recruiter re-proposes it, which clears `responded_at` so consent is given
  again. Cancelling is a status change; there is no `DELETE` grant.
- `public.meeting_participants` gives each side only the other party's id,
  handle, display name, headline, avatar and role. It is authenticated-only,
  owner-owned (`security_invoker=false`) and filtered by `auth.uid()`, because
  recruiters are usually not public.
- Account deletion is one no-argument `SECURITY DEFINER` function,
  `public.delete_my_account()`. It only ever deletes `auth.uid()`, so a crafted
  RPC call cannot name another user. `EXECUTE` is revoked from `PUBLIC` and
  `anon` and granted only to `authenticated`, and the function pins an empty
  `search_path`.
- Deletion removes the `auth.users` row, which cascades to `public.profiles` and
  every owned row. The migration asserts that each of those foreign keys is
  still `ON DELETE CASCADE`, so a future schema change fails loudly instead of
  leaving orphaned data. The operation is immediate and irreversible; there is
  no grace period, restore path or export.
- Rows _about_ the deleted user that other people created — shortlist entries and
  meetings that reference the profile or handle — disappear with the same
  cascade. No other account, profile or unrelated row is modified. The settings
  page states this before the user confirms.
- "Most evidence" ordering is derived only from public projects, skills and
  tasks. Shortlist entries, notes, meetings, payment and sponsorship never
  influence ordering.
- Column-level grants keep server-owned fields such as `source`, `role`,
  `completed_at` and `published_at` out of client writes.

## Project structure

```text
src/
  app/                 App Router routes, server actions and global styles
  components/          Landing, layout, profile, project and evidence UI
  content/             Typed landing copy and sample data
  lib/                 Supabase clients, queries, formatting and validators
supabase/
  migrations/          Ordered, manually applied SQL migrations
  tests/               Transactional RLS and ACL verification suites
scripts/
  apply-migrations.ps1 Ledger-driven migration runner (npm run db:apply)
```
