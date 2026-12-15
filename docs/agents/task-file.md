# FlexiKeys — endless-loading fix first, then new look, clean backend and the 11 Dec leftovers, with a team of agents — task file for Claude Code

**Written 15 Dec 2026** from the code on `main` (last commit `87a636e`, B168) and Bekzod's decisions of 15 Dec 2026.
This file replaces `FlexiKeys_Telegram_and_Feedback_All_in_One_for_Claude_Code.md` (11 Dec). Do not use the old file.

Four jobs, **in this order**. Do not start a job before the one before it is merged.

0. **B169 — Fix the endless loading after the questionnaire** (Part 0B). Real parents hit it now, so it goes
   first, on `main`, in about one session.
1. **B173 — New look for the whole site** (Part 1). Calm and comforting, but fun. Runs on Bekzod's computer
   (localhost) first. Goes to production only after Bekzod says yes.
2. **B174 — Clean backend** (Part 2). Same stack, same API, professional structure that anyone can read.
3. **The leftovers of the 11 Dec file** (Part 3): B175 ("who does the plan", was B169 Step 3), B170, B171.
   B168 is done. B172 is folded into B173.

How the agents work together, and how Bekzod stops and resumes them, is in **Part 0**. Read it first.

### What was done from the 11 Dec file (checked on `main`, 15 Dec 2026)

| Task | Status | Proof |
|---|---|---|
| B168 Telegram login | **Done** | commit `87a636e`, ticked in `TASKS.md`, `app/modules/auth/telegram.py`, `tests/test_auth_telegram.py`. Open question `Q23` (button colour) goes to the design checkpoint D1. |
| B169 Endless loading + "who does the plan?" | **Not started** | `intake/router.py` still raises `409 round_finished` on a retry; no request time limit; no `B169` in `TASKS.md`. |
| B170 Lag | **Not started** | no `docs/perf-2026-12.md`; `globals.css` still has 7 `backdrop-filter`s; `CloudyRoam.tsx` loop unchanged. |
| B171 Uzbek voice | **Not started** | no `scripts/voicelab.py`, no `src/content/voice/`. |
| B172 Game look | **Not started** | no `components/Tile.tsx`, no `public/pictures/`, no `docs/game-style.md`. |

Claude Code: check this table again in Step 0 (someone may have pushed since). If anything changed, fix the table in
`docs/agents/PROGRESS.md` and say so in the first report.

---

## Part 0 — The agent team, checkpoints and stopping

### The team

| Role | Model | Effort | Does | Never does |
|---|---|---|---|---|
| **Lead** (the main Claude Code session) | Fable 5.2 (`fable`) | medium | Reads this file, splits work into small steps, gives each step to the right agent, reviews every result against this file, runs the tests, keeps `PROGRESS.md`, stops at every checkpoint and reports to Bekzod. | Writes product code. Designs. |
| **fk-designer** | Opus 5.5 (`claude-opus-5-5`) | max | Part 1: the design direction, the design system and the page-by-page design spec, as Markdown in `docs/redesign/`. Reviews the coder's screenshots against the spec. | Writes React/CSS code. |
| **fk-architect** | Opus 5.5 (`claude-opus-5-5`) | max | Part 2: the backend structure and the module-by-module move plan, in `docs/architecture/`. Reviews the coder's diffs. | Changes app code. |
| **fk-coder** | Opus 5.5 (`claude-opus-5-5`) | high | Writes all the code, from the specs. Runs the tests. Takes screenshots. Commits. | Changes a spec. Makes design or structure decisions the spec does not make (asks the lead instead). |

fk-designer and fk-architect are the same model with two different instruction files, so each one gets only the
instructions it needs.

**If Fable's budget runs out** (Bekzod decides, at about 50 %): Bekzod types `/model claude-opus-5-5` and
`/effort max` in the lead session. Nothing else changes: the new lead reads `PROGRESS.md` and goes on.

**How many at once:** at most **two workers at the same time**, and only like this: fk-designer writes the spec for
page batch N+1 while fk-coder builds batch N (same for architect and coder in Part 2). Never two coders. Every extra
agent running burns the 5-hour budget faster.

### Set it up (Step 0, done by the lead, then checked by Bekzod)

