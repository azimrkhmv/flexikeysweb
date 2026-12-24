# Progress — updated 23 Dec 2026
Backend (this file, branch `main`, spec docs/agents/backend-task-file.md). The design's progress (B173) is in this same
file on branch `redesign`: when `redesign` is merged, keep both.
Lead model: Opus 5.6      Phase: Phase 4 of the plan of 22 Dec 2026, the new look ("Now" at the top of `TASKS.md`)

## Done
- B181 steps 1-6: task file (its B179 is B181: the number was taken), agent file fk-api-coder, TASKS.md, baseline; test slots
  (slots 1 and 2 ran at the same time, both green); app/core/ (182acc6); public doors (9b691d0); tests/test_architecture.py
- Public doors are FROZEN from here (spec section 3). Settled by the lead: `Therapist` lives next to `Admin` in
  accounts/access.py (a service takes no fastapi.Depends); `_new_account` is `new_account`
- Before: B169 (server 9bab635, website a1db459), B177 (f3959ea)

- B181 step 7: docs/architecture/B174-plan.md (accepted by the lead) and the draft docs/architecture.md

- BSTOP 1 (17 Dec): Bekzod said 2 workers at once, fix B182 first, go on to kits
- B182: the data export works for every name (16d2c40)
- B174 Step 0 merged (637654a), audit is finished; gates green, 985 passed
- B174 wave 1: kits merged (3ac5560), reviewed by the architect; gates green, 985 passed

## Now
- BSTOP 2 (17 Dec): Bekzod said go on. B185: yes, take both out. B187: clear. B186: he asked what it means and has not
  chosen yet whether the stored health answers are deleted (A) or kept unused (B). Not deleted until he says so.
  If A: a finished round cannot be changed and a new one opens only after 3 months, so the round must be reopened too
- B185, B186 (every use stops), B187 (server part), B188 fixed on main

- B174 wave 2 merged (8984e76): billing + pilot, children + privacy, accounts. The architect compared 875 requests with the
  old code: no difference. Gates after each merge green, 1016 passed
- B174 wave 3 merged (3bf13f7): auth, places + clips, videos + console + health + client_log. The architect compared 1,542
  requests with the old code: no difference for the caller. Gates of each merge green, 1016 passed. Old bugs: B190 to B196;
  B190 (sign-in limits) is fixed on main
- BSTOP 3 (20 Dec): Bekzod said go on with wave 4, 2 workers. B189: delete the voice, keep the clips. B186: A,
  delete the stored health answers. He also wants the deploy prepared
- Deploy check of c98dab5 (20 Dec): the website in live mode against the server on this laptop, all 20 journeys of
  e2e-live work (B178 has what the tests themselves need)
- 21 Dec: Bekzod said yes to the deploy. 919a68e is LIVE on flexikeys.org (database 0049), with B200 and B204. The way
  back: images `before-919a68e`, ~/backups/before-919a68e and ~/flexikeys-d038ecd.bundle on the server
- 21 Dec: Bekzod said yes to the "Are you sure?" window of the health consent (B186, website part)
- 22 Dec: 4194b93 is LIVE on flexikeys.org (database 0050): the website part of the Android app (B213), B214, B216, B180. The
  way back: images `before-4194b93` and ~/backups/before-4194b93 on the server
- 22 Dec: B178 done, all 20 live tests are green on GitHub
- 22 Dec: Phase 2 of the plan: finished tasks moved from `TASKS.md` to `docs/tasks-done.md`
- 22 Dec: Phase 3: two coders in their own worktrees (`p3-safety`, `p3-reliability`), reviewed by the architect, merged into
  main: B210, B203, B201, B195, B193 and B212, B183, B192, B205, B191, B202, B194, B176, B220. Not deployed. The deploy
  runs migration 0051
- 23 Dec: B211 done (tests for product rule 7, no breach found). Next: the deploy, with Bekzod's yes
- 23 Dec: Bekzod said yes to the deploy. a424ef2 is LIVE on flexikeys.org (database 0051). The way back: images
  `before-d1576f1`, ~/backups/before-d1576f1 and ~/flexikeys-4194b93.bundle on the server
- 23 Dec: B221 to B225, B227, B228 on main, not deployed. B173 is built on `redesign`, waits for Bekzod's yes on localhost

