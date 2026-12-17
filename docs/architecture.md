# How the FlexiKeys server is built

**Draft of 17 Dec 2026** (commit 35d04b8). The clean-up B174 is not finished. **[B174]** marks what is true only after it.
It becomes true one module at a time: a module is finished when its folder has a `README.md`.

The server is the part behind the website. It keeps the data, checks who may see what, and makes the plans. It is written
in Python (FastAPI) and keeps its data in PostgreSQL. Everything is in `apps/api/`.

## 1. The layers

A request goes down through the layers. The answer comes back up the same way.

```mermaid
flowchart TD
    web["Website or app"] -- "/api/v1/..." --> main["main.py<br/>knows every address"]
    main --> router
    subgraph module["one module, for example plans"]
        router["router.py<br/>the address"] --> service["service.py<br/>the rules"]
        service --> repository["repository.py<br/>the questions to the database"]
        repository --> tables["models.py<br/>the tables"]
    end
    service -- "asks" --> other["service.py of another module,<br/>for example children"]
    tables --> db[("PostgreSQL")]
    jobs["worker.py and cli.py<br/>jobs and commands"] --> service
```

| File | Its one job | What it never does |
|---|---|---|
| `router.py` | The address. Takes the request, calls one service function, gives back the answer. | Decide. Ask the database. |
| `schemas.py` **[B174]** | The shape: which fields come in and go out, and their limits. | |
| `service.py` | The rules. Who may do this, what happens, in which order. Saves everything at the end, in one step. | Know about addresses or cookies. |
| `repository.py` **[B174]** | The questions to the database, one function for each. | Decide. Save. |
| `models.py` | The tables. | |

Why it is split like this: when you look for a rule, there is one place to look. And several people can work on different
modules at the same time.

One module never opens the router or the repository of another one. It asks the other module's `service.py`. Example: plans
asks children, "may this person see this child?" A big module has more service files with a clear name, such as
`play/cards.py`. The module's README says what each file is for **[B174]**.

## 2. The folders

```
apps/api/
  app/
    main.py       starts the server and lists every router
    worker.py     jobs without a visitor: every few minutes, every night, or after a request (the AI's look at a plan)
    cli.py        commands on the server, for example: uv run python -m app.cli load-kits
    models.py     the list of all tables, for the migrations
    core/         shared by all: settings, database, errors, logs, encryption, file storage, Redis, Tashkent time
    content/      data files: exercises, questions, daily questions, kits, games, districts
    modules/      one folder for each subject, see below
  migrations/     every change of the database, in order; one that is pushed is never edited
  tests/          the tests, named after their module
  openapi.json    the description of every address; the website builds its types from it
```

| Module | What it is for |
|---|---|
| `accounts` | people, families, the one helper, staff accounts; who may see what |
| `assistant` | the AI chat, the week in two sentences, the plan explained in words |
| `audit` | the log of who did what |
| `auth` | signing in: code by email, Telegram, SMS for older accounts, the admin's second step |
| `billing` | Free and Pro, the trial, payments that our team takes by hand |
| `children` | the children and their consents |
| `client_log` | one line in the log when a page loads too slowly for somebody |
| `clips` | short films of the child, for the therapist |
| `console` | the admin console: people, numbers, the audit log, switches for features, feedback |
| `health` | is the server alive, and do its database and Redis answer? |
| `intake` | the questions about the child, asked in rounds |
| `kits` | the Home Kit box and its orders |
| `pilot` | the numbers of the pilot, and the links of the centres |
| `places` | "Find help": places, free times of clinics, bookings |
| `plans` | the 4-week plan, and what is in it today |
| `play` | the games: tries, skill levels, My Voice cards, progress |
| `privacy` | a child's data as one file, deleting an account, deleting files |
| `therapists` | sharing a child with a therapist, and the therapist's form |
| `today` | done marks, a paused day, the daily question, videos for offline use |
| `videos` | the exercise library and its videos, with the physiotherapist's yes or no |

## 3. Follow one request

A parent opens today's task. The page asks for `GET /api/v1/children/{id}/today`.

1. **To the server.** On flexikeys.org the front door (Caddy, `deploy/Caddyfile`) sends everything under `/api/v1` to the server.
   On a laptop the website does it (`apps/web/next.config.ts`).
2. **The address.** `main.py` knows all routers. This address is the function `today` in `modules/plans/router.py`.
3. **Who is asking?** This comes before the function: `CurrentUser` in `modules/auth/session.py`. Not signed in: 401. A parent
   who has not given the basic consent: 403.
4. **The router** calls one function: `service.today(db, user, child_id)` **[B174]**. Until then its few lines are in the router.
5. **The rules** are in `modules/plans/service.py`, in this order:
   - `current_plan_of` first asks `get_visible_child` (`modules/children/service.py`): is this a child of this person's family? If
     not: 404, as if the child did not exist (product rule 6). Then it takes the newest plan.
   - `plan_day_today`: which of the 28 days is it today, in Tashkent? A paused day moved the rest one day later.
   - `require_plan_day`: is this day part of Free? If not: 403 `pro_only`.
   - `plan_days`: the exercises and games of this day, with their names, levels and done marks.
6. **The database.** `modules/plans/repository.py` **[B174]** asks PostgreSQL, for example with `newest_plan` and `items_of`.
7. **Back up.** The service returns a `TodayOut` (`modules/plans/schemas.py`). It leaves the server as JSON, with names like
   `exerciseId`, and the page shows it.

When the answer is no, the service writes `raise AppError(404, "no_task_today")` (`core/errors.py`). The website turns this short code
into a sentence in the person's language (`apps/web/src/lib/live/http.ts`). So a code never changes once it is used.

