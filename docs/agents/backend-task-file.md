# FlexiKeys — clean backend, built by a parallel team of agents — task file for Claude Code

**Written 17 Dec 2026** from the code on `main` (last commit `f3959ea`, B177) and Bekzod's request of 17 Dec 2026.

**What changed since the 15 Dec file** (`docs/agents/task-file.md`): the team did not approve the new design, and a new
one comes in 2–3 days. So the backend clean-up (**B174**) no longer waits for B173. It starts **now**, it touches
**only `apps/api/`**, and it runs with **several coder agents at the same time**. This file replaces Part 2 of
`docs/agents/task-file.md`. Everything else in that file (B173, B175, B170, B171) stays as it is.

**Number:** the ground work was written as B179. That number was already used on 17 Dec for the Firefox fix (branch
`redesign`), so it is **B181** everywhere here.

**On Bekzod's Windows laptop:** `main` is checked out in `Desktop\FlexiKeys\flexikeysweb-api` (a git worktree; the
folder `flexikeysweb` stays on `redesign`). Set `$env:PYTHONUTF8='1'` and write `uv run --with tzdata pytest …` and
`uv run --with tzdata alembic check`. `apps/api/.env` is not in git: copy it into each new worktree.

Tasks in this file:

| Task | What | Status |
|---|---|---|
| `B181` | Ground work so agents can run in parallel: `core/` package, one public door (`service.py`) per module for what other modules use, test isolation per agent, an architecture test | new |
| `B174` | Clean backend: every module split into router / schemas / service / repository, documented | exists in `TASKS.md`; change its `Needs:` line from `B173` to `B181` |
| `B180` | App-ready additions for the Android app (Capacitor shell around flexikeys.org): versioning rules, an app config address | new, **only after Bekzod's yes at BSTOP 4** |

If a number is taken when you start, use the next free one everywhere and say so in the first report.

---

## 0. The non-negotiables (read twice)

1. **The API does not change.** `apps/api/openapi.json` stays **byte-identical** through B181 and B174. Same paths,
   methods, bodies, camelCase field names, status codes and error codes. This is what keeps the website working today
   and lets the new design (B173) plug in later without touching the backend.
2. **The database does not change.** No new migration, `uv run alembic check` clean. Never edit a pushed migration.
3. **No file under `apps/web/` changes.** The website is being redesigned in parallel on branch `redesign`. Backend
   work must never create a conflict there.
4. **Entry points and env variables stay**: `app.main:app`, `app.worker.WorkerSettings`, `python -m app.cli …`
   (Docker and `deploy/` use them), every env variable name.
5. **No test is deleted or weakened.** Tests may be moved, split or have their import lines updated. Record the
   test baseline first (B181 step 1): the rule is "no new failures", not "zero failures".
