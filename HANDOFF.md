# HireInPublic — Project Handoff

Last updated: 2026-10-22  
Project location: `C:\Users\Prakash Kumar Jha\Desktop\hireinpublic`

## Current status

Phases 2, 3, the Phase 5 core recruiter tooling, meeting requests with candidate
consent and self-service account deletion are implemented and verified locally.
The application now covers signup, onboarding, candidate profiles, projects,
skills, achievements, linked evidence, expanded public profile pages, a public
work log with tasks, recruiter-first candidate discovery, a private recruiter
shortlist with notes, a consent-gated meeting request flow and permanent account
deletion.

- All application checks pass: `npm test` (9 files, 100 tests), `npm run typecheck`,
  `npm run lint`, `npm run format:check` and `npm run build`.
- Migrations M1 through M8 apply cleanly to PostgreSQL 18.
- M6, M7 and M8 are re-runnable.
- The M2 RLS suite passes against an M1–M3 database.
- The M4, M5, M6, M7 and M8 RLS/ACL/view suites pass against an M1–M8 database.
- `scripts/apply-migrations.ps1` is ledger-driven and was verified end to end
  (first run applied 7 migrations, second run skipped all 7; M7 and M8 applied
  separately afterwards).
- **All nine migrations (M1–M8) are applied to the hosted Supabase project**
  `dzmwysryiuyifjdykgpu`, recorded in `supabase_migrations.schema_migrations`
  (9 rows). Verified afterwards with psql (9 tables, 7 public views,
  `public_profiles` still at 18 columns with `security_invoker = false`,
  `meetings` with RLS and 3 participant policies, no DELETE privilege,
  `meeting_participants` owned by `postgres` with `security_invoker=false`,
  `delete_my_account()` with zero arguments, `security definer`, an empty
  `search_path`, `anon` denied and `authenticated` allowed) and with PostgREST
  using the publishable key (`meetings`, `meeting_participants` and
  `delete_my_account` all return `401 / 42501` for anon).
- `npm run db:plan` now reports `0 pending, 9 already recorded`.
- Nothing has been deployed.
- Focus sessions, streaks, ranked lists, jobs and monetization are not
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

7. **M7 — Meeting requests with candidate consent**
   `20261022100000_meetings.sql`
   `public.meeting_status` enum, the private `meetings` table, the
   `guard_meeting()` consent triggers, participant-only RLS, client ACLs and the
   authenticated `public.meeting_participants` projection.

8. **M8 — Self-service account deletion**
   `20261022120000_delete_account.sql`
   The no-argument `public.delete_my_account()` function, its ACLs and
   fail-closed assertions that the owned data graph cascades from
   `auth.users`.

## M8 account deletion implementation

- **One function, no parameters** — `public.delete_my_account()` reads
  `auth.uid()` and deletes that one `auth.users` row. A caller cannot name
  another id because there is no argument to name it with. Without a session it
  raises `42501` before touching anything.
- **Authorized at both layers** — `EXECUTE` is revoked from `PUBLIC` and `anon`
  and granted only to `authenticated`; the server action also requires a live
  `getUser()` session. The function is `security definer` because
  `authenticated` has no privilege on `auth.users`, pins `search_path = ''` and
  schema-qualifies every identifier.
- **The whole owned graph cascades** — deleting the auth row cascades to
  `public.profiles`, then to `projects`, `skills`, `achievements`,
  `skill_evidence`, `tasks`, `recruiter_shortlist` and `meetings`. M8 refuses to
  apply unless every one of those foreign keys is still `ON DELETE CASCADE`, and
  asserts the definer can `DELETE` from `auth.users`, so a drift in any of them
  fails the migration instead of leaving a half-working delete.
- **Rows about the user go too** — shortlist entries and meetings created by
  other recruiters reference `profiles.id` or `profiles.handle`, so they are
  removed by the same cascade. The candidate's own shortlist and meetings are
  removed by their `recruiter_id` foreign key. No other account or unrelated row
  changes, and records are never reassigned to another user.
- **Auth cleanup** — the auth identities, sessions, refresh tokens, MFA factors
  and one-time tokens referencing the user cascade. `auth.scim_users` is the one
  exception: its FK is `ON DELETE SET NULL`, so a SCIM directory entry is kept but
  detached.
