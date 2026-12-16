# Progress — updated 16 Dec 2026
Lead model: Opus 5.5      Branch: main      Last code commit: a1db459 (B169 website)
Phase: B169 done, at STOP 0      Also running: B173 D1 item 1

## Done
- Step 0 items 1–4: task file copied, agent files, TASKS.md entries, this file
- B169: server 9bab635, website a1db459, both reviewed by the lead and pushed. Server tests 946 passed, 2 known
  failures (test_worker SIGUSR1 on Windows, test_other_family GameDoneIn); website 1558 of 1558, typecheck clean
- `/parent` with one child: 5 requests before content (21 before), 10 in all

## Now
- STOP 0: Bekzod/Azim run `deploy/deploy.sh` and check one sign-up + questionnaire on a phone
- fk-designer: D1 item 1, docs/redesign/D1-directions.md (started before STOP 0 at Bekzod's word, 15 Dec)

## Next
- After STOP 0: branch `redesign` from `main`, baseline (Part 0 Step 0 item 7), then D1 item 2 (`/dev/directions`)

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
