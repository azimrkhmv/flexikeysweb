# How the FlexiKeys server is built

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
| `router.py` | The address. Takes the request, calls the service, gives back the answer. | Decide. Use the database. |
| `schemas.py` | The shape: which fields come in and go out, and their limits. | |
| `service.py` | The rules: who may do this, what happens, in which order. Saves at the end (`db.commit()`). | Know about addresses or cookies. Write a query. |
| `repository.py` | The questions to the database, one function for each. | Decide. Call `commit`. |
| `models.py` | The tables. | |

Why it is split like this: when you look for a rule, there is one place to look.

One module never opens the router or the repository of another one. It asks the other module's `service.py`. Example: plans
asks children, "may this person see this child?" A big module has more files like `service.py`, each for one subject, such as
`therapists/form.py`. Other modules may ask these too. The `README.md` in each module's folder says what its files are for.

## 2. The folders

```
apps/api/
  app/
    main.py       starts the server and lists every router
    worker.py     jobs without a visitor: every few minutes, every night, or after a request (the AI's look at a plan)
    cli.py        commands on the server, for example: uv run python -m app.cli load-kits
    models.py     the list of all tables, for the migrations
    core/         shared by all: settings, database, errors, logs, encryption, file storage, Redis, Tashkent time
    content/      data files: exercises, questions, daily questions, kits, games, districts, emergency words
    modules/      one folder for each subject, see below
  migrations/     every change of the database, in order; one that is pushed is never edited
  tests/          the tests, named after their module
  openapi.json    the description of every address; the website builds its types from it
```

| Module | What it is for |
|---|---|
| `accounts` | people, families, the one helper, staff accounts; who may see what |
| `app_config` | what the phone app asks when it starts: is it too old, what is on |
| `assistant` | the AI chat, the week in two sentences, the plan explained in words |
| `audit` | the log of who did what |
| `auth` | signing in: code by email, Telegram, Google, SMS for older accounts, the admin's second step |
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

A parent wants to see today's task: `GET /api/v1/children/{id}/today`. (This address is ready for an app. Our website loads the
whole plan, `GET /api/v1/children/{id}/plan`, and finds the day itself: `planDayOn` in `apps/web/src/lib/api/selectors.ts`.)

1. **To the server.** On flexikeys.org the front door (Caddy, `deploy/Caddyfile`) sends everything under `/api/v1` to the server.
   On a laptop the website does it (`apps/web/next.config.ts`).
2. **The address.** `main.py` knows all routers. This address is the function `today` in `modules/plans/router.py`.
3. **Who is asking?** This comes before the function: `CurrentUser` in `modules/auth/session.py`. Not signed in: 401. A parent
   who has not given the basic consent: 403 `consent_required`.
4. **The router** calls one function: `service.today(db, user, child_id)`.
5. **The rules.** `today` in `modules/plans/service.py` asks, in this order:
   - `current_plan_of` first asks `get_visible_child` (`modules/children/service.py`): is this a child of this person's family? If
     not: 404, as if the child did not exist (product rule 6). Then it takes the newest plan. None yet: 404 `no_plan`.
   - `plan_day_today`: which of the 28 days is it today, in Tashkent? A paused day moved the rest one day later. Before the
     first day or after the last one: 404 `no_task_today`.
   - `require_plan_day`: Free has only the first week. After it: 403 `pro_only`.
   - `plan_days`: the exercises and games of this day, with their names, levels and done marks. A paused day has none.
6. **The database.** `modules/plans/repository.py` asks PostgreSQL, for example with `newest_plan` and `items_of`.
7. **Back up.** The service returns a `TodayOut` (`modules/plans/schemas.py`). It leaves the server as JSON, with names like
   `exerciseId`.

When the answer is no, the service writes `raise AppError(404, "no_task_today")` (`core/errors.py`). The website turns this short code
into a sentence in the person's language (`apps/web/src/lib/live/http.ts`). So a code never changes once it is used.

## 4. A new address in 6 steps

In the folder of the module. A small module to copy from: `modules/kits/`.