6. **No new package** (in `pyproject.toml` or `uv.lock`) without Bekzod's yes.
7. The 7 product rules in `CLAUDE.md` stay enforced exactly where they are enforced today. Moving a rule check is
   fine; dropping or loosening one is a blocker. Rule 6 (one family never sees another family's child) is checked by
   `tests/test_other_family.py` and `tests/test_access.py` after every merge.
8. Keys and passwords never go into git or chat. The repository is public.

---

## 1. The team

| Role | File | Model / effort | Does | Never does |
|---|---|---|---|---|
| **Lead** (main session) | — | Opus 5.5, high (Bekzod may use `/model` and `/effort` to change it) | Splits work, starts workers, owns the shared files (§3), merges every branch into `main`, runs the gates after each merge, keeps `PROGRESS.md`, stops at every BSTOP. | Writes module code. |
| **fk-architect** | `.claude/agents/fk-architect.md` (exists) | Opus 5.5 / max | Writes `docs/architecture/B174-plan.md` (one section per module) and `docs/architecture.md`; reviews each worker's diff against the plan. | Changes files under `apps/`. |
| **fk-api-coder** | `.claude/agents/fk-api-coder.md` (**new**) | Opus 5.5 / high, **own git worktree** | Restructures the modules the lead names, inside its own folder(s) only, runs that module's tests and the architecture test, commits on its own branch. | Touches a shared file, another module's folder, `apps/web/`, `openapi.json`, migrations. |

Several **fk-api-coder** workers run at once, each in its own worktree. **Start with 2 at a time; go to 3 only if
Bekzod says his usage allows it.** Never more than 3: each Opus worker uses the 5-hour budget on its own.

fk-designer and fk-coder (B173) keep working on the design on branch `redesign` when the new design arrives; they
never touch `apps/api/`.

### The new agent file `.claude/agents/fk-api-coder.md`

Checked 17 Dec 2026 against https://code.claude.com/docs/en/sub-agents: `isolation: worktree` runs the agent in a
temporary git worktree that **branches from the default branch (`main`)**, not from the lead's HEAD. That is why every
merge goes into `main` (see §4) and why the worker's first step is `git rebase main`.

```markdown
---
name: fk-api-coder
description: FlexiKeys backend coder for B181/B174. Use to restructure one or more named modules of apps/api into router/schemas/service/repository, in its own worktree. Never edits shared files.
model: claude-opus-5-5
effort: high
isolation: worktree
disallowedTools: Agent
---
You are a FlexiKeys backend coder. Read docs/agents/backend-task-file.md §0, §3 and §5, then the section of
docs/architecture/B174-plan.md for your module(s). Nothing else unless the step needs it.

Start: `git rebase main`, then `git switch -c b174-<module>`. In apps/api/: `uv sync`. Set your test slot, which the
lead gives you (FK_TEST_SLOT=1, 2 or 3), on every pytest run: `FK_TEST_SLOT=<n> uv run pytest …`.

You may change ONLY: apps/api/app/modules/<your module>/**, the tests that are named after your module
(tests/test_<module>*.py), and import lines in other test files for names your module moved. Anything else, including
another module's public door (service.py) or any file in §3 "Lead only", is a question for the lead: stop and ask.

The API must stay byte-identical and the database unchanged (§0). If the plan is unclear or wrong, stop and ask the
lead; never invent structure. Commit per module: `refactor: B174 <module> into router/schemas/service/repository`.
Before your last commit run the §5 checks. Report in at most 10 lines: branch, commits, test results, anything left.
```

Copy the file also to `Desktop\FlexiKeys\.claude\agents\` (the 16 Dec note in `PROGRESS.md`: agents are found only in
the start folder and above).

**Start the lead inside the repository folder for this job** (not in `Desktop\FlexiKeys`), because worktrees need
the session to be in the git repository:

```bash
cd Desktop/FlexiKeys/<repo folder>
claude
```

and type: *"Read docs/agents/backend-task-file.md and do B181, then go on until the first BSTOP."*

---

## 2. The target structure (frame; fk-architect writes the full plan)

```
apps/api/app/
  main.py              # builds the app, includes routers (entry stays app.main:app)
  worker.py            # arq jobs (entry stays app.worker.WorkerSettings)
  cli.py               # entry stays python -m app.cli
  models.py            # imports every table for Alembic (stays)
  core/                # moved from app/*.py in B181:
    settings.py db.py errors.py logs.py crypto.py storage.py redis.py schemas.py (ApiModel) time.py (TASHKENT)
  modules/<name>/
    __init__.py
    router.py          # HTTP only: path, dependencies, call the service, return a schema. No select(), no rules.
    schemas.py         # this module's request/response classes (ApiModel)
    service.py         # the rules, in order. Also the module's PUBLIC DOOR: the only file other modules may import.
    repository.py      # every database query of this module (the only place with select/insert/update/delete)
    models.py          # SQLAlchemy tables (exists; table definitions do not change)
    <domain>.py        # pure logic that already lives apart (engine.py, safety.py, questionnaire.py, otp.py…) stays
    README.md          # 5–15 lines: what it is for, its addresses, who calls it, which product rules it enforces
```

Rules (the architecture test in B181 checks 1–3 automatically, so parallel agents cannot drift):

1. **Direction:** router → service → repository → models. Another module is used **only through its `service.py`**
   (or a pure `<domain>.py`), never its router or repository. Only `main.py` imports routers.
2. `router.py` has no `select(`, `insert(`, `update(`, `delete(`, `db.execute`. `repository.py` has no `fastapi`
   import. `service.py` imports nothing from `fastapi` except `BackgroundTasks` if needed; it raises `AppError`.
3. No module imports `app.settings`, `app.db`, … from the old paths after B181 (use `app.core.*`).
4. Plain async functions, not classes (`children.service.get_visible_child(db, user, child_id)`), the same style in
   every module. One-line docstring per public function saying **why**; product rule number in a comment where a
   rule is enforced (`# product rule 6`).
5. Functions ≤ ~50 lines, files ≤ ~350 lines as a guide. Split by meaning, not by count.
6. Keep `require_child_access`, `CurrentUser`, `Admin` and `AppError(409, "code")` patterns.
7. Remove dead code only with proof (grep + tests), and list it in the commit message.

---

## 3. Who may change which file (this is what prevents conflicts)

| Files | Owner |
|---|---|
| `TASKS.md`, `CLAUDE.md`, `docs/agents/PROGRESS.md`, `docs/agents/*.md` | **Lead only** |
| `apps/api/app/main.py`, `worker.py`, `cli.py`, `models.py`, `app/core/**` | **Lead only** (after B181 they rarely change) |
| `apps/api/tests/conftest.py`, `tests/test_architecture.py`, `tests/test_openapi.py`, `tests/test_other_family.py`, `tests/test_access.py`, `tests/test_delete.py`, `tests/test_export.py` | **Lead only** |
| `apps/api/openapi.json`, `migrations/**`, `pyproject.toml`, `uv.lock`, `Dockerfile`, `compose.yaml`, `deploy/**`, `.github/**` | **Nobody** (must not change) |
| `apps/web/**` | **Nobody** in this file (the design team's) |
| `docs/architecture/**`, `docs/architecture.md` | fk-architect |
| `apps/api/app/modules/<m>/**`, `tests/test_<m>*.py` | the one fk-api-coder the lead gave module `<m>` |
| Another module's `service.py` **signatures** (the public door) | Frozen after B181. A change goes through the lead as its own tiny commit on `main`; running workers then `git rebase main`. |

Test files and their module: `test_auth_*`, `test_second_step`, `test_mail_*`, `test_sms_*`, `test_invite_sms` → auth;
`test_accounts_*`, `test_admin_*`, `test_helpers` → accounts; `test_children*`, `test_child_consents` → children;
`test_billing_*`, `test_free_limits` → billing; `test_plan_*`, `test_plans_*` → plans; `test_play_*` → play;
`test_today_*` → today; `test_intake_*`, `test_questionnaire` → intake; `test_therapist*` → therapists;
`test_assistant_*`, `test_summaries` → assistant; `test_videos_*`, `test_approved_only` → videos;
`test_bookings`, `test_clinic_slots`, `test_places_*`, `test_visit_reminders` → places; `test_kits` → kits;
`test_clips` → clips; `test_console` → console; `test_pilot` → pilot; `test_health` → health, `test_health_encryption` → intake;
`test_client_log` → client_log; `test_feedback` → console.
Any test file not listed is **lead only**.

---

## 4. Branches and merging

- Each worker works on `b174-<module>` in its own worktree, branched from the latest `main`.
- **Only the lead merges**, into `main`, one branch at a time, in the order of the wave table (§6):
  1. `git switch main && git pull`
  2. `git merge --no-ff b174-<module>` (if it does not apply cleanly, the lead asks that worker to `git rebase main`
     and fix it; the lead never fixes module code itself)
  3. run the **gates** (§5, full set), then `git push`
  4. tell the still-running workers: "main moved, `git rebase main` before your next commit".
- This follows `CLAUDE.md` (work on `main`): every merge keeps the API and behaviour identical and all gates green,
  so `main` is always deployable. **But no deploy during B174** unless Bekzod asks: a deploy is a decision for BSTOP 3.
- Branch `redesign` (B173) never conflicts: it only changes `apps/web/` and docs. When it merges later, the
  backend is already done.

---

## 5. The checks

**Worker checks** (in its worktree, `apps/api/`, before its last commit):

```bash
FK_TEST_SLOT=<n> uv run pytest tests/test_<module>*.py tests/test_architecture.py tests/test_openapi.py
uv run ruff check . && uv run ruff format --check . && uv run mypy app tests migrations
git diff --exit-code main -- openapi.json migrations ../web      # must print nothing
```

**Gates** (the lead, on `main`, after each merge, slot 0):

```bash
uv run pytest                                  # whole suite, compare with the baseline in PROGRESS.md
UPDATE_OPENAPI=1 uv run pytest tests/test_openapi.py && git diff --exit-code openapi.json
uv run alembic check
uv run ruff check . && uv run ruff format --check . && uv run mypy app tests migrations
```

Red gate → the lead reverts the merge commit (`git revert -m 1 <sha>`), pushes, and gives the failure back to the
worker. `main` is never left red.

---

## 6. Steps

### B181 — ground work (the lead + **one** fk-api-coder, no parallel work yet)

1. **Baseline** (lead): `git pull`. Copy this file to `docs/agents/backend-task-file.md`; in
   `docs/agents/task-file.md` replace Part 2 with one line: "Replaced by docs/agents/backend-task-file.md (17 Dec
   2026)". Run the gates; write the test count and the list of known failures into `PROGRESS.md` (16 Dec: 946 passed,
   `test_worker` SIGUSR1 fails on Windows; `test_other_family` was fixed by B177 — check).
2. **TASKS.md** (lead), section 5, and commit `docs: B181/B174 parallel backend plan`:
   ```
   - [ ] **Bekzod** — `B181` Ground work for a parallel backend clean-up: app/core/, one public door (service.py) per module for what others use, a test slot per agent, an architecture test; API and database unchanged (17 Dec 2026)
     - Done when: no module imports another module's router; tests/test_architecture.py green; FK_TEST_SLOT=1 and =2 suites can run at the same time; openapi.json unchanged; gates green
     - Needs: B169
   ```
   and change B174's `Needs: B173` to `Needs: B181`, and its description's end to "(spec: docs/agents/backend-task-file.md)".
3. **Test slots** (lead, `tests/conftest.py`): read `FK_TEST_SLOT` (default `0`). Slot `n` uses database
   `flexikeys_test` (n = 0) or `flexikeys_test_<n>`, Redis `redis://localhost:6380/<1+n>`, S3 bucket
   `flexikeys-test` / `flexikeys-test-<n>` (created by the test setup like today). `TEST_DATABASE_URL` still wins if
   set. Prove it: run `FK_TEST_SLOT=1` and `FK_TEST_SLOT=2` suites at the same time; both green. (PowerShell:
   `$env:FK_TEST_SLOT=1; uv run pytest`.)
4. **`app/core/`** (one fk-api-coder, slot 1): move `settings.py db.py errors.py logs.py crypto.py storage.py redis.py
   schemas.py` into `app/core/`, add `core/time.py` with `TASHKENT` (today it lives in `plans/router.py`). Update every
   import in `app/`, `tests/`, `migrations/env.py` with one scripted replace; leave no shim at the old paths. One
   commit: `refactor: B181 app/core for settings, db, errors, logs, crypto, storage, redis, schemas, time`.
5. **Public doors** (same coder, slot 1). Today modules borrow from each other's routers (found 17 Dec 2026). Move
   each borrowed name into its module's `service.py` (or `schemas.py` for response classes) and have the router
   import it from there. Nothing else in the module changes yet. The list:

   | Module | Moves to `service.py` (`schemas.py` for `*Out`) | Used today by |
   |---|---|---|
   | children | `get_visible_child`, `require_owner`, `forget_files` | plans, play, today, clips, places, privacy, assistant, therapists, kits |
   | billing | `is_pro`, `require_pro`, `plan_of`, `family_of` | plans, play, today, clips, assistant, therapists, kits, accounts |
   | auth | `normalize_email`, `normalize_phone`; `UserOut` → schemas | cli, places, therapists, kits, accounts |
   | therapists | `get_shared_child`, `Therapist` | clips, play, assistant |
   | plans | `create_plan`, `current_plan_of`, `plan_days`, `plan_day_today`, `free_days`, `ai_cost`, `exercise_titles`, `library`; `ReasonOut` → schemas | refine, today, assistant, therapists |
   | play | `speed_is_open`, `tier_tops` | play/progress |
   | accounts | `_check_place` → `check_place` | places, kits |
   | pilot | `link_for` | accounts |
   | privacy | `erase_user`, `purge_files` | accounts/admin, worker |
   | kits / today / videos | `load_kits` / `load_daily_questions` / `add_video_file`, `load_exercises`, `load_placeholders` | cli |

   Re-run `grep -rn "modules\.[a-z_]*\.router import" app tests | grep -v main.py` first: anything new goes in too.
   Commit: `refactor: B181 public doors: modules use each other only through service.py`.
   **From this commit on, the signatures of these functions are frozen** (§3).
6. **Architecture test** (lead writes, `tests/test_architecture.py`, standard library `ast` only, no new package):
   - no file outside `main.py` imports `app.modules.<x>.router`;
   - no module imports another module's `repository`;
   - no import of the old `app.settings`, `app.db`, … paths.
   Rules for *inside* a module (no `select(` in `router.py`, no `fastapi` in `repository.py`) are checked **only for
   modules listed in `DONE_MODULES`** at the top of the test. A worker adds its module to that list in its last
   commit (the one exception to "lead only": that single line).
7. **fk-architect: the plan.** `docs/architecture/B174-plan.md`: the final tree, and **one section per module**
   (what moves to schemas / service / repository, which functions split, the module's README text, risks). Each
   section must stand alone, because each worker reads only its own. Plus a draft of `docs/architecture.md` (§7).
8. Gates green, push, `PROGRESS.md` updated → **BSTOP 1**.

**BSTOP 1 report** (≤ 12 lines): B181 done or not, test baseline, the plan summary in 5 lines, the wave table with
any changes the architect made, the question "2 or 3 workers at once?".

### B174 — modules in waves (workers in parallel)

**Wave 1 — pattern module, 1 worker: `kits`** (288 lines: small, but has routes, queries, rules and an admin part).
The architect reviews it in detail; its shape becomes the example every later worker copies.
→ **BSTOP 2**: Bekzod opens `apps/api/app/modules/kits/` and says if it reads clearly. His comments go into the
plan before wave 2.

**Waves 2–5 — 2 or 3 workers at once.** Each line is one worker; the lead merges top to bottom.

| Wave | Worker 1 (slot 1) | Worker 2 (slot 2) | Worker 3 (slot 3, only if Bekzod said 3) |
|---|---|---|---|
| 2 | billing + pilot | children + privacy | accounts + audit |
| 3 | auth | places + clips | videos + console + health + client_log |
| 4 | plans | intake | today |
| 5 | play | therapists | assistant |

With 2 workers, the third column's job goes to whichever worker finishes first in that wave. A wave starts only when
the wave before it is fully merged and the gates are green (later modules may read the earlier ones as examples).
Inside a wave the modules are independent because they only use each other's frozen public doors.

For each worker the lead gives exactly: module name(s), test slot, plan section path. Example:
*"Module: billing, then pilot. Slot 1. Plan: docs/architecture/B174-plan.md §billing, §pilot."*

The architect reviews each branch **before** the merge (diff only, ≤ 10 numbered points; "OK" if none).

→ **BSTOP 3** after wave 3 (about half): Bekzod says go. → **BSTOP 4** after wave 5 + §7 docs (all).

### §7 — explain the code (fk-architect writes, one fk-api-coder checks every claim against the code)

`docs/architecture.md`, short and plain:
- one Mermaid picture of the layers (router → service → repository → database; modules talk through `service.py`);
- the folder tree with one line per module;
- "follow one request": a parent opens today's task, `GET /api/v1/children/{id}/today` → router → service →
  repository → PostgreSQL → back;
- how to add a new address (6 steps, including `UPDATE_OPENAPI=1` and `npm run typecheck`);
- where each of the 7 product rules is enforced (file + function);
- **API rules for the coming app** (see B180): `/api/v1` never breaks; a breaking change gets a new path
  (`/api/v2/...`) and the old one lives until no app version uses it; new fields are added, never renamed or removed.

The lead updates `CLAUDE.md` "Where things live": the line "New feature = new folder in `app/modules/` with a
`router.py`" becomes "New feature = new folder in `app/modules/` with router / schemas / service / repository, see
`docs/architecture.md`", and the `app/errors.py` path becomes `app/core/errors.py`. Tick B174 in `TASKS.md`.

**BSTOP 4**: Bekzod reads the 12-line report and `docs/architecture.md`, and decides (a) deploy now or with the
design, and (b) B180 yes / no. Before any deploy: the whole site once in live mode on his computer (sign-in,
questionnaire, plan, Child mode), then `deploy/deploy.sh` as usual, then `fk logs api --since 30m` checked by
Bekzod or Azim.

### B180 — app-ready additions (only after Bekzod's yes at BSTOP 4; normal `CLAUDE.md` way on `main`)

What exists already (checked 17 Dec 2026): `auth/session.py` gives the website cookies + CSRF and gives an app a
Bearer access token (15 min) and a refresh token (30 days, one use) in the JSON body; `/api/v1/auth/refresh` takes it
in the body. So a native app could sign in today. The planned Android app is a Capacitor shell that **loads
flexikeys.org**, so it uses the website's cookies and needs very little:

1. `GET /api/v1/app/config` (no sign-in): `{ minAppVersion: string, latestAppVersion: string, features: {…} }`
   from settings (new env variables `APP_MIN_VERSION`, `APP_LATEST_VERSION`, added to `.env.example` and
   `deploy/.env.prod.example`). The shell checks it at start and asks for an update if too old. Additive, so
   `openapi.json` changes only by this address; run `npm run typecheck`.
2. A test that signs in with Telegram, email code and refresh **without** cookies (Bearer only), so a future native
   screen keeps working. Note in `docs/architecture.md` that the Telegram redirect must be tried inside the Android
   WebView before the app ships (a question for that task, not this one).
3. **Not in B180** (write as an open question in `TASKS.md` section 6): push notifications. They need a `devices`
   table (a new migration) and a Firebase account; Bekzod decides when the app exists.

---

## 8. PROGRESS.md, stopping and the 75 % rule

Same as in `docs/agents/task-file.md` Part 0, with two additions to the file:

```markdown
## Workers now
| Worker | Module(s) | Slot | Branch | State |
|---|---|---|---|---|
| 1 | billing + pilot | 1 | b174-billing | building / in review / merged |
## Test baseline
946 passed, known failures: <list>
```

The lead updates it **before** starting each worker and **after** each merge, and commits it on `main`. If a session
dies, the next lead reads `PROGRESS.md` + `git branch --list "b174-*"` + `git log main`, merges what is finished and
green, and restarts only the unfinished workers (their worktrees may be gone; the branches stay).

At every BSTOP: Bekzod looks at claude.ai → Settings → Usage. Under 75 % → "go on". At 75 % → close; next time:
*"Read docs/agents/PROGRESS.md and docs/agents/backend-task-file.md and go on from Next."* With 3 workers running,
the budget goes about 3 times faster: start a wave only if there is room for the whole wave.

**Saving tokens:** pass paths, not contents; each worker reads only §0, §3, §5 and its own plan section; the
architect gets one plan or one review per call; the full test suite runs only at the lead's gates.

---

## Summary of BSTOPs (for Bekzod)

| BSTOP | After | Bekzod does |
|---|---|---|
| 1 | B181 ground work + plan | Read the 12-line report, say "2" or "3" workers, say go |
| 2 | `kits` pattern module | Open the folder, say if it reads clearly |
| 3 | Waves 2–3 (about half) | Say go |
| 4 | Waves 4–5 + docs | Read `docs/architecture.md`; decide deploy now or with the design; B180 yes / no |

The new design can arrive at any time during this: it goes to the design team on branch `redesign` (B173,
`docs/agents/task-file.md` Part 1) and does not wait for, or block, this work.