## Next
- B174 wave 4 merged (b8c3817): plans, intake, today. The architect compared 1,182 requests with the old code: no
  difference. Gates of each merge green, 1023 passed. Old bugs: B197 to B199 (B199 is fixed on main), more in B194
- B189 and B186 A are on main, server and website. All 20 tests of e2e-live passed with them. Not deployed yet
- B174 wave 5 merged: therapists (b8a4f9e), play (d9eb27a), assistant (767b601). All 20 modules are done, 1031 tests. The architect compared 1,758 requests with
  the old code: no difference. Old bugs: B200 to B209; fixed: B200, B204, B206 to B209. docs/architecture.md is done. BSTOP 4 (21 Dec): Bekzod
  said yes to the deploy of main (95658a2) and to B180
- The query `owned_family` is in three repositories (billing, children, privacy), `lock_family` in two (children, accounts).
  The lead left them on purpose (21 Dec): two lines each, and one shared place would tie the modules together

## Decided by the lead (plan part 6)
- Other modules may use service.py or another service file that the module's README names (accounts/admin, assistant/ai,
  auth/tokens, children/consents, places/reminders, plans/refine, play/tries, therapists/form)
- The Step 0 coder may change app/main.py and app/models.py, in that one commit only
- What the architect found beyond B174 is B182 (done), B183, B184, and from the kits review B185 to B188

## Traps found (for the plan and every worker)
- openapi.json holds the docstring of every address and of every schema class: do not change one word of them
- Six classes have their file path in openapi.json, because two modules use the same class name: play/router SlotOut,
  videos/router Decision, therapists/router InviteOut, accounts/helpers InviteOut, places/bookings Decision, places/clinic
  SlotOut. Moving one changes openapi.json; the plan says what to do with them

## Workers now
| Worker | Module(s) | Slot | Branch | State |
|---|---|---|---|---|
| 1 | Step 0 (with audit) | 1 | b174-step0 | merged |
| 1 | kits | 1 | b174-kits | merged |
| 2 | billing + pilot | 1 | b174-billing-pilot | merged |
| 2 | children + privacy | 2 | b174-children-privacy | merged |
| 2 | accounts | 1 | b174-accounts | merged |
| 3 | auth | 1 | b174-auth | merged |
| 3 | places + clips | 2 | b174-places-clips | merged |
| 3 | videos + console + health + client_log | 1 | b174-videos-console | merged |
| 4 | plans | 1 | b174-plans | merged |
| 4 | intake | 2 | b174-intake | merged |
| 4 | today | 1 | b174-today | merged |
| 5 | play | 1 | b174-play | merged |
| 5 | therapists | 2 | b174-therapists | merged |
| 5 | assistant | 2 | b174-assistant | merged |

## Test baseline
17 Dec 2026, f3959ea, on Bekzod's laptop: 947 passed, 1 failed, 5.3 minutes. After B181 step 6: 971 passed, the same 1 failed. Known failure: `test_worker.py::test_the_scheduled_job_runs`
(no `signal.SIGUSR1` on Windows). openapi.json, `alembic check`, ruff and mypy clean.

## Waiting for Bekzod
- A try of the Android app on a real phone (B213): sign up and answer the questions (the phone check of STOP 0), film an
  exercise and send it, a card photo, a game with sound
- Q26, the Google Play organization account: the team is registering a YATT
- The full list, also of other people, is "Waiting for a person" at the top of `TASKS.md`
- B198: the physiotherapist decides about "Not sure". A native speaker reads the new Uzbek texts of B186

## Notes for the next session
- `AI_PLAN` is not in the server's .env.prod, so the AI plan is off (21 Dec). The spec's log command finds no finish times: the
  API runs with `--no-access-log` and Caddy has no log. After the deploy, slow pages show as "client slow_load" lines
- Android app: `apps/app/README.md`. On Bekzod's laptop Java 21 is in `%LOCALAPPDATA%\Programs\Temurin`, the SDK in
  `%LOCALAPPDATA%\Android\Sdk`, an emulated phone called `fk` (2 GB memory: close other heavy programs)