- **Server-derived confirmation** — `/account/settings` asks the user to type
  their own handle (or `DELETE` if they have no handle) and tick an
  acknowledgement. The expected phrase comes from `getOwnProfile()` on the server,
  never from the form, and both checks are re-run in the server action. The
  client-side `required` attributes are only a convenience.
- **Immediate sign-out** — after the RPC succeeds the action calls
  `signOut()` (auth-js clears the local session even if the endpoint answers
  401/403 because the user is already gone) and redirects to
  `/?account=deleted`, where the landing page shows a one-line confirmation.
- **No raw database errors** — only static messages are shown. Codes `42501`,
  `P0002`, `42883` and `PGRST202` map to specific sentences; everything else gets
  the same safe "nothing was changed" message.

## M7 meeting requests implementation

- **Consent in the schema** — a request can only be inserted as `proposed`.
  `guard_meeting()` rejects any other insert state and rejects a non-null
  `responded_at`, so no client can create a confirmed meeting.
- **Only the candidate answers** — an update by the candidate may only set
  `status` to `accepted`, `declined` or `cancelled`, and may not touch the
  details. Only `accepted` means confirmed; `responded_at` is stamped by the
  trigger.
- **The recruiter proposes, never confirms** — an update by the recruiter may
  only set `proposed` (new time) or `cancelled`. Attempting `accepted` raises
  `42501`.
- **Fresh consent on material change** — editing the title, agenda, start,
  duration or link of an `accepted` meeting is refused unless the same update
  sets it back to `proposed`, which clears `responded_at`.
- **Closed is closed** — `declined` and `cancelled` cannot be accepted later or
  cancelled twice; a recruiter must re-propose with a changed time, and then the
  candidate answers again.
- **No hard deletes** — cancelling is a status change. `authenticated` has no
  `DELETE` grant and the table has no DELETE policy.
- **Validation mirrors the database** — `src/lib/validation/meeting.ts` enforces
  a 3–120 character single-line subject, a 1,000-character agenda, a start at
  least five minutes and at most a year ahead, a 15–90 minute offered duration
  (15-minute steps in SQL) and an https-only joining link.
- **Time handling** — `starts_at` is a `timestamptz`. The form converts the
  browser's local `datetime-local` value to an ISO instant before submitting, so
  the server never guesses a timezone. Each participant sees the time on their
  own clock, with a UTC fallback on first paint.
- **Counterparty identity** — recruiters are usually private, so a candidate
  cannot read their profile row. `public.meeting_participants` exposes only the
  id, handle, display name, headline, avatar and role of people the caller shares
  a meeting with. It is authenticated-only and filtered by `auth.uid()`.
- **UI** — `/[handle]` has a propose-a-meeting panel (signed-out prompt, own
  profile hidden, existing open request shown with its real status);
  `/account/meetings` lists incoming and outgoing requests with accept, decline,
  cancel and reschedule controls; `/account` links to it with an
  awaiting-response badge.
- **No ranking impact** — meetings are never public and never feed discovery
  ordering or `evidence_score`.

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
- `meetings` is participant-only: the select/update policy matches
  `recruiter_id = auth.uid()` or the caller's own profile handle matching
  `candidate_handle`; insert requires `recruiter_id = auth.uid()`. `anon` holds
  no privilege, and there is no DELETE policy or grant.
- The candidate is referenced by `candidate_handle` (FK to `profiles.handle`,
  `on update cascade`), matching the shortlist, so a rename follows and an
  unpublish keeps the record.
- `guard_meeting()` is `security definer` with `set search_path = ''` so it can
  resolve the candidate's profile id without widening the caller's reads. It
  raises only static messages and is not executable by clients.
- `public.meeting_participants` is owned by `postgres` with
  `security_invoker = false` and filters on `auth.uid()`; M7 asserts the owner
  can bypass RLS, the column list is exactly six columns and `anon` cannot read
  it. No other public view references `meetings`.
- Meetings never expose an email address, and the joining link is only shown to
  the two participants.