1. **`schemas.py`**: one class for what comes in, one for what goes out. Choose a class name that no other module has.
2. **`repository.py`**: the question to the database, one function.
3. **`service.py`**: the rule. Is it about a child? Then it starts with `child = await get_visible_child(db, user, child_id)`.
   To say no: `raise AppError(409, "a_short_code")`. To save a change: `await db.commit()`, once, at the end.
4. **`router.py`**: the address, with `user: CurrentUser`, and one call to the service. The text under the function's name becomes the
   description in the API.
5. **A test** in `tests/test_<module>_<subject>.py`. `tests/test_other_family.py` also tries every address with `{child_id}` as a
   stranger, by itself. For a new kind of request it needs an example in `BODIES`, for a new part of the path one in `PARTS`.
6. **The description and the website's types.** In `apps/api`: `UPDATE_OPENAPI=1 uv run pytest tests/test_openapi.py`. In `apps/web`:
   `npm run typecheck`. Commit both files they change: `openapi.json` and `src/lib/server/schema.d.ts`. The first command in
   PowerShell, on Bekzod's laptop:

   ```powershell
   $env:PYTHONUTF8='1'; $env:UPDATE_OPENAPI='1'; uv run --with tzdata pytest tests/test_openapi.py; Remove-Item Env:UPDATE_OPENAPI
   ```

A new table also needs its class in `models.py`, its name in `app/models.py`, and a new migration. A new module is a new folder with
these files and a `README.md`, and its router in `main.py`.

## 5. Where the 7 product rules are kept

The paths start at `app/modules/`. The tests are in `apps/api/tests/`, the website's in `apps/web/`.

| Rule | Where | Tests |
|---|---|---|
| **1.** No diagnosis. A level from 1 to 100, never a percentage or a comparison. The child sees no number. | `play/skill.py` `shown_level` makes the level (none before 10 tries that count), `play/progress.py` `_areas` shows it.<br>`assistant/summaries.py` `only_given` throws away a short AI text with a percentage. In the chat the AI is told "never diagnose" (`assistant/service.py` `SYSTEM`), but nothing checks its answer for this.<br>A therapist's scores never go to the parent: `therapists/form.py` `in_use`, and in the data export `privacy/repository.py` `rows_about`. | `test_play_progress`, `test_summaries`, `test_therapist_section_l`, `test_export`; website: `libraries.test.ts` |
| **2.** Safety first: what is forbidden never appears. | Plan: `plans/safety.py` `plan_facts` (what must this child avoid?) and `exclusion_reason` (may this exercise be used?), also when the AI chooses (`plans/engine.py` `allowed_exercises`).<br>Answers: `intake/bridge.py` `p_view`: a warning sign means fewer exercises, or games only.<br>Health consent (B186): `intake/health.py` `forget_health_answers` deletes the health answers when it is taken back, `ask_again` opens the questions when it is given again. No exercises until they are answered (`health_answered`).<br>Chat: `assistant/service.py` `_checked_answer` replaces an answer that names something forbidden.<br>Home Kit: `kits/service.py` `order`, `move`: allergies to materials. | `test_plan_safety`, `test_plan_ai`, `test_intake_bridge`, `test_health_consent`, `test_assistant_chat`, `test_kits` |
| **3.** A physiotherapist approves every video first. | `videos/models.py` `servable`: the videos that a family may get; plans, today and videos all use it.<br>`videos/service.py` `_set_file`: a new file waits for a new yes. `decide`: yes or no, only for the role physio, not even for an admin (`videos/router.py` `Physio`). | `test_approved_only`, `test_videos_family`, `test_videos_review`, `test_videos_register` |
| **4.** A therapist's answer wins over a parent's. | `therapists/form.py` `answers_in_use` puts the therapist's answers over the parent's, `therapist_input` collects what therapists set, `save_form` makes a new plan when it matters for the plan.<br>`plans/safety.py` `plan_facts` lets the therapist win in the plan.<br>`plans/service.py` `exercise_levels`: a level fixed by a therapist stays (nothing sets one yet, B184). | `test_therapist_form`, `test_therapist_rebuild`, `test_plan_safety` |
| **5.** A missed tap is not a wrong answer. | The website marks the tap: `apps/web/src/lib/tries.ts` `createTryLog`.<br>`play/scoring.py` `save_tries` stores it as an "access event" and leaves it out of the level, `_open_tiers` and `_write_snapshots` too. | `test_play_tries`, `test_play_games`; website: `tries.test.ts` |
| **6.** A family never sees another family's child. | Family: `children/service.py` `get_visible_child`, which asks `accounts/access.py` `require_child_access`. Therapist: `therapists/service.py` `get_shared_child`. Chat, for both: `assistant/service.py` `asking_about`. Clinic: `places/clinic.py` `my_place`. A stranger gets 404.<br>`therapists/service.py` `_accept` locks an invite first, so one that the family stops at that moment stays stopped (B204). | `test_other_family`, `test_access`, `test_therapists`, `test_clinic_slots`, `test_bookings` |
| **7.** The child's screens never show failure. | Only the website: `apps/web/src/features/activities/kit.tsx` `useHint` (after two mistakes the right answer pulses softly, so every round ends well), `OptionCard` (never red). | website: `i18n.test.ts` (no failure words), `games.e2e.ts` |

