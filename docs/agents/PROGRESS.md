# Progress — updated 17 Dec 2026
Backend (this file, branch `main`, spec docs/agents/backend-task-file.md). The design's progress (B173) is in this same
file on branch `redesign`: when `redesign` is merged, keep both.
Lead model: Opus 5.5      Phase: B181 ground work

## Done
- B181 step 1–2: task file copied (its B179 is B181: the number was taken), agent file fk-api-coder, TASKS.md, baseline
- Before: B169 (server 9bab635, website a1db459), B177 (f3959ea)

## Now
- B181 step 3: test slots in tests/conftest.py

## Next
- Step 4 app/core/, step 5 public doors, step 6 architecture test, step 7 the plan (fk-architect), then BSTOP 1

## Workers now
| Worker | Module(s) | Slot | Branch | State |
|---|---|---|---|---|
| — | — | — | — | none running |

## Test baseline
17 Dec 2026, f3959ea, on Bekzod's laptop: 947 passed, 1 failed, 5.3 minutes. Known failure: `test_worker.py::test_the_scheduled_job_runs`
(no `signal.SIGUSR1` on Windows). openapi.json, `alembic check`, ruff and mypy clean.

## Waiting for Bekzod
- The deploy and the phone check (STOP 0)
- `grep AI_PLAN deploy/.env.prod` on the server (is the AI plan on?). The spec's log command finds no finish times: the
  API runs with `--no-access-log` and Caddy has no log. After the deploy, slow pages show as "client slow_load" lines

## Notes for the next session
- Agents are found only in the start folder and above it. Bekzod starts in `Desktop\FlexiKeys` (above this repository),
  so the three files of `.claude/agents/` are also copied to `Desktop\FlexiKeys\.claude\agents\`. Change both.
- B169 was not checked: on a real phone, with a real AI call, in ru in a browser, at tablet size, and the e2e-live suite,
  a11y, pages and offline e2e files were not run. Run those in the baseline step.
- B169 known gap: the background AI plan can replace the first plan while a page is open; "Done" on an exercise that is
  no longer in it then fails until the page is reloaded
- New task B176: the therapist's form still waits for the AI inside its request
- e2e tests B103 and the spec sign-up need `--timeout=120000` on Bekzod's laptop
