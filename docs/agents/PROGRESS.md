# Progress — updated 16 Dec 2026
Lead model: Opus 5.5      Branch: redesign (from main f3959ea)      Last code commit: 3981474
Phase: B173  Step: D1 done, at STOP 1      STOP 0 (B169 deploy + phone check) is still open too

## Done
- Step 0 items 1–6: task file, agent files, TASKS.md entries, this file, branch `redesign`
- B169: server 9bab635, website a1db459, reviewed and pushed to main. CI after it: no new failures (ci-web 3 and ci-api 1
  failed before too; e2e-live the same 15 as before, see B178)
- B177: the other-family test runs again and passes (f3959ea, main)
- D1: docs/redesign/D1-directions.md, page `/dev/directions`, 24 pictures in docs/redesign/d1/

## Now
- STOP 1 answered (22 Dec): Bekzod chose F, Buddy. Next: bring `main` into `redesign`, the baseline, then D2 for F, with its
  dark mode and style tile. Still open from STOP 1: points 2 to 4 below
- STOP 1, second round (16 Dec): the team did not like A to D and sent four reference pictures (not in the repository). Options
  E Fresh, F Buddy, G Dream, H Blossom follow them (c5332a0 to a0f7686, D1-directions.md part 4b). The team now picks E, F, G
  or H (or a mix); the lead recommends F, then G. E to H have no dark mode and no style tile yet: make them for the chosen one
- First round: Bekzod and the team pick A, B, C or D (or a mix) on http://localhost:3000/dev/directions. D "Today, tidied" was
  added at Bekzod's request (6a192b7), rejected, and redone with Cloudy on top in front of a sun (bccd5d7). The team also has a private claude.ai page with the same pictures
- Found while making D, both on the real site, no task yet: Nunito draws ʻ too wide ("oʻ yin"), and Russian titles show in
  Arial because "Fredoka Fallback" comes before Nunito. Both fixes exist in D only

## Next
- Baseline (Part 0 Step 0 item 7), NOT done yet: "before" screenshots, B170 Step 0 measurements, test counts. Do it on
  `redesign` before D3 changes any page
- D2 (fk-designer): design system from the chosen direction, then page specs batch by batch
- B178 (e2e-live helper) before D6

## Waiting for Bekzod
- STOP 0: run `deploy/deploy.sh`, one sign-up + questionnaire on a phone, and `grep AI_PLAN deploy/.env.prod`
- STOP 1: 1) direction E, F, G, H or a mix (lead recommends F); 2) Q23 Telegram button `#0088CC` (recommended);
  3) check the new Uzbek texts L5, L8, P4, P6 in D1-directions.md 1.5; 4) may the new look replace the 8 colour schemes
  (dark mode and calm screen stay, "My colours" becomes the six skill colours)

## Notes for the next session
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
