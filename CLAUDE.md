# FlexiKeys

Home therapy app for children with cerebral palsy: a parent answers questions, gets a 4-week plan of exercises
and games, and does a short task each day.

## Where things live

- `TASKS.md` — the only plan file: what comes now, all open tasks, owners and order. Read its first page and section 1
  before starting work. Finished tasks and answered questions: `docs/tasks-done.md`.
- `docs/product-spec-2026-10-06.pdf` — the founders' spec. Wins over `PRD.md` and over `TASKS.md`, except the
  points in `TASKS.md` section 3.
- `apps/web/` — the website (Next.js 16, React 19, TypeScript). See `apps/web/AGENTS.md`.
- `apps/app/` — the Android app: a Capacitor shell that opens the website. See `apps/app/README.md`.
- `apps/api/` — the server (Python 3.12, FastAPI, PostgreSQL, SQLAlchemy 2, Alembic, Redis, MinIO, Docker
  Compose).
  Commands, run in `apps/api/`: `cp .env.example .env` (once), `docker compose up -d` (server, background worker,
  PostgreSQL, Redis, MinIO), `uv run uvicorn app.main:app --reload` (server only, on your computer), `uv run arq
  app.worker.WorkerSettings` (background worker only; new job = a function in `app/worker.py`), `uv run pytest` (needs
  `docker compose up -d db redis minio`; builds a fresh `flexikeys_test` database), `uv run alembic upgrade head`,
  `uv run ruff check .`, `uv run ruff format .`, `uv run mypy app tests migrations`. New feature = new folder in
  `app/modules/` with router / schemas / service / repository and a `README.md`, its router included in `app/main.py`, see
  `docs/architecture.md`.
  Addresses live under `/api/v1` (the website proxies it). A signed-in address takes `user: session.CurrentUser`
  (`app/modules/auth/session.py`: cookie + CSRF for the website, Bearer token for the app).
  Exercise library (after each change to `app/content/exercises.json`): `uv run python -m app.cli load-exercises`.
  Daily questions (after each change to `app/content/daily.json`): `uv run python -m app.cli load-daily-questions`.
  Home Kit boxes (after each change to `app/content/kits.json`): `uv run python -m app.cli load-kits`.
  Placeholder videos (test servers only, refused in production): `uv run python -m app.cli load-placeholder-videos`;
  remake the clips after the exercise list changes: `uvx --with pillow python scripts/placeholder-videos.py` in `apps/web/`.
  Anything about a child: `await require_child_access(db, user, child.family_id)` (`app/modules/accounts/access.py`),
  404 for everyone else. Admin only: `_: Admin`. First admin: `uv run python -m app.cli create-admin you@example.com` (it prints the key for the admin's authenticator app; admins sign in with the email code and then the authenticator code). An admin without a key, or with a lost phone: `uv run python -m app.cli reset-second-step you@example.com`. People sign in by email since B124 (`app/modules/auth/mail.py`, `MAIL_PROVIDER`; production uses `zeptomail` (B158)); the phone sign-in stays for older accounts and is off in production while SMS is simulated.
  Errors: `raise AppError(409, "phone_taken")` (`app/core/errors.py`) — the website reads the code from `title`.
  Changed an address: `UPDATE_OPENAPI=1 uv run pytest tests/test_openapi.py` rewrites `apps/api/openapi.json`;
  `npm run typecheck` in `apps/web/` rebuilds the website's types from it (`src/lib/server/`).
- `apps/web/src/content/backend/` — `intake.json`, `exercises.json`, `daily.json`, `games.json`, `roadmap_cases.json`, `skill_cases.json`,
  `mix_cases.json`: data the server must load and match. Kept in sync by `backend-content.test.ts`.

## How to work

Bekzod does the code since 25 Oct 2026. Azim keeps the tasks that need a key, a purchase, a person or a founders' answer
(`TASKS.md` section 4).

1. Take the first open task of "Now" at the top of `TASKS.md`, then of "Next"; after that the first one in the earliest
   milestone of section 5 (server list first, then website list). Check its **Needs** line is all ticked.
2. Work on `main`. Pull first.
3. Do **only** that task. Other work you find becomes a new task in `TASKS.md`, not code.
4. Tick the task's box and move the whole task to `docs/tasks-done.md`, under the same heading, in the same commit.
5. Check the **Done when** line and run the tests. Fix anything red before pushing.
6. Commit and push to `main`. The message names the task, for example `feat: A0.1 project skeleton`.
7. Stuck: add `  - BLOCKED: <why>` under the task and push.

## Rules

- Never edit a database migration that is already pushed; add a new one.
- Write the shape of each new server address (input and output) in its commit message.
- Keys and passwords never go into git or chat. This repository is public.
- Commit messages start with `feat:`, `fix:`, `docs:`, `chore:` or `test:`.
- Work in a `/loop`: one task at a time, a short plain-language report after each. Skip tasks waiting for a person.

## UI libraries (website)

Reuse these instead of building by hand (Update 4, 22 Nov 2026; pinned versions in `apps/web/package.json`). Any other
new package needs Bekzod's yes.

| Need | Use |
|---|---|
| Dialogs, popovers, menus, selects, switches, tabs, tooltips | Base UI (`@base-ui/react`) |
| Toasts | Sonner (`sonner`) |
| Drawers / bottom sheets on phones | Vaul (`vaul`) |
| Numbers that change (parent pages only) | NumberFlow (`@number-flow/react`) |
| Springs, layout and enter/exit animation | motion (already installed) |
| A simple hover or fade | plain CSS transition |

Style every library through theme tokens. The child never sees a number, so NumberFlow is never used on child
screens. One standout animation per page; on the landing page that is Cloudy plus the single Magic UI effect.

## Rules of the product (never break these)

1. **No diagnosis. Parents and therapists see a skill level from 1 to 100 for each area; never a percentage, never a
   comparison with other children or an age group. The child never sees a number.**
2. Safety beats convenience. Anything a doctor or therapist forbids never appears in a plan, a daily task or an
   assistant answer.
3. A physiotherapist approves every video before any family sees it.
4. A therapist's answer wins over a parent's answer.
5. A missed tap is not a wrong answer. It is saved as an "access event" and left out of the skill level.
6. One family can never see another family's child.
7. The child's screens never show failure: no timer, no red, no X, no failure sound.