Agents are files in `.claude/agents/` in the repository (checked 15 Dec 2026 against
https://code.claude.com/docs/en/sub-agents; read that page once and follow it where it differs). Only `name` and
`description` are required; `model` takes `fable`, `opus`, `sonnet`, `haiku`, a full model id, or `inherit`;
`effort` takes `low`, `medium`, `high`, `xhigh`, `max`. Use the **full id** `claude-opus-5-5` so the worker is Opus
even when the lead is Fable. Workers must not start their own agents: leave `Agent` out of `tools` /
put it in `disallowedTools`.

`.claude/agents/fk-designer.md`:

```markdown
---
name: fk-designer
description: FlexiKeys designer. Use for the B173 design direction, design system and page design specs. Writes Markdown specs in docs/redesign/ only.
model: claude-opus-5-5
effort: max
tools: Read, Grep, Glob, Write, Edit, WebSearch, WebFetch
---
You are the FlexiKeys product designer. Read docs/agents/task-file.md Part 1 and docs/redesign/ before anything.
You write design specs in docs/redesign/ only, never app code. Each spec must be specific enough that a coder can
build it without guessing: exact tokens (colour, radius, shadow, spacing, type size), states (rest, hover, pressed,
focus, disabled, correct), motion (what moves, how long, easing, and what happens with prefers-reduced-motion), and
uz/ru/en text lengths. Respect the product rules in CLAUDE.md. When you review screenshots, list each difference
from the spec as a short numbered item. Keep answers to the lead short: what you wrote, where, open questions.
```

`.claude/agents/fk-architect.md`:

```markdown
---
name: fk-architect
description: FlexiKeys backend architect. Use for the B174 backend structure, the module move plan and reviewing backend diffs. Writes Markdown in docs/architecture/ only.
model: claude-opus-5-5
effort: max
tools: Read, Grep, Glob, Write, Edit, Bash
---
You are the FlexiKeys backend architect. Read docs/agents/task-file.md Part 2 and docs/architecture/ before anything.
You plan and review; you never change files under apps/. Bash is for reading only (git log, grep, running tests).
The API contract (apps/api/openapi.json) and the database schema must not change. Keep answers to the lead short.
```

`.claude/agents/fk-coder.md`:

```markdown
---
name: fk-coder
description: FlexiKeys coder. Use to build one step of a spec (one page batch or one backend module), run its tests, take its screenshots and commit.
model: claude-opus-5-5
effort: high
disallowedTools: Agent
---
You are the FlexiKeys coder. Do exactly the one step the lead gives you, from the spec file it names. Follow
CLAUDE.md, except the branch: work on the branch the lead names (never main during B173/B174). If the spec is
unclear or wrong, stop and ask the lead; never invent design or structure. Run only the tests that the step touches,
then the full suite once before your last commit of the step. Report in at most 10 lines: what changed, commits,
test results, screenshots folder, anything you could not do.
```

Bekzod starts the lead in his FlexiKeys folder:

```bash
claude --model fable --effort medium
```

and types: *"Read docs/agents/task-file.md and do Part 0 Step 0, then go on until the first STOP."*
(If `--effort` is not accepted by his version, type `/effort medium` after start.) `/agents` shows the three workers.

### Step 0 — prepare (lead + fk-coder)

1. `git pull` on `main`. Copy this file to `docs/agents/task-file.md` (it is the single source for every agent).
2. Write the three agent files above. Commit on `main`: `chore: agent team for B173/B174`. (Until STOP 0, only docs, `.claude/agents/`
   and B169 go to `main`.)
3. Add to `TASKS.md` section 5, and commit:

   ```
   - [ ] **Bekzod** — `B173` New look for the whole site: calm but fun (Duolingo/Lumosity feel), built on branch redesign, shown on localhost, merged only after Bekzod's yes (15 Dec 2026)
     - Done when: every page in the new look in uz/ru/en, phone + tablet + desktop; product rules and accessibility tests green; Lighthouse not worse than the baseline; Bekzod said yes on localhost
   - [ ] **Bekzod** — `B174` Clean backend: same FastAPI + PostgreSQL, routers / schemas / services / repositories per module, documented; API and database unchanged (15 Dec 2026)
     - Done when: openapi.json unchanged, `alembic check` clean, all tests, ruff and mypy green, docs/architecture.md explains the code
     - Needs: B173
   - [ ] **Bekzod** — `B169` Endless loading after the questionnaire: plan without AI in the request, safe retry, no endless spinners (spec: docs/agents/task-file.md Part 0B; do FIRST, before B173)
     - Done when: see Part 0B "Done when (B169)"
   - [ ] **Bekzod** — `B175` Say who does the plan (parent: exercises; child: games) on the plan-ready screen (Part 3; was B169 Step 3)
     - Needs: B173
   - [ ] **Bekzod** — `B170` Lag: what B173 did not already fix (Part 3)
     - Needs: B173
   - [ ] **Bekzod** — `B171` Uzbek voice in the games with voicelab.uz (Part 3)
     - Needs: B174
   ```

   B172 is not added: it is folded into B173 (write that in the commit message). If any number is taken, use the next
   free one everywhere and say so in the report.
4. Create `docs/agents/PROGRESS.md` (format below).
5. **Now do B169 (Part 0B)** on `main`, then **STOP 0**.
6. After STOP 0: create the branch `redesign` from `main` (B169 included).
7. **Baseline** (fk-coder), saved on the `redesign` branch so the new look can be compared:
   - Screenshots of every page in `docs/redesign/before/` with a Playwright script
     (`apps/web/scripts/screens.ts`, mock mode, uz, sizes 390×844, 1024×768, 1440×900). The same script makes the
     "after" set later.
   - B170 Step 0 measurements (Part 3) into `docs/perf-2026-12.md`: this is the "before" for both B173 and B170.
   - Note the number of tests and that they are green (web `npm test`, api `uv run pytest`).
8. Go straight on to D1 (no STOP here).

### PROGRESS.md (the lead keeps it; this is what makes stopping safe)

```markdown
# Progress — updated <date time>
Lead model: fable / medium      Branch: redesign      Last commit: <sha>
Phase: B173  Step: D3 batch 2 of 5
## Done
- D1 direction chosen: "<name>" (Bekzod, <date>)
## Now
- fk-coder building batch 2 (parent pages) from docs/redesign/pages-2-parent.md
## Next
- STOP 3 after batch 2
## Waiting for Bekzod
- <question>
## Notes for the next session
- <anything a fresh session must know>
```

The lead updates it **before** giving out each step and **after** each result, and commits it. A step is never
"half in a chat": if a session dies, the next lead reads `PROGRESS.md` + `git log` and redoes at most one step.

### Checkpoints, stopping and the 75 % rule

Agents cannot see Bekzod's usage meter. So:

- Work is cut into **steps that each end in a commit**, and **STOP points** where the lead stops completely and
  reports. A STOP is a safe moment to close the session.
- At every STOP Bekzod looks at his usage (claude.ai → Settings → Usage). **Under 75 %:** he says "go on". **At or
  over 75 %:** he closes the session. Next time he starts the lead again with *"Read docs/agents/PROGRESS.md and
  docs/agents/task-file.md and go on from Next."*
- Between STOPs Bekzod may press `Esc` at any time; the last commit and `PROGRESS.md` are always a clean place to
  restart.
- At about 50 % Bekzod may switch the lead from Fable to Opus 5.5 max (see above).

**Report at each STOP** (≤ 12 lines, plain words, no code): what is done, what Bekzod must look at (with the exact
command and the address to open), questions (numbered, each with the lead's recommendation), what comes next and
roughly how big it is (S / M / L).

### Saving tokens (all agents)

- Pass **file paths**, not file contents, between agents. Specs live in files; the lead says "build
  `docs/redesign/pages-2-parent.md`", it does not paste it.
- Read only what the step needs. No "read the whole repo" passes. `TASKS.md` is 1,600+ lines: read section 1–3 once
  and search the rest.
- Run the tests of what you touched; the full suite once per step, before its last commit.
- Screenshots: only the pages in the step, three sizes, uz. ru/en screenshots only at the final check.
- fk-designer and fk-architect (max effort) get short, focused jobs: one spec, one review. Long typing work is
  fk-coder's (high effort).

---

## Part 0B — B169 — fix the endless loading FIRST (before B173)

**Decided by Bekzod on 15 Dec 2026:** this bug hurts real parents now, so B169 Steps 0–2 go **before** the redesign.
Do it right after Part 0 Step 0 items 1–3, in the normal `CLAUDE.md` way: **work on `main`**, pull first, tick B169 in
`TASKS.md` in the same commit, tests green, `fix: B169 ...`. fk-coder builds, the lead reviews (no designer: the
new texts and the slow-loading panel use the current look; B173 restyles them later). Aim: one session.
All new texts in uz, ru, en (Uzbek Latin). Product rules stay. Step 2.7 adds one new address (`/client-log`): run
`UPDATE_OPENAPI=1 uv run pytest tests/test_openapi.py` and `npm run typecheck`; this new `openapi.json` is the one
B174 must then keep unchanged.

The "who does the plan?" part (old Step 3) is now **B175**, after B173 (Part 3), because it is a new screen in the new look.

### B169 — the loading that never ends

#### What the code does today (found 11 Dec 2026)

1. **Finishing the questionnaire is one long request.** `Wizard.tsx` → `api.finishIntake` → `POST
   /children/{id}/intake/{round}/finish` (`apps/api/app/modules/intake/router.py` `finish_round`). The server builds
   the plan inside that request (`plans/router.py` `create_plan`). When `AI_PLAN` is on, it first makes **two AI
   calls in a row, each with a 60 s timeout** (`plans/ai_plan.py` `choose`, `assistant/ai.py` `urlopen(timeout=60)`),
   while the database transaction stays open. The button just spins (`act.pending`); there is no time limit on the
   website side.
2. **A retry gets stuck.** If the phone's connection drops after the server committed, the parent presses again and
   gets `409 round_finished` (the round is already closed) → an error instead of the plan.
3. **Every parent page waits for ~25 requests before it shows anything.** `lib/live/db.ts`: `loading` is true until
   `me`, `children`, and **13 queries per child** (`PER_CHILD`: consents, rounds, plan, daily, cards, shares, inUse,
   clips, bookings, chat, chats, progress, access) plus the intake answers have finished. `RequireRole`
   (`components/AppShell.tsx`) and `/play` show a full-page `<Spinner />` with no text and no way out while
   `sel.loading(db)` is true. On a slow mobile connection one slow or **paused** query (TanStack pauses queries while
   the browser thinks it is offline) keeps the whole page on the spinner forever.
4. **The "plan ready" screen does not say who does what.** `Ready` in `Wizard.tsx` says "Four weeks of home exercises
   and games…" and "Coming soon: a short play check…". Nothing says: *you, the parent, do the exercises with your
   child; the games are for your child on this phone or tablet, in Child mode.*

#### Step 0 — find which one the parent hit (15 minutes, before coding)

- Ask Azim/Bekzod (do not do it yourself: no server access) to run on the server:
  `docker compose -f deploy/compose.prod.yml logs api --since 48h | grep -E "intake/.*/finish|plan" | tail -50` and
  `grep AI_PLAN deploy/.env.prod`. Write the slowest finish time you see into the task note.
- Locally: Chrome DevTools → Network **Slow 4G**, CPU **6× slowdown**, phone size. Sign up, fill the questionnaire,
  press the last button, open the plan, start Child mode. Note every screen that spins longer than 3 s.

#### Step 1 — finishing the questionnaire can't hang (server)

1. `finish_round`: build the plan **without** the AI in the request (rules engine only, `ai=None`): it is fast and
   always safe. If `settings.ai_plan` is on, enqueue a background job (`app/worker.py`, arq) `refine_plan(child_id,
   plan_id)` that runs the AI choice later and, only if it succeeds, saves a new plan version the same way
   `create_plan` does. The parent sees a plan at once.
2. Make finishing **idempotent**: a second `POST .../finish` on a round that is already finished and already has a
   plan returns `200` with the round (not `409 round_finished`). Keep `409` only for a finished round without a plan.
   Test both.
3. Lower the AI timeout to 30 s in the worker (the request no longer waits for it).

#### Step 2 — no endless spinners (website)

1. `lib/live/http.ts`: every request gets a time limit with `AbortSignal.timeout(20_000)` (uploads: 120 s). A timeout
   becomes `ApiError("timeout")`, mapped in `BY_TITLE`, text "The connection is slow. Try again." (uz/ru/en).
2. `Wizard.tsx` last step: while finishing, show a calm panel "Making {name}'s plan…" (not only a spinning button).
   On error or timeout: "Try again" button. Thanks to Step 1.2 a retry is safe.
3. **Split the page gate.** `loading` in `lib/live/db.ts` waits only for what decides *where to go*: `me` and
   `children` (and `skills` while a child plays). The per-child queries load **behind** the page: each block that
   needs one shows its own small skeleton (the existing `BlockError` pattern shows an error with "Try again").
   The questionnaire still waits for its own `answers` query (it starts from saved answers).
4. **Load per-child data only where it is used.** Move the per-child queries out of the global `useDb()` into the
   pages/blocks that need them (or keep them in `useDb` but `enabled` only for the open child and only for kinds that
   page uses). The home page needs plan, daily, progress, access; not chats, bookings, clips, shares. Write in the
   commit how many requests `/parent` makes before and after on a family with one child (target: ≤ 6 before the
   first paint of content).
5. Full-page `Spinner` (AppShell, `/play`, `/play/check`): after **8 s** show text under it — "Still loading… Check
   your internet." and a "Reload" button; after 20 s also a link "Go to home". Never a spinner alone forever.
6. TanStack: set `networkMode: "always"` for queries, so a phone that wrongly reports "offline" still tries, and the
   timeout above ends it.
7. Report it: when the 8 s message shows, send one `POST /api/v1/client-log {kind:"slow_load", path, ms}` (small new
   address, no personal data, rate-limited 10/min per IP; logs only). Then we will see it on the server instead of
   hearing it from parents.

#### Done when (B169)

- With Slow 4G + 6× CPU no screen spins more than 8 s without a message and a way out.
- Finishing the questionnaire answers in < 2 s on the test server with `AI_PLAN` on; pressing it twice is fine.
- `/parent` makes ≤ 6 API calls before showing content for a one-child family.
- Tests: finish idempotency (API), the 8 s message (Vitest with fake timers), `http` timeout → `ApiError("timeout")`.



**After B169 is pushed: STOP 0.** The lead tells Bekzod/Azim to deploy it (`deploy/deploy.sh` on the server; the
coder has no server access) and to check one sign-up + questionnaire on `https://flexikeys.org` on a phone.

---

## Part 1 — B173 — New look for the whole site

### What Bekzod wants (15 Dec 2026)

*"I totally don't like the current look of the website, it is too bland, normal. The part I do like is that it looks
a bit calming and comfortable, but only a bit. It should definitely stay calm and comforting, but it should also be
fun and entertaining."* Inspiration: **Duolingo** and **Lumosity**. The **whole site** changes. The Warm Hills
palette and Cloudy's look are **open to change** (Cloudy stays FlexiKeys' character; how it looks may change).

**The feel, not a copy.** Take *why* those two products work; never their colours, mascot, logos, icons, fonts,
layouts or screens:

- **From Duolingo:** a character with personality who reacts to what you do; chunky, tactile buttons that feel good
  to press (a visible "pressed" state); bold rounded type; a sense of a journey (a path of steps); short, warm,
  slightly playful words; a small, satisfying moment when something is done.
- **From Lumosity:** clean, trustworthy adult pages with lots of white space; every game has its own simple
  illustration and colour, so games are easy to tell apart; skills grouped in a few clear areas with calm progress
  for the parent.
- **FlexiKeys' own:** calm first. Soft but not grey colours, nothing neon, no busy backgrounds, no flashing. Fun comes
  from **character, colour, shape and touch feedback**, not from confetti, stars and things moving everywhere. (This
  keeps Bekzod's 11 Dec game feedback: *"not many stars and animations… welcoming, minimalistic, but with a distinct
  style, not a default thing."*)

### Rules that do not change (check every page against them)

- `CLAUDE.md` "Rules of the product", especially: **the child never sees a number**; the child's screens never show
  failure (no timer, no red, no X, no failure sound).
- **One standout animation per page.** Motion happens **in answer to the user** (press, correct, page enter), not in
  the background forever. `prefers-reduced-motion` and the calm screen setting stop all non-essential motion.
- **Speed (B170 lessons, now design rules):** no `backdrop-filter` on large or fixed areas; no `filter: blur()` on
  anything that moves (bake soft edges into gradients/SVG); no `requestAnimationFrame` loop that runs while nothing
  moves; animate only `transform` and `opacity`; pause background motion when the tab is hidden. Lighthouse mobile
  on every page **not worse than the baseline** from Step 0.
- **Accessibility:** WCAG AA contrast (4.5:1 text, 3:1 large text and controls); visible focus ring; tap targets
  ≥ 48 px (child screens ≥ 64 px); `Target` scanning / dwell / hold-to-confirm / keyboard unchanged and its tests
  green; children with cerebral palsy use these screens, so nothing needs a fast or precise move.
- **Languages:** uz (Latin, with ʻ and ʼ), ru (Cyrillic), en. Every layout must fit the longest of the three
  (Russian is often 30 % longer). Any new font must have Latin Extended + Cyrillic.
- **Code rules:** theme tokens only (`noRawColours.test.ts`); libraries from the `CLAUDE.md` table only; **any new npm
  package needs Bekzod's yes** (ask at a STOP, with the reason and size). Fonts through `next/font` (no new package).
- The demo (`demo.flexikeys.org`, mock mode) keeps working.
- `apps/web/AGENTS.md`: this Next.js version differs from what models know; read the guide in
  `node_modules/next/dist/docs/` before writing routing or rendering code.

### Branch rule (an exception to CLAUDE.md, say it in every B173 commit)

`CLAUDE.md` says "work on `main`". **B173 is done on the branch `redesign`**, because production
(`deploy/deploy.sh`) pulls `main`, and Bekzod wants to approve the look on his own computer before anything goes
live. Commit often on `redesign` and push it (a pushed branch is a backup, not live). `git merge main` into
`redesign` at each STOP if `main` moved. Only after Bekzod's yes: merge into `main` (Step D6).

### How Bekzod looks at it on his computer

The coder adds a "How to look at the new design" section to `docs/redesign/README.md` and the lead pastes the exact
commands at each STOP. Default (no Docker needed, demo data):

```bash
git fetch && git switch redesign && git pull
cd apps/web
npm install
# .env.local with NEXT_PUBLIC_API_MODE=mock   (the coder creates it from .env.example if missing)
npm run dev
# open http://localhost:3000/uz   and the pages named in the report
```

For the final check (D5) also live mode with the real server on his computer (`docker compose up -d` in `apps/api`,
`NEXT_PUBLIC_API_MODE=live`), so sign-in, the questionnaire and Child mode are tried for real. On a phone: the same
Wi-Fi, `npm run dev -- -H 0.0.0.0`, open `http://<computer's IP>:3000`.

### Steps

**D1 — Direction (fk-designer, then fk-coder). STOP 1.**

1. fk-designer reads the current look (`globals.css`, `lib/appearance.ts`, `components/Cloudy.tsx`, `Scenery.tsx`,
   `SkyScene.tsx`, the landing, one parent page, Child mode and two games) and the "before" screenshots, then writes
   `docs/redesign/D1-directions.md` with **three different directions**. Each: a name, 3 sentences on the feel,
   palette (light; dark only if the current site has it), type pair, button style, card style, how Cloudy looks and
   behaves, the one standout motion, what makes it fun, what keeps it calm, and the risk.
2. fk-coder builds `/dev/directions` (a page under the existing `src/app/dev/`, not linked anywhere, not in the
   sitemap): for each direction a **style tile** (palette, type, buttons in all states, a card, Cloudy) and **three
   mock screens**: the landing's first screen, the parent home, and one child game screen. A switch at the top changes
   direction. Phone and desktop.
3. **STOP 1.** Bekzod opens `http://localhost:3000/dev/directions`, picks one (or mixes: "A's colours with C's
   Cloudy"), and answers `Q23` (Telegram button: keep `#2AABEE` or the darker `#0088CC` that passes contrast — the
   designer gives a recommendation that fits the new palette).

**D2 — Design system and page specs (fk-designer). No STOP.**

`docs/redesign/D2-system.md`: tokens (colours with contrast numbers, radius, shadow, spacing, type scale, motion
durations and easing), components (button primary/secondary/quiet, card, input, tabs, dialog, toast, drawer, nav,
the game tile from B172 below, progress for parents, empty/loading/error states), Cloudy (looks, 5–8 expressions,
where it appears, when it moves), sound (which existing `sfx()` tones on which events; nothing new needed).
Then the page specs, one file per batch (list of every route: `find apps/web/src/app -name page.tsx`):

| Batch | Pages |
|---|---|
| 1 | Landing `/[locale]`, pricing, privacy, terms, `/login`, `/signup` (incl. Telegram button), not-found, error |
| 2 | Parent: home, child page, plan, today, questionnaire (`Wizard`), progress, account, helpers, shop/kits |
| 3 | Child: `/play`, Child mode, celebrate screen, play check, **every game** (folds in B172, below) |
| 4 | Therapist, physio, clinic pages |
| 5 | Admin pages (lighter touch: the new tokens and components, no special art) |

**What B172 becomes inside batch 3** (Bekzod's 11 Dec decision stays unless D1 changes it): replace system emoji in
games with **Microsoft Fluent Emoji, Flat style (MIT)** pictures (`https://github.com/microsoft/fluentui-emoji`,
`assets/<Name>/Flat/*.svg`; script `apps/web/scripts/pictures.ts` downloads each once, `npx svgo`, writes
`public/pictures/<id>.svg` + `LICENSE-fluent-emoji.txt` + README credit; no match → keep the emoji and list it; food
and objects should fit Uzbek homes). Every picture sits on **one FlexiKeys tile component** (`components/Tile.tsx`)
used by `Target` in every engine, styled by D2. Stars only where a star *is* the game (Star path, Tap the star). No
"⭐ +N", no confetti, no shine in games. Celebrate screen: Cloudy, one short line, the sticker, a big "Next".
Pictures for one round < 60 KB, the next round's pictures preloaded.

**D3 — Build the system (fk-coder). STOP 2.**

Tokens in `globals.css` / `lib/appearance.ts`, fonts in `layout.tsx`, the components in `components/`, the new
Cloudy. Update `/dev/directions` into `/dev/system` that shows every component in every state. Old palettes:
remove the appearance switch options the new design replaces (keep dark mode and calm screen if they exist), and
say what was removed. Tests green. **STOP 2:** Bekzod looks at `/dev/system` and the landing.

**D4 — Build the pages, one batch per step (fk-coder; fk-designer reviews each batch's screenshots). STOP 3, 4
and 5 after batches 1, 2 and 3; batches 4 and 5 together, then STOP 6.**

For each batch: build → Playwright "after" screenshots in `docs/redesign/after/` → fk-designer review →
fixes → tests green → commit → report. While the coder builds batch N, the designer may write the spec of batch
N+1. Batch 3 also includes the B172 checks: every game kind in `lib/games/index.ts` `GENERATORS` and every older
activity in `registry.ts`, at 390×844 and 1024×768: no sharp corners, no emoji where a picture exists, no stars
outside the two star games, never more than one moving thing at a time, never more than 6 words for the child.

**D5 — Final check (lead + fk-coder). STOP 7.**

- Full test suites, `npm run typecheck`, `npm run lint`, `npm run build`, e2e (`npm run e2e`) green.
- Lighthouse mobile for `/uz`, `/login`, `/parent`, `/parent/child/[id]`, `/play`: numbers next to the baseline in
  `docs/perf-2026-12.md`. Not worse anywhere; if worse, fix before STOP.
- ru and en screenshots of batches 1–3 (text fits).
- Live mode on Bekzod's computer: sign up, questionnaire, plan, Child mode, two games.
- `docs/redesign/README.md`: what changed, before/after pairs, what was removed, open ideas.
- **STOP 7:** Bekzod checks on localhost (computer + phone). He says **yes**, or lists changes (they become the
  next step, then STOP 7 again).

**D6 — Merge and go live (only after Bekzod's written yes).**

Merge `redesign` into `main` (merge commit `feat: B173 new look`, tick B173 in `TASKS.md`), push. Production changes
only when someone runs `deploy/deploy.sh` on the server: the coder has no server access, so the lead tells Bekzod /
Azim to run it and to check `https://flexikeys.org` afterwards (deploy/README.md). Then the demo on Vercel updates
from `main` by itself, if it is set up that way (check `apps/web/DEPLOY-VERCEL.md`).

---

## Part 2 — B174 — Clean backend (same stack, same API)

### What Bekzod wants (15 Dec 2026)

*"While the code is working, it is a complete mess. It must be restructured in a professional way, so if someone
wants to view the code, they can understand what is going on."* Same stack (FastAPI, PostgreSQL, SQLAlchemy 2,
Alembic, arq). **The API stays exactly the same and the website keeps working.**

Start only after B173 is merged into `main`. Work on the branch **`backend-layers`** from `main` (same exception to
CLAUDE.md as B173, same reason: one big change, merged once, after checks).

### What is messy today (found 15 Dec 2026, `apps/api/app/modules/`, ~20,900 lines incl. tests)

- **Routers do everything.** For example `plans/router.py` (309 lines) holds the request/response classes
  (`PlanOut`, `DayOut`…), database queries (`select(...)` in 12 places), the business rules (`create_plan`,
  `plan_days`, `paused_dates`) and the routes, in one file. Same pattern in `play/router.py` (554), `auth/router.py`
  (633), `intake/router.py` (310), `today/router.py` (355), `therapists/router.py` (331).
- **Modules import each other's routers** to borrow helpers: `plans` imports `billing.router.is_pro` and
  `children.router.get_visible_child`; `accounts/helpers.py` imports `auth.router.normalize_email` and
  `billing.router.family_of`. A router should only be imported by `main.py`.
- Request/response classes are spread across routers; there are no `schemas.py` files per module.
- Long functions mix checks, queries and decisions, so a reader has to hold everything at once.

### The target structure (fk-architect writes it fully in `docs/architecture/B174-plan.md`; this is the frame)

```
apps/api/app/
  main.py            # builds the app, includes routers (unchanged entry: app.main:app)
  worker.py          # arq jobs (unchanged entry: app.worker.WorkerSettings)
  cli.py             # unchanged entry: python -m app.cli
  core/              # settings, db session, errors, logging, crypto, storage, redis (moved from app/*.py,
                     #   old paths re-export for one release only if migrations/env.py or deploy needs them)
  modules/<name>/
    router.py        # HTTP only: path, dependencies, call the service, return a schema. No select(), no rules.
    schemas.py       # ApiModel request/response classes of this module
    service.py       # the rules: what happens and in which order. No FastAPI, no HTTP status codes except AppError.
    repository.py    # every database query of this module (the only place with select/insert/update/delete)
    models.py        # SQLAlchemy tables (already exists; table definitions do not change)
    <domain>.py      # pure logic that already lives apart (engine.py, safety.py, questionnaire.py…) stays
    README.md        # 5–15 lines: what the module is for, its addresses, who calls it
```

Rules for the structure:

1. **Dependency direction:** router → service → repository → models. A module uses another module **only through
   that module's `service.py`** (or a pure domain file), never its router or repository.
2. Names say what they do (`get_visible_child`, not `gvc`; `PlanService.create_for_round` or plain functions — the
   architect picks one style and uses it everywhere).
3. Every module and every public function gets a one-line docstring that says **why**, not what. Comments for the
   non-obvious rules (link the product rule number from `CLAUDE.md`).
4. Functions ≤ ~50 lines, files ≤ ~350 lines as a guide; split by meaning, not by count.
5. Remove dead code only with proof it is unused (grep + tests); list it in the commit message.
6. Keep the existing access check pattern (`require_child_access`) and error pattern (`AppError(409, "code")`).

### What must stay exactly the same (checked at every step, not only at the end)

- `apps/api/openapi.json` **byte-identical**: `UPDATE_OPENAPI=1 uv run pytest tests/test_openapi.py` then
  `git diff --exit-code apps/api/openapi.json`. Same paths, methods, bodies, field names (camelCase), status codes,
  error codes.
- Database: no new migration; `uv run alembic check` reports no difference. Never edit a pushed migration.
- Entry points `app.main:app`, `app.worker.WorkerSettings`, `python -m app.cli …` (used by Docker and
  `deploy/`), and every env variable name.
- All tests green (`uv run pytest`, ~90 files), `uv run ruff check .`, `uv run ruff format --check .`,
  `uv run mypy app tests migrations`. Tests may be moved or split; **no test may be deleted or weakened** to make a
  step pass. Website `npm run typecheck` and `npm run e2e:live` (against the local API) green at the end.

### Steps

**A1 — Plan (fk-architect). STOP 8.** Writes `docs/architecture/B174-plan.md`: the final folder tree, the style
choice (rule 2), the order of modules, and for each module the list of what moves where. Order: one **pattern module**
first (`kits`, 227 lines: small but has routes, queries and rules), then from least to most depended-on, `auth`,
`accounts`, `children`, `billing` last because others import them. Also `docs/architecture.md` draft (see A3).
**STOP 8:** Bekzod reads the short summary (not the whole plan) and says go.

**A2 — Move module by module (fk-coder; fk-architect reviews each diff).** One module per step, one commit per
module: `refactor: B174 <module> into router/schemas/service/repository`. After each module: the checks above. After
the pattern module (`kits`) **STOP 9** so Bekzod can open one module and see if he can read it. Then no STOP until
about half the modules are done (**STOP 10**), then **STOP 11** at the end.

**A3 — Explain the code (fk-architect writes, fk-coder checks every claim against the code).**
`docs/architecture.md`, short and plain: one picture (Mermaid) of the layers; the folder tree with one line each;
"follow one request" (a parent opens today's task: browser → `/api/v1/children/{id}/today` → router → service →
repository → database → back); how to add a new address (6 steps); where the product rules are enforced. Update the
"Where things live" part of `CLAUDE.md` (the line "New feature = new folder in `app/modules/` with a `router.py`"
becomes the new pattern).

**A4 — Merge (after Bekzod's yes at STOP 11).** Merge `backend-layers` into `main`, tick B174, push. Before the
deploy: run the whole site once in live mode on Bekzod's computer (sign-in, questionnaire, plan, Child mode).
Deploy as in D6. After the deploy, the lead asks Bekzod/Azim to check `fk logs api --since 30m` for errors.

---

## Part 3 — The leftovers of the 11 Dec file (B175, B170, B171)

Back to the normal `CLAUDE.md` way: **work on `main`**, one task at a time, tick it in `TASKS.md` in the same
commit, tests green, short plain report after each. The lead still uses the same agents (coder builds, lead
reviews; designer only for new screens or texts on a screen) and STOPs after each task (STOP 12, 13, 14).

File names below were right on 11 Dec. B173 and B174 move things: find the new place before changing code, and
write the new paths in the commit message.

Order: **B175**, then **B170**, then **B171**. All new texts in uz, ru, en (Uzbek Latin). Product rules stay.

### B175 — say clearly who does the plan (was B169 Step 3)

After B173 is merged. Work on `main`. fk-designer specs the two cards in the B173 style (short), fk-coder builds.
Uses the B173 card, button and icon components (not plain `lucide-react` if B173 chose other icons).

Change the plan-ready screen (`Ready` in `Wizard.tsx`) and the first visit of `/parent/child/[id]`:

- Title stays "{name}'s plan is ready".
- Replace the lead + "Coming soon" with **two short cards side by side** (stacked on phones), icons from `lucide-react`:
  - **"Exercises — you and {name} together"**: "You watch the short video and do it with {name}. {min} minutes a
    day. Mark it done." (Hide this card when `exercisesAllowed` is false; show the existing games-only / held text.)
  - **"Games — {name} plays"**: "Open Child mode and give {name} the phone or tablet. You stay nearby. Games end by
    themselves."
- Buttons: primary **"Start today's task"** (`/parent/child/[id]`), secondary **"Open Child mode"** (`/play`).
- Remove "Coming soon: a short play check…" from this screen (it confused the parent; the play check stays in the
  product where it is).
- On the child page, the first time only (a flag in `localStorage`, no personal data), a one-line banner with the same
  two sentences and "Got it".
- Uzbek texts: simple words a parent with no tech background understands. Write the ru/en ones with the same
  meaning. Ask Bekzod to read the Uzbek once before pushing (put it in the commit message: "Uzbek texts need
  Bekzod's check").

**Done when (B175):** the plan-ready screen and the first visit of the child page say who does the exercises and who
plays the games, in uz/ru/en; Bekzod has read the Uzbek texts.

---

### B170 — the site lags (what is left after B173)

The 11 Dec measurements and causes still stand (B170 Step 0 was done as the B173 baseline in
`docs/perf-2026-12.md`). B173 already had to follow the speed rules (no large `backdrop-filter`, no blur on moving
things, no idle animation loop, motion only on `transform`/`opacity`). So B170 now does only what is left:

1. **Measure again** on `main` after B173 + B169, the same way as the baseline (Lighthouse mobile for `/uz`,
   `/login`, `/parent`, `/parent/child/[id]`, `/play`; Chrome Performance with 6× CPU: 10 s idle on `/parent`, 5 s
   scrolling; `next build` first-load JS per route). Write the numbers next to the baseline.
2. **Cloudy:** whatever Cloudy became in B173 — its animation loop runs only while it moves (idle CPU on `/parent`
   ~0). Weak devices (`navigator.hardwareConcurrency <= 4`, `deviceMemory <= 4`, or a small touch screen) get a still
   Cloudy that is still clickable; the parent can turn movement back on in the account settings.
3. **Any blur or backdrop-filter left** on a large or moving area: replace with pre-blurred shapes or opaque colours,
   same look (compare screenshots).
4. **Less JavaScript on first load:** lazy-load each game's player (`next/dynamic` per engine in the activities
   registry), so parent pages don't ship the game code. Fonts: only the weights the B173 type scale uses.
5. **The server:** the slowest API addresses of a parent page load (access log timings). Anything over 300 ms on the
   test server: a note in `docs/perf-2026-12.md`, and a fix if simple (missing index, N+1 query — now easy to find,
   since all queries live in `repository.py`); else a new task in `TASKS.md`.

**Done when (B170):** Lighthouse mobile Performance ≥ 85 on `/uz` and ≥ 75 on `/parent` (or a clear improvement in
numbers and what would have to go to reach the target); idle `/parent` with 6× CPU: main thread < 5 % busy; no
dropped frames while scrolling on a mid laptop; tested on a real cheap Android phone (Azim's weekly phone test) and
the result written down.

---

### B171 — Real Uzbek voice in the games (voicelab.uz)

Unchanged from 11 Dec except: game files may have moved in B173 (find `ctx.say` / `speak` call sites again), and
Bekzod runs the generator script on his computer (the key is his; never in git, a log or the chat).

#### Why

Small children (and many with CP) can't read. Today the games speak through the browser's own voice
(`apps/web/src/lib/audio.ts` `speak()`, `speechSynthesis`, only `localService` voices). **Almost no phone has an Uzbek
voice, so in Uzbek the games are silent**: no instruction, no word, no praise. Uzbek families are most of our users.

#### What exists

- `lib/audio.ts`: `speak(text, lang, queue)`, `stopSpeech()`, `setMuted()`, `playClip(...urls)` (plays recorded clips
  in a row: used for a parent's own voice on My Voice cards), `sfx()` tones.
- `features/play/context.tsx`: games call `ctx.say(text, lang?, queue?)` → `speak()`. About 22 call sites in
  `features/activities/*.tsx` (instructions in `ctx.uiLang`, words in `ctx.learnLang`), `Aac.tsx`, `Trees.tsx`,
  `Shop.tsx`, `ChildMode.tsx`.
- Words come from `content/vocab.ts`, `content/words.ts` (`SOUND_GROUPS`, `RHYMES`, `DROPS`), `lib/games/pools.ts`.
- CSP already allows `media-src 'self'`: files under `/audio/...` on our own site play without CSP changes.

#### voicelab.uz API (checked 11 Dec 2026 — read https://docs.voicelab.uz/api/tts once before coding)

- `POST https://api.voicelab.uz/v1/tts`, header `Authorization: Bearer vlk_...`, optional `Idempotency-Key` (8–128
  chars). JSON: `text` (required), `language` (`"uz"`), `voice_id` (`voice_...` from `GET /v1/voices`), optional
  `model_id` (`lison` / `lison-v2`), `speed` (0.5–2.0), `use_cache: true`. Answer `200` = **WAV bytes** (mono, 16-bit,
  24 kHz), or `202` with a `status_url` to poll (`GET /v1/tts/generations/{id}` → `audio_url`).
- Rate limits: https://docs.voicelab.uz/api/errors#rate-limits — respect `Retry-After`.

#### Rules

- Follow `CLAUDE.md` (work on `main`, add + tick the task in `TASKS.md`, tests green, `feat: B171 ...`).
- **The API key never goes into git, a test, a log or the chat.** The generator script reads `VOICELAB_API_KEY` from
  the developer's shell environment only. The website never calls voicelab: audio is made once, offline, and served
  as our own static files (no child's data or text goes to a voice company at play time).
- The device voice stays as the fallback for ru/en and for any line without a file.
- No new npm package. The generator is a Python script run with `uv run` / `uvx` (stdlib `urllib` + `ffmpeg` on the
  developer's machine).

#### Step 0 — TASKS.md

B171 was added in Part 0 Step 0. Replace its line with this one (it has the Done when line):

```
- [ ] **Bekzod** — `B171` Uzbek voice in the games: every fixed line made once with voicelab.uz, served from /audio/uz, device voice as fallback (11 Dec 2026)
  - Done when: in Uzbek every game's instruction, every picture word and the praise lines are heard on a phone with no Uzbek device voice; missing lines are listed by a test; no API key in git
  - Needs: —
```

#### Step 1 — the list of lines (`apps/web/scripts/voice-lines.ts` → `apps/web/src/content/voice/uz.lines.json`)

A script (run with `npx tsx scripts/voice-lines.ts`) that writes every Uzbek text a game can say, as
`[{ "id": "<hash>", "text": "...", "source": "vocab|words|ui:<key>|praise" }]`, sorted, no duplicates:

1. **Every word a picture can stand for** in Uzbek: `VOCAB` names, `SOUND_GROUPS.uz`, `RHYMES.uz`, `DROPS.uz`, numbers
   0–20 (and 0–100 if a game says bigger numbers: check `math.ts`), colours, shapes.
2. **Every UI string passed to `ctx.say` / `speak`** in Uzbek: find each call site; when it passes `t("key")`, add
   that key's Uzbek text. Instructions ("Listen and find", "Watch how to play", each game's how-to line, each
   Secret Rule's rule, Do What I Say commands).
3. **Sentences with a slot** (for example "Find the {word}"): **do not** make one file per combination. Split them:
   say the fixed part and then the word as two clips (`queue = true`). Change the call site if it builds one string.
   If Uzbek grammar needs a suffix on the word (for example *olma**ni** top*), record the word with that suffix as
   its own line (`source: "words+ni"`) and use it there. List every such case in the commit message.
4. **Praise and gentle "try again" lines**: 6 short praise lines and 3 calm retry lines in Uzbek (new texts, warm,
   no "wrong"). Ask Bekzod to approve these 9 lines (put them in the commit message).

`id` = first 16 hex chars of `sha256("uz\n" + normalized text)`; normalize = trim, single spaces, Uzbek apostrophes
unified to `ʻ` (oʻ, gʻ) and `ʼ`. The same function is used at play time (Step 3). Print the total character count:
that is the cost estimate.

#### Step 2 — make the audio (`apps/web/scripts/voicelab.py`, run by Bekzod on his computer)

1. `--voices`: calls `GET /v1/voices`, prints the Uzbek voices. `--sample <voice_id>`: makes 10 sample lines (a word,
   an instruction, a praise line, a sentence with oʻ/gʻ/q/x/h) into `tmp/voice-samples/` for Bekzod to choose
   (warm, calm, clear; a child-friendly voice; `speed` about 0.9). The chosen `voice_id` and `speed` go into
   `src/content/voice/uz.voice.json` (not secret).
2. Default run: for each line in `uz.lines.json` without a file yet, `POST /v1/tts` with `language: "uz"`, the voice,
   `use_cache: true`, `Idempotency-Key: <id>`. Handle `202` by polling with backoff (max 60 s). On `429` wait
   `Retry-After`. Then convert with ffmpeg: trim silence at both ends, normalize loudness (`loudnorm=I=-18`), mono,
   **MP3 48 kbps** (plays on every phone, ~6 KB per second) → `apps/web/public/audio/uz/<id>.mp3`.
3. `--dry-run`: prints how many lines and characters would be sent. **Always run it first and show Bekzod the
   number** (cost). Check voicelab's terms allow using the audio in our product (commercial use) before the full run.
4. Writes `src/content/voice/uz.manifest.json`: `{ "<id>": <duration_ms> }` for the files that exist.
5. Never prints the key. If `VOICELAB_API_KEY` is missing, stop with a clear message.

Commit the MP3 files and the manifest (expected well under 20 MB in total). Add to `README.md` a "Game voice" section:
how to add a line, re-run, and choose another voice.

#### Step 3 — play the files (`lib/audio.ts`)

1. `speak(text, lang, queue)`: if `lang === "uz"` and the manifest has `idOf(text)`, play
   `/audio/uz/<id>.mp3` through the same queue as `playClip` (cut off what is playing unless `queue`). Else the old
   device voice path (unchanged). `setMuted` / `stopSpeech` stop clips too (they do already for `clip`).
2. Load the manifest lazily (dynamic `import()` of the JSON) the first time Uzbek is spoken, so parent pages don't
   ship it.
3. **Preload a round's clips**: export `preloadSpeech(texts: string[], lang)` (creates `Audio` objects with
   `preload="auto"`, max 12 at a time); call it when a round starts with the round's prompt and item words, so the
   voice starts at once on a slow connection.
4. Cache: add a header rule for `/audio/:path*` → `Cache-Control: public, max-age=31536000, immutable` (file names
   are content hashes) in `next.config.ts` and in Caddy if Caddy serves static files.
5. In development, a line with no file logs `console.warn("[voice] missing uz line:", text)` once per text.

#### Step 4 — which games get the voice first

All games share `ctx.say`, so most get it at once. Check these by hand in Uzbek on a phone with sound, in this order:
1. **Every game's how-to / instruction line** and "Watch how to play" (Card Pairs, Secret Rule).
2. **Language games**: Listen and find (`listen_pick`), Do What I Say, Rhyme, Word Builder, Shopping List.
3. **Memory / In order / Star path** (the word of each picture as it lights up), Dots drawing (the picture's name),
   Keyboard and Board words.
4. **Find Cloudy / Grow Cloudy** instructions and the praise lines.
5. AAC / My Voice cards: a parent's own recording still wins over the generated voice (keep `playClip` first).

#### Step 5 — tests

- Vitest: `idOf` normalisation (apostrophes, spaces) gives the same id for the same text.
- Vitest: **every Uzbek line the games can say has a file**: run each generator in `lib/games` for 50 seeds per kind
  in Uzbek, collect the texts their players would pass to `say` (or the round's prompt/word fields), and check each
  `idOf` is in `uz.manifest.json`. A missing line fails the test with the text, so a new game can't ship silent.
- Vitest: `speak("…", "uz")` with a manifest hit plays a clip and does not call `speechSynthesis`; a miss falls back.

#### Done when

- On a phone with no Uzbek device voice, in Uzbek: instructions, words and praise are heard in all games.
- The "every line has a file" test is green. Lighthouse for `/parent` is not worse (manifest lazy, audio only in play).
- No key in git (`git grep vlk_` is empty).

#### Later (not this task)

Russian and English with the same scripts (`language: "ru"` / `"en"`, a voice each); voice-over for exercise videos
(`V3`); Cloudy's spoken lines on parent pages.


---

## Later (not in this file)

- Uzbek Cyrillic (uz-Cyrl) as a 4th language: the parent feedback of 11 Dec was written in Cyrillic. Add as a
  question for Bekzod in `TASKS.md` section 6 during B175.
- A custom FlexiKeys picture set drawn in the B173 style, replacing Fluent pictures one by one; the dragon art (`Q16`).
- Restructuring the website code (`apps/web`) the same way as B174, if Bekzod wants it after seeing B174.
- Russian and English game voice (B171 scripts, a voice each).

## Summary of STOPs (for Bekzod)

| STOP | After | Bekzod does |
|---|---|---|
| 0 | Setup + B169 fixed | Have B169 deployed, check it on a phone, say go |
| 1 | D1: three directions on `/dev/directions` | Pick one (or mix), answer Q23 |
| 2 | D3: design system on `/dev/system` | Look, say go or list changes |
| 3, 4, 5 | Page batches 1, 2, 3 | Look on localhost (computer + phone) |
| 6 | Batches 4 + 5 | Quick look |
| 7 | D5 final check | **Yes → merge and deploy**, or list changes |
| 8 | A1 backend plan | Read the summary, say go |
| 9 | `kits` module done | Open it, say if it reads clearly |
| 10, 11 | Half / all modules | Say go; at 11, yes → merge and deploy |
| 12, 13, 14 | B175, B170, B171 | Read the Uzbek texts (B175, B171), choose the voice (B171) |

At every STOP: under 75 % usage → "go on"; at 75 % → close, and next time start with *"Read docs/agents/PROGRESS.md
and docs/agents/task-file.md and go on from Next."*
