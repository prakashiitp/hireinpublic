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
- Public candidate discovery by skill, hiring role, career track, availability and location

Streaks, focus-sharing, recruiter tooling and rankings are later phases.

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

Migrations live in `supabase/migrations/` and are applied manually in this
order:

1. `20261021000000_profiles_and_roles.sql` — M1 authentication foundation
2. `20261021120000_candidate_profile.sql` — M2 candidate profile and public projection
3. `20261021130000_projects.sql` — M3 project records and discovery
4. `20261021140000_reserve_projects_handle.sql` — reserves the `/projects` handle
5. `20261021150000_phase2_evidence.sql` — M4 Phase 2 evidence profile
6. `20261021160000_tasks.sql` — M5 tasks and the public work log

Rules:

- Apply them in order against a development database first.
- Back up hosted data before applying anything to a hosted environment.
- M4 expects M1–M3 to already be applied.
- M5 expects M1–M4 to already be applied.
- The Phase 2 application routes depend on M4, and `/account/tasks` depends on
  M5; they will not work against a database that only has M1–M3.

## Database security tests

The SQL suites are transactional and end with `ROLLBACK`, so they are safe to
run in a disposable development database:

- `supabase/tests/m2_rls.sql` — run after M2, before M4 changes the public view shape
- `supabase/tests/m4_rls.sql` — run after M4
- `supabase/tests/m5_rls.sql` — run after M5

Run them as the `postgres` role, for example:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/m2_rls.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/m4_rls.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/m5_rls.sql
```

They exercise the real `anon` and `authenticated` roles, RLS policies,
column-level grants, ownership checks and public views.

## Security model

- Base tables are private by default and protected by row-level security.
- Public pages read allowlisted projection views, never the base tables.
- Skills and achievements are private until their owner publishes them.
- Public evidence is shown only when the skill, the parent profile and the
  linked project or achievement are all public.
- Evidence is labelled by provenance: `self_reported`, `imported` or `verified`.
- Tasks are public by default; a per-task private switch and an unpublished
  profile are the hide paths, and `completed_at` is stamped by the database.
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
```