- `public.delete_my_account()` is the only client-callable path to `auth.users`.
  It takes no arguments, deletes only `auth.uid()`, and is executable only by
  `authenticated`; `anon` and `PUBLIC` are denied. The migration asserts the ACLs,
  the definer's `DELETE` privilege, the empty `search_path` and every cascade it
  depends on.
- Deletion is an ordinary transactional `DELETE`, so a failure leaves the account
  untouched. There is no soft-delete flag, no scheduled purge and no restore.
- M4, M5, M6, M7 and M8 each end with fail-closed assertions covering view shape,
  RLS, policies, constraints, triggers and ACLs.

## Verification performed

- `npm test` — 9 files, 100 tests passing (14 new account-deletion validation
  tests).
- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm run build` — passed; routes include `/onboarding`, `/account/tasks`,
  `/account/shortlist`, `/account/meetings`, `/account/settings`,
  `/account/evidence`, `/account/profile`, `/account/projects`, `/[handle]`,
  `/candidates` and `/sign-in`.
- Disposable PostgreSQL 18 cluster (port 55433, throwaway data directory):
  - M1 → M8 applied in order, with Supabase-compatible `auth` stubs.
  - M6, M7 and M8 re-run successfully (idempotent).
  - `supabase/tests/m2_rls.sql` passed against an M1–M3 database.
  - `supabase/tests/m4_rls.sql` through `m7_rls.sql` passed against an M1–M8
    database.
  - `supabase/tests/m7_rls.sql` passed against an M1–M8 database: proposal
    lifecycle, past / far-future / bad-duration / bad-link / private / unknown /
    self rejection, duplicate open slot, recruiter cannot accept, reschedule
    clears the response, accept stamps `responded_at`, accepted cannot be
    declined, unrelated-user isolation, six-column participant projection,
    material edit of an accepted meeting requires re-proposal, no-op update
    rejected, cancel is a status change, no `DELETE`, a closed slot is
    re-requestable and anon is fully closed.
  - `supabase/tests/m8_rls.sql` passed: zero-argument signature, security
    definer, empty `search_path`, definer can delete auth users, anon denied,
    direct `auth.users` delete denied, A deletes only themself, every owned row
    (project, skill, achievement, evidence, task) is gone, shortlist entries and
    meetings by and about A are gone, B and C survive untouched, the unrelated
    B → C shortlist row remains, a second call with a stale token raises
    `P0002`, and the deleted handles are free.
- `scripts/apply-migrations.ps1` verified end to end: first run
  `Applied 7, skipped 0`, second run `Applied 0, skipped 7`; the M7 and M8
  migrations were then applied separately (`Applied 1, skipped 7` and
  `Applied 1, skipped 8`) with the suites green.
- `npm run db:plan` verified both without a credential (prints the plan, no
  database contact) and with one (read-only ledger check, `0 pending,