- Start the session's shell in `flexikeysweb-api\apps\api`: a worker gets its own worktree only from inside the repository
- Two full suites at the same time take 8 minutes instead of 4 to 5 each, lowest free memory 0.5 GB: not three. One suite
  split by files over slots 0, 1 and 2 takes 1.5 to 3 minutes (21 Dec); keep the files in their normal order (B194)
- Agents are found only in the start folder and above it. Bekzod starts in `Desktop\FlexiKeys` (above this repository),
  so the three files of `.claude/agents/` are also copied to `Desktop\FlexiKeys\.claude\agents\`. Change both.
- `next.config.ts` on `redesign` lets `/dev/directions` frame itself, in `next dev` only. Delete it together with the page
  (and its line in colourAllowList.txt) once D3 replaces the page with `/dev/system`
- Weak spots the coder saw: A Cloudy pale on turquoise; B right third of the desktop parent home empty; C big white area on
  the parent home, dark mode quiet. All: Windows emoji stand in for the batch 3 pictures. D2 should answer these
- A's corner stitches meet as X shapes on the quilt: keep that off child screens (rule 7)
- B169 was not checked: on a real phone, with a real AI call, in ru in a browser, at tablet size; a11y, pages and offline
  e2e files were not run locally
- B169 known gap: the background AI plan can replace the first plan while a page is open; "Done" on an exercise that is
  no longer in it then fails until the page is reloaded
- e2e tests B103 and the spec sign-up need `--timeout=120000` on Bekzod's laptop
- `npm run build` ends with exit 1 on Windows only because postbuild uses `cp`

# Design (B173), branch `redesign`
Lead model: Opus 5.5      Branch: redesign (from main f3959ea)      Last code commit: 3981474
Phase: B173  Step: D1 done, at STOP 1      STOP 0 (B169 deploy + phone check) is still open too

### Done
- Step 0 items 1–6: task file, agent files, TASKS.md entries, this file, branch `redesign`
- B169: server 9bab635, website a1db459, reviewed and pushed to main. CI after it: no new failures (ci-web 3 and ci-api 1
  failed before too; e2e-live the same 15 as before, see B178)
- B177: the other-family test runs again and passes (f3959ea, main)
- D1: docs/redesign/D1-directions.md, page `/dev/directions`, 24 pictures in docs/redesign/d1/

### Now
- STOP 1 answered (22 Dec): Bekzod chose F, Buddy. Next: bring `main` into `redesign`, the baseline, then D2 for F, with its
  dark mode and style tile. Still open from STOP 1: points 2 to 4 below
- STOP 1, second round (16 Dec): the team did not like A to D and sent four reference pictures (not in the repository). Options
  E Fresh, F Buddy, G Dream, H Blossom follow them (c5332a0 to a0f7686, D1-directions.md part 4b). The team now picks E, F, G
  or H (or a mix); the lead recommends F, then G. E to H have no dark mode and no style tile yet: make them for the chosen one
- First round: Bekzod and the team pick A, B, C or D (or a mix) on http://localhost:3000/dev/directions. D "Today, tidied" was
  added at Bekzod's request (6a192b7), rejected, and redone with Cloudy on top in front of a sun (bccd5d7). The team also has a private claude.ai page with the same pictures
- Found while making D, both on the real site, no task yet: Nunito draws ʻ too wide ("oʻ yin"), and Russian titles show in
  Arial because "Fredoka Fallback" comes before Nunito. Both fixes exist in D only

### Next
- Baseline (Part 0 Step 0 item 7), NOT done yet: "before" screenshots, B170 Step 0 measurements, test counts. Do it on
  `redesign` before D3 changes any page
- D2 (fk-designer): design system from the chosen direction, then page specs batch by batch
- B178 (e2e-live helper) before D6

### Waiting for Bekzod
- STOP 0: run `deploy/deploy.sh`, one sign-up + questionnaire on a phone, and `grep AI_PLAN deploy/.env.prod`
- STOP 1: 1) direction E, F, G, H or a mix (lead recommends F); 2) Q23 Telegram button `#0088CC` (recommended);
  3) check the new Uzbek texts L5, L8, P4, P6 in D1-directions.md 1.5; 4) may the new look replace the 8 colour schemes
  (dark mode and calm screen stay, "My colours" becomes the six skill colours)