The AI must not get the child's name or birth date: `assistant/service.py` `without_child` takes them out of what people type in
the chat, also each word of a longer name (B200, `test_assistant_chat`).

**Known gaps** (see `TASKS.md`):

- **B210**, rule 1: nothing checks the chat's answer for a diagnosis, a percentage or a comparison.
- **B198**, rule 2: "Not sure" counts like "No" for a lost skill, the heart and pain. For seizures it only takes out the hard
  exercises. The physiotherapist must decide.
- **B203**, rule 2: the two short AI texts (the week, the plan explained) are not checked for forbidden movements.
- **B201**: the AI still gets, when somebody types it in the chat: the child's name with a Russian ending in Latin letters
  ("Timura"), the name of a brother, a sister or a parent, a phone number, an email.

## 6. Rules for the API, because an app is coming

An app on somebody's phone can be months old, and we cannot update it for them. So:

- `/api/v1` never breaks.
- Always fine: a new address, a new field in an answer, a new field in a request that may be left out.
- Never: rename or remove an address or a field, change its type, ask for a new field, change an error code.
- If something must break, it gets a new path, `/api/v2/...`. The old one lives until no version of the app uses it.
- The app must accept fields that it does not know, and a new word in a list of choices (for example a new status).
- Signing in is ready for both (`auth/session.py`). The website uses cookies that a page cannot read. An app gets two tokens in
  the answer: one for 15 minutes and one for 30 days that works once and brings the next pair.
- The first Android app (`apps/app/`, B213) is a shell that opens flexikeys.org, so it signs in like the website. When it starts it asks
  `GET /api/v1/app/config` (B180, no sign-in): the oldest version that still works, the newest one, and what is on. The numbers
  are `APP_MIN_VERSION` and `APP_LATEST_VERSION` in the server's settings.
- `test_app.py` does a whole visit by email and by Telegram with the two tokens only, so a screen of our own in the app keeps
  working. Telegram needs one cookie on the way: it ties Telegram's answer to the browser that asked.
- To try before the app ships: "Log in with Telegram" inside the Android WebView. Telegram's page sends the person back to our site,
  and a WebView may open it outside the app; then the cookie is missing and the sign-in ends with "expired". The app keeps
  oauth.telegram.org inside (`PageClient.java`); the whole way with a real Telegram account is still to be tried.

## 7. What keeps it this way

Three tests fail when somebody breaks this structure:

- `test_architecture`: a module opens another module's router or repository, or a question to the database is outside
  `repository.py`. (The second one is checked only in a module with a `README.md`.)
- `test_openapi`: an address changed, but its description did not.
- `test_other_family`: a stranger gets something else than "not found" for a child.