9 already recorded`).
- Hosted Supabase project, after `npm run db:apply`:
  - Ledger has 9 rows; `db:plan` reports nothing pending.
  - Tables: `achievements`, `meetings`, `profiles`, `projects`,
    `recruiter_shortlist`, `reserved_handles`, `skill_evidence`, `skills`,
    `tasks`.
  - Views: `meeting_participants`, `public_achievements`, `public_profiles`,
    `public_projects`, `public_skill_evidence`, `public_skills`, `public_tasks`.
  - `public_profiles` still has 18 columns in the expected order with
    `security_invoker = false`.
  - `meetings` has RLS enabled (not forced), exactly three policies (SELECT,
    INSERT and UPDATE, none DELETE), `anon` has no table privilege, and
    `authenticated` can insert `starts_at` but not `status`, and can update
    `status` but not `recruiter_id`.
  - `meeting_participants` is owned by `postgres`, has
    `{security_invoker=false}` and is not readable by `anon`.
  - `delete_my_account()` has zero arguments, `prosecdef = true`,
    `proconfig = {"search_path=\"\""}`, owner `postgres`,
    `anon_exec = false`, `authenticated_exec = true`, `PUBLIC` denied, and the
    owner can `DELETE` from `auth.users`. `public.profiles.id` still cascades
    from `auth.users`.
  - PostgREST with the publishable key: `meetings` returns `401` with code
    `42501`, `meeting_participants` returns `401` with code `42501`, and
    `POST /rest/v1/rpc/delete_my_account` returns `401` with code `42501`.
  - The real hosted account was **not** deleted: the project still has 1 auth
    user and 1 profile, and the function was never invoked with a user token.
- Dev server smoke: `/`, `/candidates`,
  `/candidates?level=entry&mode=remote&sort=evidence` and `/sign-in` return
  `200`; `/account/meetings` and `/account/settings` redirect to sign-in when
  signed out.

## Known limitations

1. **Discovery is empty until someone publishes.** The hosted project has one
   auth user whose profile has no handle and is private, so `public_profiles`
   returns zero rows and `/candidates` and the landing showcase show their empty
   states. That is correct behaviour, not a bug.
2. **The hosted schema was not exercised by the SQL suites.** The M4–M8
   suites insert temporary `auth.users` rows (rolled back) and are meant for a
   dedicated database, so they ran on the disposable cluster, not on the hosted
   project. The hosted project was verified structurally with psql and
   PostgREST instead.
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
8. **Meeting requests have no notifications.** There is no email or push; a
   candidate only sees a request on `/account/meetings` (the `/account` badge
   shows the count). A production release needs a notification path.
9. **Meetings have no calendar integration.** Times are stored as absolute
   instants and each side sees them on their own clock, but there is no timezone
   picker, no ICS export, no recurring meetings and no reminder. The joining link
   is a plain https URL the recruiter supplies; the product does not host a call.
10. **Meetings are not rate-limited.** The database blocks duplicate open slots
    and validates the content, but a determined recruiter could still send many
    requests to different times. Add a per-candidate cap before opening this up
    publicly.
11. **A candidate cannot counter-propose.** Declining and letting the recruiter
    reschedule is the only flow today.
12. **Account deletion is immediate and irreversible.** There is no grace period,
    no soft-delete window, no email confirmation step and no data export before
    deletion. The typed-handle confirmation and the acknowledgement are the only
    safeguards. A production release may want a short recovery window or an
    export, but either would change the privacy promise, so it needs a product
    decision first.
13. **Deletion also removes other people's records about the user.** Shortlist
    entries and meetings created by recruiters reference the deleted profile or
    handle and are removed by the cascade, so a recruiter's note disappears
    without notice. This is intentional: keeping a record that points at a
    deleted person would defeat the deletion. The settings page warns the user
    about it.
14. **Deletion only covers data in this database.** Repository links, demo sites
    and avatar URLs are external, so nothing is removed from GitHub or any other
    host. There are no Supabase Storage objects today; if uploads are added
    later, the deletion function must also clear the user's storage prefix.

## Exact next steps

1. **Smoke the flows on the hosted project** (all nine migrations are applied):
   sign up → onboarding (pick a handle) → profile save with experience level and
   work arrangements → add a project, skills/achievements and evidence → create
   a public task → confirm the profile appears at `/candidates` and that
   `?level=...&mode=...&sort=evidence` filters and orders correctly.
2. **Exercise the recruiter side** with a second account: save a candidate from
   `/[handle]`, open `/account/shortlist`, edit the private note, then unpublish
   the candidate and confirm the entry survives but the profile link is gone.
3. **Exercise the meeting flow** with two accounts: propose a meeting from the
   candidate's profile, confirm it appears as `proposed` on both
   `/account/meetings` pages, accept it as the candidate, then reschedule it as
   the recruiter and confirm it drops back to `proposed` with the confirmation
   cleared.
4. **Exercise deletion with a throwaway account** — never with the real hosted
   account: create a second account with data and a second recruiter who
   shortlists it, open `/account/settings`, confirm the wrong phrase is rejected,
   then delete it and verify the auth user, profile, rows and the recruiter's
   shortlist entry are gone, the recruiter's own account is intact, and the
   landing page shows the deleted notice.
5. **Run the SQL suites on a disposable database** — not on the hosted project.
   `npm run db:apply:verify` against a throwaway cluster; `m2_rls.sql` only runs
   on a database stopped at M1–M3.
6. **Commit** the M8 work when approved. Nothing has been pushed or deployed yet.
7. **Continue with the remaining later phases** — focus sessions, ranked lists,
   jobs and monetization. Payment and sponsorship must never influence discovery
   ordering.