## 4. A new address in 6 steps

In the folder of the module. A small module to copy from: `modules/kits/` **[B174]**.

1. **`schemas.py`**: one class for what comes in, one for what goes out. Choose a class name that no other module has.
2. **`repository.py`**: the question to the database, one function.
3. **`service.py`**: the rule. Is it about a child? Then it starts with `child = await get_visible_child(db, user, child_id)`.
   To say no: `raise AppError(409, "a_short_code")`. To save a change: `await db.commit()`, once, at the end.
4. **`router.py`**: the address, with `user: CurrentUser`, and one call to the service. The text under the function's name becomes the
   description in the API.
5. **A test** in `tests/test_<module>_<subject>.py`. Every address about a child is also tried by `tests/test_other_family.py`, as a
   stranger, automatically. If the page sends something to the address, add one example of it to `BODIES` in that test.
6. **The description and the website's types.** In `apps/api`: `UPDATE_OPENAPI=1 uv run pytest tests/test_openapi.py`. In `apps/web`:
   `npm run typecheck`. Commit both files they change: `openapi.json` and `src/lib/server/schema.d.ts`. The first command in
   PowerShell, on Bekzod's laptop:

   ```powershell
   $env:PYTHONUTF8='1'; $env:UPDATE_OPENAPI='1'; uv run --with tzdata pytest tests/test_openapi.py; Remove-Item Env:UPDATE_OPENAPI
   ```

A new table also needs its class in `models.py`, its name in `app/models.py`, and a new migration. A new module is a new folder with
these files and a `README.md`, and one line in `main.py`.

## 5. Where the 7 product rules are kept

The paths start at `app/modules/`. **[B174]** after a file: until then the function is in that module's `router.py`.

| Rule | Where | Tests |
|---|---|---|
| **1.** No diagnosis. A level from 1 to 100, never a percentage or a comparison. The child sees no number. | `play/skill.py` `shown_level` makes the level (nothing before 10 tries that count); `play/progress.py` `_areas` shows only this. `assistant/summaries.py` `only_given` throws away an AI text with a percentage. `therapists/form.py` `in_use`: a therapist's scores never go to the parent, also not in the data export (`privacy/router.py`). | `test_play_progress`, `test_summaries`, `test_therapist_section_l` |
| **2.** Safety first: what is forbidden never appears. | `plans/safety.py` `plan_facts` (what this child must avoid; no answer means the careful choice) and `exclusion_reason` (may this exercise be used?). Every plan goes through them, also when the AI chooses: `plans/engine.py` `allowed_exercises`. `intake/bridge.py` `p_view`: a warning sign in the answers means games only, no exercises. `assistant/safety.py` `breaks_restriction`, `names_any`: an answer that names something forbidden is replaced. `kits/service.py` **[B174]** `order`, `move`: allergies to materials. | `test_plan_safety`, `test_plan_ai`, `test_intake_bridge`, `test_assistant_chat`, `test_kits` |
| **3.** A physiotherapist approves every video first. | `videos/models.py` `servable` says which videos a family may get; plans, today and videos all use it. `videos/service.py` **[B174]** `decide`: yes or no, only for the role physio, not even for an admin (`Physio` in `videos/router.py`). `videos/service.py` `_set_file`: a new file waits for a new yes. | `test_approved_only`, `test_videos_family`, `test_videos_review` |
| **4.** A therapist's answer wins over a parent's. | `therapists/form.py` `answers_in_use` puts the therapist's answers over the parent's. `therapists/form.py` `therapist_input` collects what therapists set, and `plans/safety.py` `plan_facts` lets it win when a plan is made. `plans/service.py` `exercise_levels`: a level that a therapist fixed stays (nothing sets one yet). | `test_therapist_form`, `test_therapist_rebuild` |
| **5.** A missed tap is not a wrong answer. | `play/scoring.py` **[B174]** `save_tries`: it is stored as an "access event" and left out of the level; `_open_tiers` and `_write_snapshots` leave it out too. | `test_play_tries`, `test_play_games` |
| **6.** A family never sees another family's child. | `accounts/access.py` `require_child_access`. Every address of a family about a child asks `children/service.py` `get_visible_child`, a therapist's asks `therapists/service.py` `get_shared_child`, a clinic's asks `places/clinic.py` `my_place`. All answer 404. | `test_other_family`, `test_access`, `test_therapists`, `test_clinic_slots` |
| **7.** The child's screens never show failure. | Only the website: `apps/web/src/features/play/` and `activities/`. | not on the server |

## 6. Rules for the API, because an app is coming

An app on somebody's phone can be months old, and we cannot update it for them. So:

- `/api/v1` never breaks.
- Always fine: a new address, a new field in an answer, a new field in a request that may be left out.
- Never: rename or remove an address or a field, change its type, ask for a new field, change an error code.
- If something must break, it gets a new path, `/api/v2/...`. The old one lives until no version of the app uses it.
- The app must accept fields that it does not know, and a new word in a list of choices (for example a new status).
- Signing in is ready for both (`auth/session.py`). The website uses cookies that a page cannot read. An app gets two tokens in
  the answer: one for 15 minutes and one for 30 days that works once and brings the next pair.
- The first Android app is planned as a shell that opens flexikeys.org. It then signs in like the website, with cookies.
- Planned as B180, only if Bekzod says yes: `GET /api/v1/app/config` tells the app the oldest version that still works.

## 7. What keeps it this way

Three tests fail when somebody breaks this structure:

- `test_architecture`: a module opens another module's router or repository; in a finished module also: a question to the database
  outside `repository.py`.
- `test_openapi`: an address changed, but its description did not.
- `test_other_family`: a stranger gets something else than "not found" for a child.
