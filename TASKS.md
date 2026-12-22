# FlexiKeys — Tasks

This is the **only plan file** of the project. Everything left to build is here, as small tasks, each with the
name of the developer who does it.

> **Solo phase (since 2026-10-15):** Azim builds alone — the base and the hardest parts — and then hands the
> project to Bekzod (see "Handover" in section 4). Every open task is Azim's until then. No reviews.

- **What we are building** is described in the founders' spec: `docs/product-spec-2026-10-06.pdf`. Where this file
  and the spec disagree, the spec wins — except for the three points listed in section 3.
- `PRD.md` is the older product document. The spec replaced the parts where they disagree.
- **Last updated:** 2026-11-09.

**Contents:** 1. How we work · 2. Rules of the product · 3. Decisions already made · 4. Who does what ·
5. Tasks (M0–M7) · 6. Ask and collect · 7. Accounts

---

## 1. How we work

### Doing a task

1. **Pick your next task.** In section 5, take the first unticked task under your name in the earliest milestone.
   Check that everything on its **Needs** line is ticked.
2. **Work on `main`.** Pull first.
3. **Do only that task.** If you find other work, write it down as a new task in this file instead of doing it.
4. **Tick the box** of your task in this file (`- [ ]` becomes `- [x]`) in the same commit.
5. **Check the Done when line**, and run the tests. Fix anything red before pushing.
6. **Commit and push to `main`.** The commit message starts with the task number, for example
   `feat: A0.1 project skeleton`.
7. **Stuck?** Add a line `  - BLOCKED: <why>` under the task and push it.

### Rules

1. **One person changes the database at a time** (now Azim). This keeps the database history in one line.
2. **Never edit a database change that is already pushed.** Add a new one.
3. **Write the shape of each new server address** (what goes in, what comes out) in its commit message.
4. **Keys and passwords never go into git or chat.** This repository is public. Each account has one owner (section 7).
5. **New task?** Add it to this file with the next free number, an owner, a "Done when" line and a "Needs" line.
6. **Commit messages** start with `feat:`, `fix:`, `docs:`, `chore:` or `test:`, like the existing history.
7. **Every week Azim tests the website on a real tablet and a real phone** and writes any problem as a new task.

### How to read a task

```
- [ ] **Name** — `Number` What to do
  - Done when: how we know it is finished
  - Needs: tasks that must be ticked first ("—" means nothing)
```

Task numbers: **T** team setup · **A** server · **B** website · **C** videos · **V** voice and audio ·
**E** AI model · **F** launch · **Q** questions to ask · **G** things to collect.

### Keeping Claude sessions small

Claude works through this file in a `/loop`: one task at a time, a plain-language report after each, compacting the
conversation when it gets long. It skips tasks that wait for Azim (keys, people, content, decisions) and stops when
only those are left. Point Claude at this file instead of explaining the project again.

---

## 2. Rules of the product

Every task must keep these. They come from the spec.

1. **No diagnosis. Parents and therapists see a skill level from 1 to 100 for each area; never a percentage, never a
   comparison with other children or an age group. The child never sees a number.**
2. **Safety beats convenience.** Anything a doctor or therapist forbids never appears in a plan, a daily task or
   an assistant answer.
3. **A physiotherapist approves every video** before any family sees it.
4. **A therapist's answer wins** over a parent's answer.
5. **A missed tap is not a wrong answer.** It is saved as an "access event" and left out of the skill level.
6. **One family can never see another family's child.**
7. **The child's screens never show failure:** no timer, no red, no X, no failure sound.

---

## 3. Decisions already made

| Topic | Decision |
|---|---|
| Server | Python 3.12 + FastAPI, in the folder `apps/api/` |
| Database | PostgreSQL, with SQLAlchemy 2 and Alembic for database changes |
| Other server parts | Redis (limits, sign-in codes, background jobs), S3-style file storage (MinIO on our computers) |
| Running it | Docker Compose: one command starts the server, the database, Redis and file storage |
| Website | Next.js 16 + React 19 + TypeScript, in `apps/web/` (already built) |
| Mobile app | Starts after launch (Q9). React Native + Expo, not Flutter. The server is built ready for it |
| Old data | Not moved. The new database starts empty |
| Sign-in | Phone number + SMS code for every role. Only parents sign themselves up. The SMS is simulated until launch (Q6) |
| Payments | Simulated until after the pilot (Q8). Telegram, Payme and Click later |
| Exercise videos | Made with Higgsfield from one prompt per exercise, all in one fixed style. No child's name in a video. One video per exercise per language |
| AI model for the assistant | Chosen by our own blind test of several providers. No provider is fixed in advance |
| Uzbek voice | An AI voice, chosen by a listening test |
| Parent questions | The CEO's "FlexiKeys Parent Intake Questionnaire" (16 Oct 2026, therapist-reviewed; kept outside the repo in `~/code/flexikeys-docs/`) replaces P1–P41 (Azim, 2026-10-22). The 9 open points in the CTO package review stay open until the CEO answers; the build keeps them easy to change |
| Founders' answers (22 Oct 2026) | Charos's "Answers to the CTO package review" (file kept outside the repo): speech delay joins the diagnosis list; ~~ages 3–12~~ (replaced 30 Oct 2026: ages 2–18, and age never limits the plan, see below); no Uzbek Cyrillic (Uzbek Latin, Russian, English); 12-week plan in 3 steps with a short re-check and video every month; therapist approval is Pro only, Free gets a limited safe-only plan (but also "the therapist approves every plan before the parent sees it": Q14); one soft-3D video per exercise with an ordinary-looking AI-made child; home massage later, not in the first release; Home Kit optional, exercises use household things; AI chooses the plan inside the rules' safe list. Confirmed: the new questionnaire replaces P1–P41; CP and DCD full plan, delay or not sure limited plan, autism games and My Voice, Down syndrome through the therapist. Work: M9 |
| Records of each try in a game | Sent to the server and deleted after 90 days |
| Old features (teachers, classes, email sign-in) | Deleted (Q7, task B45). Not part of the new server |
| Hosting | Contabo (Q4). A lawyer must still confirm before the pilot that children's health data may be stored in Germany (G7) |
| Reminders | None on the website (Q5). They come with the mobile app, after launch |
| Child games and My Voice | Saved on the server too (Q2), so progress is the same on every device |
| AI | Through OpenRouter: one key (`OPENROUTER_API_KEY`), models compared by the blind test E2. **AI builds every child's plan** (Azim, 2026-10-25): it decides only from Azim's research papers and data set (A9.8), and only inside the rules' safe list (A4.6). The fixed rules still remove everything forbidden first, and the rules plan is used only when the AI fails. AI also explains, summarises and answers, and drafts text a person checks |
| Therapists approve videos only (Azim, 2026-10-25) | A physiotherapist approves each exercise video, and an approved video goes out on the website. That is the therapists' only approval job for now. **No therapist approves a plan**, and no parent waits for one. A family may still link a therapist (Pro): that therapist's answers and restrictions win over the parent's (rule 4) and rebuild the plan. This replaces "the therapist approves every plan before the parent sees it" in the founders' answers of 22 Oct (FA5, Q14 point 1) |
| No "Not sure" on family facts (Bekzod, 30 Oct 2026) | "Not sure" is removed from A3, A4, A4_kg, A5, A7, A9, B1 and the body-parts question B3_parts. It stays on skill questions a parent may not have seen (head control, crawling, picking up...). This replaces the spec §5 rule ("every required question except name, birthday, district and language has 'Not sure'") for these questions only |
| Ages 2 to 18 (founders to Bekzod, 30 Oct 2026) | FlexiKeys is for children aged 2 to 18. Replaces "ages 3–12" in the founders' answers of 22 Oct |
| Age never limits the plan (founders, 30 Oct 2026) | Every child aged 2–18 gets a plan made for them from the parent's answers and the child's results in the games. No "limited plan because of age" and no "flag for the therapist because of age". Age may still choose age-fitting content (game levels, exercises for small or big children); it never cuts the plan down. Other reasons for the limited plan (Free, "delay or not sure" in FA6) are not part of this decision |
| Videos and voice | Higgsfield (videos) and ElevenLabs (voice), bought after Azim tests them; ElevenLabs' Uzbek is checked by native speakers first (V1, V2). Until then every video and audio spot holds a placeholder (C7) |
| Research library | Open research about cerebral palsy, free to use. The assistant answers from it and names the source (A9.8) |
| Health consent is required (Bekzod, founders' feedback, 1 Nov 2026) | The "Not now" button on the health consent screen is removed: a parent must agree to continue past step A. This replaces the 5 Oct brief's "health data is optional". The lawyer's check before the pilot (G7) now includes whether a required health consent is allowed |
| Step-by-step skill questions: tick everything (Bekzod, founders' feedback, 1 Nov 2026) | The step-by-step skill questions (C2, C3, C4, C5, C6, C14, C17, C19) are answered by ticking everything the child can do; the app keeps the hardest one ticked as the answer. This replaces "choose the hardest one" from B62 |
| Questionnaire in 10 minutes (Bekzod, 5 Nov 2026) | The questionnaire must take a parent 10 minutes or less when the child has only mild problems. This replaces the open-ended length of the current questionnaire. It follows the 5 Oct founders' brief ("a question that changes nothing is not asked") |
| Quick check (Bekzod, 5 Nov 2026) | A "Quick check" step decides which sections a parent sees. An area marked "No difficulty" is skipped, and its questions are filled with typical answers worked out on read; the parent's saved answers are never overwritten |
| Baby-level questions (Bekzod, 5 Nov 2026) | Baby-level skill questions are hidden by ability, not by age. A child who stands or walks by themselves is not asked about lying, rolling, crawling, kneeling or head control. The "how many months old when your child first…" questions are asked only for children under 6 years |
| Height and weight units (Bekzod, 5 Nov 2026) | Height and weight accept metric and US units; the server always stores cm and kg |
| Optional questions folded (Bekzod, 6 Nov 2026) | Quick check controls only sections C to H, so A, B, I and J alone would keep persona M above the review's limit of 40 questions. In A, B, I and J the optional questions sit behind one "Add more details (optional)" link per section; nothing is deleted and B7 stays open because it feeds safety rules. Persona M's limit is the real number with these folded, not 40 |
| Levels for parents (founders agreed; Bekzod, 8 Nov 2026) | Parents and therapists see a level 1–100 per skill area. This replaces "no scores shown to parents" in the 5 Oct brief and the spec. Comparing children stays forbidden |
| Seven skill areas (Bekzod, 8 Nov 2026) | Attention, Memory, Flexibility, Reasoning (new), Language, Math, Speed (new). The stored area names `literacy` and `numeracy` do not change; only the names people see do. Access stays an area in the skill model but is a setting, never shown as a skill |
| Speed only for children with typical hand use (Bekzod, 8 Nov 2026) | Speed games are the only games where response time counts (games spec 8 Nov, section 7), and they still show no timer, no red, no X and no failure sound (rule 7) |
| Four tiers per area (Bekzod, 8 Nov 2026) | Seed, Sprout, Tree, Summit, each with 3 steps. Summit is hard for adults too. A tier opens by success in that area, never by age |
| Animation package (Bekzod, 8 Nov 2026) | `motion` (the current name of framer-motion) may be added to `apps/web`. The only new package of the 8 Nov games spec |
| Free and Pro for skill games (Bekzod's default, 8 Nov 2026; founders may change it) | The Seed tier of every area is free; Sprout, Tree and Summit are Pro. The 16 theme worlds keep their `FREE_LEVELS` rule |
| Vision (Bekzod, 15 Nov 2026) | The site is minimal and built around five things: a short start questionnaire, the plan, games, exercise videos, and Cloudy. Everything else is secondary and sits behind one "More" entry |
| Design: Warm Hills (Bekzod, 15 Nov 2026) | "Warm Hills" is the default look. Three other colour schemes (Sky, Mint, Lilac) stay as a setting. The approved demo is in `docs/demo-2026-11-15/`, the spec in `docs/warm-hills-cloudy-spec-2026-11-15.md` |
| Quick start (Bekzod, 15 Nov 2026) | A new parent gets a first plan after **at most 22 questions**. The full questionnaire stays, as an optional "Make the plan more exact" step. This goes further than the 5 Nov "10 minutes" decision; it does not replace the Quick check |
| Cloudy (Bekzod, 15 Nov 2026) | Cloudy moves around the parent pages, changes into animals, and gives a 4-step tour. A switch "Cloudy moves" turns the movement off. Cloudy never moves around during a child's game |
| Two Cloudy games (Bekzod, 15 Nov 2026) | Find Cloudy and Grow Cloudy are the featured games |
| Exercise videos in slots (Bekzod, 15 Nov 2026) | Exercise videos ship as a section with empty slots. A video is shown only after the physio approves that exercise |
| No dragon for now (Bekzod, 15 Nov 2026) | Bekzod skipped the dragon form. Grow Cloudy ends with the tiger. No dragon is drawn or added; see `Q16` |
| Two styles (Bekzod, 19 Nov 2026) | **Soft** (new default): no dark outlines, rounder corners, soft shadows, calmer colours, a little blur in the background. **Sharp**: the 15 Nov Warm Hills shapes (thin dark outlines, key-style buttons with a lower edge, no blur). Both work with every colour scheme. Replaces the 15 Nov shapes as the only look. The demo is in `docs/demo-2026-11-19/`, the spec in `docs/update3-look-colours-spec-2026-11-19.md` |
| Six colour schemes (Bekzod, 19 Nov 2026) | Warm Hills (default), Sky, Mint, Lilac, Peach, Night. Each of the first five has its own light and dark version; Night is dark only. Replaces the 15 Nov "three other colour schemes (Sky, Mint, Lilac)" |
| Every colour follows the scheme (Bekzod, 19 Nov 2026) | Page, cards, buttons, scenery (sky, sun or moon, hills, trees, clouds), Cloudy, game backgrounds and progress bars. No component keeps a fixed colour that does not belong to the scheme. The only fixed colours are pictures of real things and colours that are part of a task (`content/taskColors.ts`) |
| Parent and child choose separately (Bekzod, 19 Nov 2026) | Parents choose colour, light/dark and style in **Account → Appearance**. The child chooses colour and style for the play screens with a **My colours** button on the play home. A new child starts with the parent's colour scheme and Soft |
| No look controls on the landing page (Bekzod, 19 Nov 2026) | No colour, style or light/dark control appears on the landing page, the first screen for a new parent, the questionnaire, sign-in or payment screens, or inside a game round |
| Launch first (Bekzod, 22 Nov 2026) | Deployment, trust, tracking and the offer (Update 4 tasks 1–5, B111–B115) come before the look and the libraries. The spec is `docs/update4-launch-ui-libraries-spec-2026-11-22.md` |
| Production server in Tashkent (Bekzod, 22 Nov 2026) | One Linux server in Tashkent with Docker Compose and Caddy for HTTPS (`deploy/compose.prod.yml`); real children's data stays in Uzbekistan. Replaces "Contabo" in the Hosting row above for production. The Vercel demo stays in mock mode at `demo.flexikeys.org` |
| White-warm is the new Warm Hills light (Bekzod, 22 Nov 2026) | The page is white with a slight warm orange/yellow tone. It replaces the 19 Nov Warm Hills light values everywhere (landing page and every page that uses Warm Hills light). Warm Hills dark and the other five schemes do not change |
| The landing page is always Warm Hills light, Soft (Bekzod, 22 Nov 2026) | It ignores device dark mode and saved appearance choices |
| New UI libraries (Bekzod, 22 Nov 2026) | Allowed, but only these five: Sonner (toasts), Vaul (drawers / bottom sheets), NumberFlow (animated numbers), Base UI (accessible primitives) and **one** Magic UI effect (copied source, on the landing page only). This replaces the "No new packages" rule of the 19 Nov file for these five only. Any other package still needs Bekzod's yes. `motion` stays |
| No child picture on the landing page yet (Bekzod, 22 Nov 2026) | The team is still choosing its design. No child is added or drawn in Update 4 |
| Two soft schemes (Bekzod, 29 Nov 2026) | **Clear sky — soft** (`sky_soft`) and **Green valley — soft** (`valley_soft`), approved by Bekzod and the founders after rating the old look 3–4/10. The spec is `FlexiKeys_Update5_Sky_and_Valley_Look_for_Claude_Code.md` (Update 5) |
| Clear sky — soft is the default (Bekzod, 29 Nov 2026) | For the landing page, sign-up and every new account; accounts still on the old default move to it. Replaces the 22 Nov "The landing page is always Warm Hills light, Soft" |
| White Cloudy (Bekzod, 29 Nov 2026) | Cloudy's cloud form is a white, softly shaded cloud with no outline, in every scheme. Replaces the 15 Nov outlined cloud. His animal forms do not change |
| Soft and playful look (Bekzod, 29 Nov 2026) | Frosted glass, soft shadows, round corners, a calm sky scene behind the parent pages and small playful touches (floating Cloudy, sparkles, colourful game tiles) |
| New look: option F, "Buddy" (Bekzod, 22 Dec 2026) | The direction for B173: deep violet-blue melting into peach, white cards, an orange round arrow, Cloudy sitting on the card of today. Described in `docs/redesign/D1-directions.md` part 4b on branch `redesign`. It goes live only after Bekzod's yes on localhost |

**Families**

- A child belongs to a **family**. The person who signs up is the family's **owner**.
- One second adult can join as a **helper**. A helper is for daily use only: answer the questions, mark tasks
  done, play with the child, use the assistant.
- **Only the owner** can give or take back consents, share with a therapist, delete a child, add or remove the
  helper, and pay.
- Limits: 3 children and 1 helper per family. Both numbers are settings.
- Free and Pro belong to the family.

**Where we differ from the spec** (agreed by the founders, Q1)

| The spec says | We do | Why |
|---|---|---|
| The video voice says the child's name | No name in videos | One video per exercise can be reviewed once; a personal video for each child cannot |
| Records of each try stay on the phone only | Also on the server, for 90 days | A browser can wipe its storage at any time |
| One parent account | A family with an owner and a helper | Both adults see the same child |
| The plan comes from fixed rules, not from an AI guessing (§13) | AI builds the plan from the research data set, inside the rules' safe list (Azim, 2026-10-25) | A plan that follows the research and the child, while the rules still keep every forbidden item out |

**Already prepared** in `apps/web/src/content/backend/`, kept up to date by the test `backend-content.test.ts`:

- `intake.json` — every parent question with its allowed answers.
- `exercises.json` — the exercise list with its safety tags. The 33 exercises are placeholders until task C1.
- `roadmap_cases.json` — 284 sample children with the exact plan the website builds for each.

---

## 4. Who does what

**Now (solo phase): Azim does every task** — the website, the server, the database, the videos, and the
questions to the founders. Inside a milestone, do the server list first, then the website list.

**Handover.** When the base and the hardest parts are done, Azim hands the project to Bekzod. At that point:
write down here which tasks are Bekzod's, bring back pull requests with one review, and turn the review rule
back on for `main` on GitHub.

**Handover started 2026-10-25.** Bekzod does the rest of the code. Azim keeps the tasks that need a key, a
purchase, a person or a founders' answer. Bekzod starts with `A4.7` and `A4.8` (the AI plan for every family,
and plans that never wait for a therapist).

---

## 5. Tasks

Milestones are done in order. Inside a milestone, each developer works down their own list from the top.

### M0 — Setup

*After this: the tools and the rules are ready.*

**Bekzod**

- [x] **Bekzod** — `T1` Install Docker and start it
  - Done when: `docker compose version` prints a version and `docker run hello-world` works
  - Needs: —
- [x] **Bekzod** — `T2` Remove `docs/backend-plan.md` from the `bekzod-dev` branch; this file replaces it
  - Done when: `TASKS.md` is the only plan file on every branch
  - Needs: T4

**Azim**

- [x] **Azim** — `T3` Finish the first screen of Docker Desktop (accept the terms, enter the Mac password)
  - Done when: `docker compose version` prints a version and `docker run hello-world` works
  - Needs: —
- [x] **Azim** — `T4` Put this file on `main` and send it to Bekzod
  - Done when: Bekzod has read it and agreed to the split, or the split is changed here
  - Needs: —
- [x] **Azim** — `T5` Protect `main` on GitHub: changes only by pull request, with one approval and green checks
  - Done when: a direct push to `main` is refused
  - Needs: T4
  - Changed 2026-10-15 for the solo phase: no review needed now; force push and deleting `main` stay blocked
- [x] **Azim** — `T6` Write one `CLAUDE.md` at the top of the repository: the rules of section 2, the working rules of section 1, and where things live
  - Done when: a new Claude session follows the rules without being told
  - Needs: T4
- [x] **Azim** — `T7` Fill in the accounts table (section 7)
  - Done when: every account has one owner
  - Needs: —

### M1 — Real plan

*After this: a parent signs in, answers the questions and gets a real 4-week plan from the server.*

**Server — in this order**

- [x] **Azim** — `A0.1` Create the server project in `apps/api/`: FastAPI app, one folder per module, settings for ruff, mypy and pytest
  - Done when: the server starts; one test passes; ruff and mypy pass
  - Needs: T1
- [x] **Azim** — `A0.2` Docker Compose file with PostgreSQL 17, Redis and MinIO, on ports that do not clash with programs already running (for example 5433 and 6380); settings read from `.env`; a `.env.example`
  - Done when: `docker compose up` starts everything and the server reads its settings
  - Needs: A0.1
- [x] **Azim** — `A0.3` Database layer: async SQLAlchemy, shared id and time columns, Alembic, the first database change, a test database for the tests
  - Done when: `alembic upgrade head` works; the tests build a fresh test database
  - Needs: A0.2
- [x] **Azim** — `A0.4` Errors in the shape the website expects (problem+json with a code in `title`); a request number in every log line; `/healthz` and `/readyz`
  - Done when: both health addresses answer; a failing request returns the agreed shape
  - Needs: A0.1
- [x] **Azim** — `A1.1` Tables `users`, `families`, `family_members`. A user has a phone (unique), a role (`parent`, `therapist`, `physio`, `clinic`, `admin`), a status, a language, a region and a district
  - Done when: the database change applies and rolls back
  - Needs: A0.3
- [x] **Azim** — `A1.2` SMS sender with a simulated version that returns the code; `POST /auth/phone/start`
  - Done when: tests prove the 60-second resend limit, the 5-tries limit and a limit per phone and per IP address
  - Needs: A1.1
- [x] **Azim** — `A1.3` `POST /auth/phone/verify`: sign in; on first use create a parent and their family, with the parent as owner; give a short sign-in token and a long one that changes on every use
  - Done when: a test proves that using an old long token again signs the user out everywhere
  - Needs: A1.2
- [x] **Azim** — `A1.4` Sign-in by cookie for the website and by header token for the future app; protection against forged requests on cookie writes; refresh, sign out, sign out everywhere
  - Done when: both kinds of request work; a website write without the protection token is refused
  - Needs: A1.3
- [x] **Azim** — `A1.5` The server refuses to start in production while SMS is simulated
  - Done when: a test proves it
  - Needs: A1.2
- [x] **Azim** — `A1.6` `GET` and `PATCH /me`; the sign-up step (basic consent, region, district); consent texts in 4 languages
  - Done when: a new user can call nothing else before giving basic consent
  - Needs: A1.4
- [x] **Azim** — `A1.7` Roles, and one shared check "may this person see this child?": family members see their family's children, a therapist sees shared children only, everyone else gets "not found". An admin creates physiotherapist, clinic and admin accounts by phone
  - Done when: tests cover every role and family-membership combination; a non-parent with an unknown phone does not get a parent account by accident
  - Needs: A1.4
- [x] **Azim** — `A1.8` An admin can change a user's role and disable an account
  - Done when: each change is in the audit log; a disabled account is signed out at once
  - Needs: A1.7
- [x] **Azim** — `A2.1` Table `children`, linked to a family; add, list, edit, delete; at most 3 children per family
  - Done when: only members of that family see the child; only the owner can delete
  - Needs: A1.7
- [x] **Azim** — `A2.2` Child consents `health`, `movement_videos`, `therapist_share`: given and taken back by the owner only
  - Done when: taking a consent back stops the related use; a helper's attempt is refused
  - Needs: A2.1
- [x] **Azim** — `A2.3` Load the question rules from `apps/web/src/content/backend/intake.json` and check answers against them
  - Done when: an answer outside a question's allowed values is refused
  - Needs: A2.1
- [x] **Azim** — `A2.4` Tables for question rounds and answers; `PUT /children/{id}/intake/{round}` saves some answers at a time
  - Done when: "Not sure" is saved as empty; a parent can stop and continue later; health answers are not saved without the health consent
  - Needs: A2.2, A2.3
- [x] **Azim** — `A2.5` Health answers are stored encrypted
  - Done when: they are unreadable in a raw copy of the database
  - Needs: A2.4
- [ ] **Azim** — `A2.6` Write down where the encryption key lives and how it is backed up
  - Done when: a restore test on another computer reads old health answers
  - Needs: A2.5
  - BLOCKED: docs/health-key.md and `app.cli check-health-key` are ready and rehearsed on one Mac. Waiting for: the
    production host (Q4), the second key keeper and password manager, and a second computer for the real restore test
- [x] **Azim** — `A2.7` Finish a round; start the 3-month repeat with last time's answers filled in
  - Done when: a new round starts with the last answers; every old round is kept
  - Needs: A2.4
- [x] **Azim** — `A3.1` Tables for exercises, videos (one per exercise per language, with review status, who approved and when) and review notes
  - Done when: the database change applies and rolls back
  - Needs: A0.3
- [x] **Azim** — `A3.2` File storage with short-lived upload and download links
  - Done when: an upload and a download work against MinIO
  - Needs: A0.2
- [x] **Azim** — `A4.1` Tables for plans, plan items and reasons; a plan stores its engine version
  - Done when: the database change applies and rolls back
  - Needs: A2.1

**Website and content — in this order**

- [x] **Azim** — `B1` When "Next" is grey in the parent questions, show which question is still open
  - Done when: the open question is marked and scrolled into view
  - Needs: —
- [x] **Azim** — `B46` Make the browser tests that fail now and then pass every time: `parent-gate`, `seo` (hreflang), `escape`, `gates`, `drawing` (they also fail without recent changes); on GitHub also `dashboards` (screenshot differences)
  - Done when: `npx playwright test` passes 3 runs in a row, and the `ci-web` check on GitHub is green
  - Needs: —
- [x] **Azim** — `B2` In the website's demo data and screens, make a child belong to a family instead of one parent; at most 3 children
  - Done when: demo mode uses the same shape the server will use; all tests pass
  - Needs: —
- [ ] **Azim** — `C1` Connect Higgsfield and test it on 3 exercises
  - Done when: we know the longest clip, the price per clip, and whether the same person stays the same across clips
  - Needs: T7
  - BLOCKED: waits for Azim to test Higgsfield and buy it (HIGGSFIELD_API_KEY in apps/api/.env)
- [x] **Azim** — `A0.5` GitHub Actions for the server: ruff, mypy, and tests with a PostgreSQL service
  - Done when: the checks run and are green on a pull request
  - Needs: A0.3
- [x] **Azim** — `A4.2` Plan engine, part 1 — the safety filter, moved from `apps/web/src/lib/roadmap.ts` to Python as pure calculation with no database
  - Done when: tests cover every restriction, seizure, surgery and movement-level combination
  - Needs: A0.1
- [x] **Azim** — `A4.3` Plan engine, part 2 — choosing exercises and games for 28 days
  - Done when: the server gives exactly the stored plan for all 284 cases in `roadmap_cases.json`
  - Needs: A4.2
- [x] **Azim** — `A0.6` Publish the server's address description (OpenAPI) and generate the website's types from it
  - Done when: a changed address breaks the website's type check
  - Needs: A0.4
- [ ] **Azim** — `A0.7` A test server on the internet with made-up data only, updated automatically from `main`
  - Done when: the server answers at a test address after a merge
  - Needs: A0.2, T7
  - BLOCKED: needs a Contabo server bought by Azim (Q4), and its login kept outside git
- [x] **Azim** — `B3` Connect the website's sign-in and sign-up to the server
  - Done when: sign-up works in the browser against the real server, covered by a browser test
  - Needs: A1.6
- [x] **Azim** — `A0.8` Run the live browser tests (`apps/web/e2e-live/`) against the new server on GitHub: start the server, PostgreSQL, Redis and MinIO from `apps/api/compose.yaml`; remove `journey.e2e.ts` and the old backend image, which test the old backend
  - Done when: `e2e-live` is green on GitHub with `signup.e2e.ts`
  - Needs: B3
- [x] **Azim** — `A2.8` Write the test "someone from family B tries to read family A's child" for every child address
  - Done when: family B always gets "not found"
  - Needs: A2.7
- [x] **Azim** — `B4` Connect the children list and the parent questions to the server
  - Done when: a parent answers all questions in the browser against the real server, stops halfway and continues later
  - Needs: A2.7, B2
- [x] **Azim** — `A2.9` Keep the parent's own-words answer extras on the server: the P39 voice note (a file in storage) and the hints they kept
  - Done when: a voice note recorded in the browser plays again after signing in on another device
  - Needs: A3.2, B4
- [x] **Azim** — `A3.3` Load the exercise list from `exercises.json`; an admin registers a finished video file
  - Done when: a new video starts as "waiting for review"
  - Needs: A3.1, A3.2
- [x] **Azim** — `A3.4` Review queue for the physiotherapist: list waiting videos; approve, reject, or ask for changes with a note
  - Done when: each decision stores who and when, and is in the audit log
  - Needs: A3.3, A1.7
- [x] **Azim** — `A3.5` Serve videos to families
  - Done when: a test proves a parent can never fetch a video that is not approved
  - Needs: A3.4
- [x] **Azim** — `B5` Connect the physiotherapist review page to the server, with a player for real video files
  - Done when: a physiotherapist approves a real video in the browser
  - Needs: A3.5
- [x] **Azim** — `A4.4` Build a plan when a question round is finished; store its reasons
  - Done when: finishing a round creates a plan; the same answers always give the same plan
  - Needs: A4.3, A4.1, A2.7, A3.4
- [x] **Azim** — `A4.5` Server address for the current plan and for today's task
  - Done when: the plan can be read by any member of the family and by nobody else
  - Needs: A4.4
- [x] **Azim** — `B48` Admin screen to upload a finished video file for an exercise and language (live mode: upload link, file straight to storage, register)
  - Done when: an admin uploads a file in the browser and it appears in the physiotherapist's queue
  - Needs: B5
- [x] **Azim** — `A1.9` Staff (physiotherapist, clinic, admin) sign in without the parent's basic consent and district step
  - Done when: a new physiotherapist goes straight to the review queue after the SMS code
  - Needs: B5
- [x] **Azim** — `B6` Connect the plan screen to the server
  - Done when: a parent sees their real 4-week plan in the browser
  - Needs: A4.5

### M2 — Daily use

*After this: a parent opens today's task, watches the video and marks it done.*

**Server — in this order**

- [x] **Azim** — `A5.1` Tables for finished tasks, paused days, daily questions and their answers
  - Done when: the database change applies and rolls back
  - Needs: A4.1
- [x] **Azim** — `A5.2` Background worker process (ARQ) in Docker Compose
  - Done when: a test job runs on schedule
  - Needs: A0.2
- [ ] **Azim** — `V1` Listening test: the same 20 Uzbek sentences from ElevenLabs (main candidate) and 1–2 others (Azure Speech, Muxlisa AI or Aisha)
  - Done when: native speakers chose one without knowing which was which; the price is written here
  - Needs: —
- [ ] **Azim** — `V2` Check the letter sounds that matter for children: oʻ, gʻ, q, x, h
  - Done when: a native speaker confirms the chosen voice says each one clearly
  - Needs: V1
- [ ] **Azim** — `V3` Make the voice-over for each exercise video in Uzbek, Russian and English
  - Done when: every video of task C4 has its three voice tracks
  - Needs: V2, C2

**Website and content — in this order**

- [ ] **Azim** — `C2` Write the fixed style prompt and one prompt per exercise
  - Done when: a prompt sheet exists for every exercise in the approved list
  - Needs: G1
- [ ] **Azim** — `C3` Decide the video format: how long, one clip or several joined, how the three language versions are made
  - Done when: the decision is written in section 3 of this file
  - Needs: C1
- [x] **Azim** — `B7` Today screen on demo data: today's exercises (with video and tool) and today's games
  - Done when: it is the first screen after sign-in
  - Needs: —
- [x] **Azim** — `B8` One-tap Done, then optional easy / OK / hard
  - Done when: two "hard" in a row lower that exercise's level, two "easy" raise it
  - Needs: B7
- [x] **Azim** — `B9` Pause today; week view with done, today and coming days
  - Done when: a paused day is not shown as missed and the plan moves forward one day
  - Needs: B7
- [x] **Azim** — `B10` Daily question
  - Done when: one question a day is asked and the answer is saved
  - Needs: B7
- [x] **Azim** — `A5.3` Server: Done with easy / OK / hard
  - Done when: two "hard" lower the level and two "easy" raise it, unless a therapist fixed the level
  - Needs: A5.1, A4.5
- [x] **Azim** — `A5.4` Server: pause today; week view
  - Done when: a paused day shifts the plan and is not counted as missed
  - Needs: A5.3
- [x] **Azim** — `A5.5` Server: daily question
  - Done when: one question a day; the answer updates the child's profile
  - Needs: A5.1
- [ ] **Azim** — `A5.6` Server: reminder at the parent's preferred time of day
  - Done when: a reminder job runs at the right time in tests
  - Needs: A5.2, the mobile app (Q5: no reminders on the website)
- [x] **Azim** — `A5.7` Video links that the website and the future app can keep for 7 days offline
  - Done when: a saved video still plays offline after a week
  - Needs: A3.5
- [x] **Azim** — `B11` Connect the Today screen to the server
  - Done when: Done, pause and the daily question work in the browser against the real server
  - Needs: A5.4, A5.5, B8, B9, B10
- [ ] **Azim** — `C4` Make the first batch of videos: the exercises that first plans use most
  - Done when: the videos are uploaded and waiting for review
  - Needs: C2, C3, A3.3
- [ ] **Azim** — `C5` The physiotherapist reviews the first batch
  - Done when: approved videos appear in real plans
  - Needs: C4, V3, A3.4, Q3
- [x] **Azim** — `C7` Placeholder video for every exercise: a short silent clip with the exercise name and steps, in uz, ru and en; on test servers only, never in production
  - Done when: every exercise in a demo plan plays its placeholder; production refuses placeholder files
  - Needs: A3.5
- [ ] **Azim** — `B12` Video player on the Today screen; keep the next 7 days of videos for offline use on Wi-Fi
  - Done when: today's videos play with the internet off
  - Needs: C5, A5.7
- [x] **Azim** — `B49` Demo dates in Tashkent time: the demo plan's start date (lib/api/intake.ts) and the plan view's "today" (PlanTab) use the UTC date, so from midnight to 5 am they are one day behind the Today screen
  - Done when: a demo plan made at 1 am Tashkent time starts that day, and the plan view marks the same day as Today
  - Needs: —
- [x] **Azim** — `B50` The 4-week plan view moves its dates with paused days, like the Today screen does (`sel.planDayOn`)
  - Done when: after a pause, the plan view and the Today screen show the same plan day for each date
  - Needs: B9

### M3 — Child play

*After this: the child does the play check and gets the right games.*

**Server — in this order**

- [x] **Azim** — `A6.1` Tables for access settings, play check runs, skill levels, game sessions, and try records split by month
  - Done when: the database change applies; one month of tries can be dropped in a single step
  - Needs: A2.1
- [x] **Azim** — `A6.2` Nightly job that deletes try records older than 90 days
  - Done when: old months are gone after the job runs
  - Needs: A6.1, A5.2
- [x] **Azim** — `A6.3` Table for the parent's own My Voice cards
  - Done when: the database change applies and rolls back
  - Needs: A2.1, Q2
- [ ] **Azim** — `V4` Make all fixed audio in Uzbek, Russian and English: letters, words, game instructions
  - Done when: a list maps every item to its file; a test fails if one is missing
  - Needs: V2

**Website and content — in this order**

- [x] **Azim** — `B13` Input layer: every game receives "select, move, hold" and never a raw tap
  - Done when: hold-to-choose and switch scanning work in every game
  - Needs: —
- [x] **Azim** — `B14` Save every try with its access events; keep tries when the internet drops and send them later in batches
  - Done when: a missed tap, a double tap or an early release is saved as an access event, never as a wrong answer
  - Needs: B13
- [x] **Azim** — `B15` Play check, stage 1 — hands and touch: find the input mode, the smallest button that works, the hold time, accidental repeats, clean release
  - Done when: all five access settings are found in about 2 minutes, with no timer, no red and no failure sound
  - Needs: B13
- [ ] **Azim** — `B16` Play check, stage 2 — four placement games (seeing, memory, letters, thinking); after 2 mistakes the right answer shimmers, after 4 the others fade
  - Done when: the whole play check takes under 10 minutes; a parent can stop and retry within 3 days
  - Needs: B15, G5
- [x] **Azim** — `B17` Skill level for each of the six areas, updated after every clean try with the spec's formula; three game slots: easy win, growth, child's choice
  - Done when: unit tests match the spec's formula
  - Needs: B14
- [ ] **Azim** — `C8` The physiotherapist checks the skill model's first guesses: which intake answers start each of the six areas, and how hard each world level is (`apps/web/src/lib/skill.ts`, `AREA_QUESTIONS` and `difficulty`), and how a therapist's GMFCS level maps to the parent's walking answer P12 (`apps/api/app/modules/therapists/form.py`, `GMFCS_TO_P12`)
  - Done when: the physiotherapist agreed or the numbers are changed, and the tests still pass
  - Needs: B17, Q3
- [x] **Azim** — `B18` 20-minute daily game limit with the sleeping cloud; at most one new game a week; an open game is never taken away
  - Done when: the limit still holds after closing and reopening the website
  - Needs: B17
- [x] **Azim** — `A6.4` Server: access settings (`input_mode`, `min_target_mm`, `dwell_ms`, `repeat_lock`, `release_ok`)
  - Done when: values outside the spec's ranges are refused
  - Needs: A6.1
- [x] **Azim** — `A6.5` Server: play check runs; accept batches of tries; leave access events out of the skill level
  - Done when: a batch sent twice is stored once; a test proves access events never change a skill level
  - Needs: A6.1
- [x] **Azim** — `A6.6` Server: skill level — a starting guess from the questions, corrected by the play check by one step at most, updated after each clean try
  - Done when: unit tests match the spec's formula
  - Needs: A6.5
- [x] **Azim** — `A6.7` Server: game choice, and game sessions with the minutes played today
  - Done when: the server enforces the 20-minute limit and "one new game a week"
  - Needs: A6.6
- [ ] **Azim** — `B19` Connect the play check, tries, skill levels and game choice to the server
  - Done when: a child finishes the play check in the browser and the next day gets games picked by the server
  - Needs: A6.4, A6.7, B16, B18
- [x] **Azim** — `A6.8` Server: the parent's own My Voice cards, with photo and recorded voice
  - Done when: the cards are the same on every device of the family
  - Needs: A6.3, A3.2
- [x] **Azim** — `B20` Connect My Voice cards to the server
  - Done when: a card made on one device appears on another
  - Needs: A6.8

### M4 — Therapist, helper, Free and Pro

*After this: a parent invites a therapist and a second adult; Free and Pro work with a 7-day trial.*

**Server — in this order**

- [x] **Azim** — `A7.1` Free and Pro per family; 7-day trial of Pro
  - Done when: the trial ends on time; a helper gets the family's Pro access
  - Needs: A1.1
- [x] **Azim** — `A7.2` Free limits enforced by the server
  - Done when: a Free family meets every limit the founders listed
  - Needs: A7.1, G3 (placeholders for now)
- [x] **Azim** — `A7.3` A simulated payment turns a family to Pro; an admin can upgrade a family by hand
  - Done when: a repeated payment message never upgrades twice; only the owner can pay
  - Needs: A7.1
- [x] **Azim** — `A8.1` Invite a therapist by phone or link; the therapist accepts; the owner stops the share
  - Done when: stopping the share cuts the therapist's access at once
  - Needs: A2.2
- [x] **Azim** — `A8.2` Tables and addresses for the therapist form T1–T11; a therapist's answer wins over the parent's
  - Done when: the answer in use carries the therapist's name, so the parent side can show "Updated by …"
  - Needs: A8.1
- [x] **Azim** — `A8.3` Movement and feedback clips, allowed only with the movement-videos consent; the therapist replies
  - Done when: only the shared therapist can watch; the parent can delete any clip
  - Needs: A8.1, A3.2
- [x] **Azim** — `A8.4` Helpers: the owner invites one second adult by phone; the helper accepts; the owner removes them
  - Done when: a helper can do daily use only (section 3); removal cuts access at once
  - Needs: A2.1

**Website and content — in this order**

- [x] **Azim** — `B21` Free and Pro screens, the 7-day trial, the Free limits, a reminder 2 days before the trial ends
  - Done when: only the owner sees the pay button
  - Needs: G3 (placeholders for now)
- [x] **Azim** — `B22` Connect Free and Pro to the server
  - Done when: a simulated payment upgrades the family in the browser
  - Needs: A7.2, A7.3, B21
- [x] **Azim** — `B55` Old plan pieces left on the website: the old 16-level map's "Needs the Family plan" lock (`sel.entitled`) and the admin's Subscriptions page still read the old per-person subscriptions, not the family's Free/Pro. Move both to the family plan, or remove them with the old levels when G5 brings the new games
  - Done when: no screen reads `db.subscriptions`
  - Needs: B22
- [x] **Azim** — `B23` Therapist form T1–T11
  - Done when: the required fields follow the therapist's profession, as the spec lists them
  - Needs: —
- [x] **Azim** — `B24` Parent side: "Updated by [therapist name]" and the therapist's message
  - Done when: the parent sees whose answer is in use
  - Needs: B23
- [x] **Azim** — `B25` Therapist assigns or excludes exercises; watches clips and replies
  - Done when: an excluded exercise never comes back into the plan
  - Needs: B23
- [x] **Azim** — `A8.5` Server: rebuild the plan when a therapist changes restrictions, goals or exercises
  - Done when: a test proves a therapist's restriction never appears in the new plan
  - Needs: A8.2, A4.4
- [ ] **Azim** — `A8.6` Movement and feedback clips encrypted at rest in storage (spec §15 "encrypted storage"), for example MinIO server-side encryption with a key kept like the health key
  - Done when: a clip file read straight from the storage disk is not watchable
  - Needs: A8.3, A2.6
- [x] **Azim** — `A8.7` "Voice recording" consent on the server (G8): a new consent kind; a My Voice card takes a recorded voice only while it is given, and withdrawing it deletes the recorded voices
  - Done when: in live mode a card's recorded voice saves with the consent, is refused without it, and is gone after withdrawing
  - Needs: G8
- [x] **Azim** — `A8.8` A phone invite to a therapist sends an SMS with the invite link (G9), through the SMS sender (shown on screen until Q6)
  - Done when: a test sees one SMS with the link per phone invite, and none for a link-only invite
  - Needs: G9
- [x] **Azim** — `B26` Connect the therapist invite, form, exercise choice and clips to the server
  - Done when: a therapist changes a restriction in the browser and the parent's plan changes
  - Needs: A8.3, A8.5, B24, B25
- [x] **Azim** — `B27` Helper screens: invite, accept, remove; hide owner-only buttons from a helper
  - Done when: a helper never sees the consent, sharing, delete or pay buttons
  - Needs: B2
- [x] **Azim** — `B28` Connect the helper screens to the server
  - Done when: a helper signs in with their own phone and sees the family's child
  - Needs: A8.4, B27
- [x] **Azim** — `B51` Today: the parent may film the child doing one exercise (optional feedback clip, spec §8), only with the movement-videos consent; the therapist sees it with the movement clips and replies
  - Done when: a feedback clip filmed on Today shows on the therapist's child page with its exercise name
  - Needs: B25
- [x] **Azim** — `B52` Invite link for a therapist: the parent gets a link (not only a code) to send by Telegram; a therapist with a new number who opens it signs in straight into a therapist account (the server takes `inviteCode` at sign-in) and accepts in one step
  - Done when: a new number opens the link, signs in, and sees the child without typing a code
  - Needs: B26

### M5 — Assistant

*After this: a parent or therapist asks the assistant by text or by voice.*

**Server — in this order**

- [ ] **Azim** — `E1` Write 30 real parent questions in Uzbek Latin and Russian, each with the safe answer described
  - Done when: a therapist has read and corrected them
  - Needs: —
- [ ] **Azim** — `E2` Blind test of the low-cost model from at least 3 AI providers on those questions
  - Done when: a native speaker rated the answers without seeing the provider; the winner and its price are written in section 3
  - Needs: E1 (all providers through OpenRouter)
- [ ] **Azim** — `V5` Choose speech-to-text for Uzbek and Russian
  - Done when: a test with real parent voices is good enough to use; the choice is written in section 3
  - Needs: —
- [x] **Azim** — `A9.1` Tables for chats, messages and AI usage
  - Done when: the database change applies and rolls back
  - Needs: A2.1

**Website and content — in this order**

- [x] **Azim** — `B29` Assistant screen: emergency words (seizure, trouble breathing, a fall with a head injury, sudden strong pain) show **103** before anything else
  - Done when: tested in all 4 languages
  - Needs: —
- [x] **Azim** — `A9.2` Server: the AI provider behind one setting, with a fake one for tests; a daily message limit; the child's name and birth date are never sent
  - Done when: a Free family gets about 20 messages a day; a test proves requests contain no child name
  - Needs: A9.1, E2, G7
  - Decision (2026-10-19, Azim): build it now with the OpenRouter key in `apps/api/.env`. The model is the setting `AI_MODEL`, a placeholder (`google/gemini-2.5-flash`) until E2 picks one. G7 must still be answered before real families use it (F5)
- [x] **Azim** — `A9.3` Server: emergency words in 4 languages return **103** before any AI call; every answer is checked against the child's restrictions
  - Done when: tested in all 4 languages
  - Needs: A9.2
- [x] **Azim** — `A9.4` Server: store chats; the parent can delete them; a summary for the therapist
  - Done when: the therapist gets topics and warnings only, never the full chat
  - Needs: A9.2
- [x] **Azim** — `A9.5` Server: the weekly two-sentence summary and the plan explanation, written only from stored facts
  - Done when: a test proves the text contains no fact that was not given
  - Needs: A9.2, A5.3
- [x] **Azim** — `A9.6` Server: a monthly spending limit for AI
  - Done when: the assistant falls back to fixed answers when the limit is reached
  - Needs: A9.2
- [x] **Azim** — `A9.8` Research library: load the open research files, search them, and give the assistant only the matching passages with their source
  - Done when: an answer names the book or paper it came from; with no matching passage the assistant says it does not know
  - Needs: A9.2, Azim's research files (2026-10-19: Azim gives the files later)
  - Data set (Azim, 2026-10-22): the CEO's knowledge base `1_FlexiKeys_Knowledge_Base.md` (89 entries KB-…, sources
    S1–S61), kept outside the repo in `~/code/flexikeys-dataset/`, never committed. Its entries say "DRAFT: needs the
    physio's sign-off"; the therapist approved the package for now (2026-10-22)
  - Note: the server reads it from `RESEARCH_PATH` (a file or folder); production refuses a real AI without it, so
    putting the server live (A13.4) must copy the file to the server, outside git. Massage entries (FA7) and draft
    exercise cards are left out; entries tagged "not for parents" go to therapists only
- [x] **Azim** — `B30` Assistant knows the child's plan, finished tasks and restrictions
  - Done when: it never suggests a forbidden exercise
  - Needs: A9.3
- [x] **Azim** — `B31` Assistant in the therapist dashboard; summary of the parent's chats
  - Done when: the therapist never sees the full chat
  - Needs: A9.4
- [x] **Azim** — `A9.9` Server: a shared therapist asks the assistant about the child in their own chat (spec §6, §12); the assistant summary counts only the family's chats
  - Done when: a shared therapist gets an answer; another therapist gets 404; the therapist's questions are not in the family's summary
  - Needs: A9.4
- [ ] **Azim** — `A9.7` Server: speak a question and hear the answer
  - Done when: it works in 4 languages
  - Needs: A9.2, V5, V2
- [ ] **Azim** — `B32` Assistant voice: a microphone button and a "read aloud" button
  - Done when: it works in 4 languages in the browser
  - Needs: A9.7
- [x] **Azim** — `B33` Connect the assistant screens to the server
  - Done when: a real question gets a real answer in the browser
  - Needs: A9.5, A9.9, B29, B30, B31
- [x] **Azim** — `A4.6` AI chooses the plan inside the safe list (Azim's direction, 2026-10-20; waits for the founders, Q12). The rules first remove everything forbidden for this child or without approval; then AI builds the 4-week plan from **only two lists**: the exercise videos a physiotherapist approved (about 100) and FlexiKeys' own fixed, limited set of games (no therapist approval needed for games; Azim, 2026-10-20). AI picks the games by the child's condition too. It uses the parent's answers (daily time, condition, movement level, goals) and decides **only from Azim's research data set** (A9.8), never from the AI's own knowledge: the server finds the matching passages and gives the AI only those; every choice must cite one of them, and a choice with no source, or a source that was not given, is thrown away. Code checks the answer: every item on the approved lists and safe for this child, the daily time and the 4-week shape kept; otherwise, or when AI does not answer, the rules plan is used. The same answers keep the same plan until the next round (the AI's plan is stored)
  - Done when: a test proves a forbidden or unapproved item is never in a plan, whatever the AI answers; a test proves a choice without a source from the given passages is dropped; a plan names its research source for each choice; with the AI switched off the rules plan comes
  - Needs: Q12, A9.8 (built 2026-10-22 behind the `AI_PLAN` switch, off: turning it on is A4.7)
  - Note: the AI picks exercises from `engine.allowed_exercises` and games from the fixed set, each citing a research
    entry; the engine still lays out the days. Each pick's reason keeps its source (`plan_reasons.source`, migration
    0039; `reasons[].source` in GET /children/{id}/plan); "+ai" on the plan's engine version. A real try: 2 AI calls,
    about $0.002 a plan
- [ ] **Bekzod** — `A4.7` The AI builds every family's plan (Azim, 2026-10-25): `AI_PLAN=true` with `RESEARCH_PATH`
  becomes the normal setting, and the AI decides only from Azim's research papers and data set (A9.8). The rules
  still remove everything forbidden first (rule 2), and the rules plan is used only when the AI fails or does not
  answer. No step waits for a therapist (section 3, "Therapists approve videos only")
  - Done when: a new family's plan is the AI's choice, with a research source for each item; a test proves the
    rules plan comes only when the AI fails
  - Needs: G7 (may health data go to an AI company abroad), E2 (the model)
- [x] **Bekzod** — `A4.8` No plan waits for a therapist. Today a red-flag answer (`_hold` in
  `apps/api/app/modules/intake/bridge.py`) gives games only with "Some answers need a therapist's look first", and
  a family with no linked therapist stays there for good. Change it to:
  - Lost skill, recent Botox or surgery, seizures still happening, heart problem: games only, and the parent sees
    "Please see your doctor before starting exercises" (not "a therapist"). The next round (the monthly re-check)
    asks again and builds the full plan once the answer has changed
  - Down syndrome: an AI plan with its restrictions (no neck-bending, rolling or head-down), not "through the therapist"
  - Frequent pain with no place marked: an AI plan without hard exercise (`high_intensity`)
  - Autism only: stays games and My Voice (founders, 22 Oct), with no therapist wording
  - A linked therapist can still set restrictions and dates; their answer wins (rule 4)
  - Done when: no parent screen or message says a therapist must look at or approve the plan; a test for each case
    above gives the plan described
  - Needs: —
- [x] **Azim** — `B58` Show the AI's reasons and sources for each plan item to the therapist, and the simple explanation to the parent
  - Done when: a therapist sees why each exercise and game was chosen, and can still change anything (rule 4)
  - Needs: A4.6

### M6 — Find help, booking, Home Kit

*After this: a parent finds a clinic, books a visit and orders a kit.*

**Server — in this order**

- [x] **Azim** — `A10.1` Table of places; an admin adds and edits places
  - Done when: a place has every field the spec lists
  - Needs: A1.7
- [x] **Azim** — `A10.2` Search: free state centres first, then by distance; a parent reports wrong information
  - Done when: a price older than 6 months says "price not recently checked"; a report flags the place
  - Needs: A10.1
- [x] **Azim** — `A10.3` Clinic accounts and their free times
  - Done when: a clinic sees only its own data
  - Needs: A1.7
- [x] **Azim** — `A10.4` Booking, confirm and cancel, in person or online
  - Done when: the database makes a double booking impossible
  - Needs: A10.3
- [x] **Azim** — `A10.5` Reminders 1 day and 2 hours before a visit
  - Done when: the reminder jobs run on time in tests
  - Needs: A10.4, A5.2
- [x] **Azim** — `A10.6` Visit reminders stop going by SMS (G10): the job keeps finding due visits but sends nothing until the mobile app's notifications exist
  - Done when: a test sees no SMS for a visit tomorrow, and the job still marks the reminder as handled
  - Needs: G10
- [x] **Azim** — `A11.1` Home Kit products, orders and delivery status
  - Done when: an order goes from placed to delivered
  - Needs: A1.1, G3 (placeholders for now)
- [x] **Azim** — `A11.2` The allergy question (P17a) is checked before an order is accepted
  - Done when: an order is refused until the question is answered
  - Needs: A11.1

**Website and content — in this order**

- [x] **Azim** — `B34` Find help screen: pick a need, see places (free first, then by distance), report wrong information
  - Done when: "I'm not sure" suggests the child's doctor or a free state centre and never guesses
  - Needs: G2 (placeholders for now)
- [x] **Azim** — `B35` Booking screen: free times, book in person or online
  - Done when: a taken time cannot be chosen
  - Needs: G4 (placeholders for now)
- [x] **Azim** — `B36` Clinic dashboard: publish free times, confirm or cancel, add an online link
  - Done when: a clinic sees only its own bookings
  - Needs: G4 (placeholders for now)
- [x] **Azim** — `B37` Connect Find help, booking and the clinic dashboard to the server
  - Done when: a parent books a real free time in the browser and the clinic confirms it
  - Needs: A10.2, A10.5, B34, B35, B36
- [x] **Azim** — `B38` Home Kit order screen: allergy question, address, delivery or pickup
  - Done when: the order button stays off until the allergy question is answered
  - Needs: G3 (placeholders for now)
- [x] **Azim** — `B39` Connect the Home Kit order to the server
  - Done when: an order placed in the browser appears for the admin
  - Needs: A11.2, B38

### M7 — Launch

*After this: real families use it.*

**Server — in this order**

- [x] **Azim** — `A12.1` See and download everything stored about a child
  - Done when: the file contains all personal data of the child
  - Needs: A2.7
- [x] **Azim** — `A12.2` Delete a child or the whole account; the data is removed for good within 30 days
  - Done when: the data is gone from the database after the job runs
  - Needs: A12.1, A5.2
- [x] **Azim** — `A12.3` Delete any clip or chat; stop any share
  - Done when: each works at once
  - Needs: A8.3, A9.4
- [x] **Azim** — `A12.4` Deleting a therapist's account (by an admin): their answers about a child go with it today (therapist_answers cascades). Keep the restrictions (T6) and exclusions (T8) in use, so the child's plan never loses a safety rule
  - Done when: a deleted therapist's restriction still never appears in the plan
  - Needs: A12.2
- [x] **Azim** — `A13.1` Second sign-in step for admins
  - Done when: an admin cannot act with only a stolen SMS code
  - Needs: A1.7
- [ ] **Azim** — `A13.2` Connect a real SMS provider (Eskiz.uz, Q6)
  - Done when: a real phone receives a real code
  - Needs: Q6, Azim's go-ahead and the Eskiz key in apps/api/.env (not yet: demo only for now)
- [x] **Azim** — `A13.3` Production Docker files with HTTPS
  - Done when: the server runs on a fresh machine with HTTPS
  - Needs: Q4
- [ ] **Azim** — `A13.4` Put the server live
  - Done when: the server answers at the real address
  - Needs: A13.3, A13.2, F1
- [ ] **Azim** — `A13.5` Nightly encrypted backups, and one practice restore
  - Done when: a restore has been done once and the steps are written down
  - Needs: A13.4
- [ ] **Azim** — `A13.6` Error alerts and uptime checks
  - Done when: an alert arrives when the server is stopped on purpose
  - Needs: A13.4
- [x] **Azim** — `A13.7` `deploy/`: the website image is built without `FK_STORAGE_ORIGIN` (and the Dockerfile has no such build argument), so the browser's security policy blocks videos and voice notes from `files.<domain>`; also check the server's file links point at `files.<domain>`
  - Done when: with `deploy/compose.yaml` on this computer a voice note uploads and plays over HTTPS
  - Needs: —
- [x] **Azim** — `A13.8` Admin console addresses on `apps/api`: the list of users, the overview numbers (with service health), the audit log and the feature flags. The website's admin pages still ask the old backend's `GET /admin/users`, `/admin/overview`, `/admin/audit-logs`, `/admin/feature-flags`; `apps/api` answers 404 or 405
  - Done when: each answers an admin (with the second step) and refuses everyone else
  - Needs: A13.1
- [ ] **Azim** — `F3` Security check before launch
  - Done when: no serious finding is open
  - Needs: A13.4
- [ ] **Azim** — `F4` Load test: many children playing at once
  - Done when: the server stays fast at the pilot's expected size
  - Needs: A13.4

**Website and content — in this order**

- [x] **Azim** — `B40` "Everything we store about your child" in plain words; delete one video or one chat
  - Done when: each delete works at once on demo data
  - Needs: —
- [x] **Azim** — `B41` Connect seeing, downloading and deleting your data to the server
  - Done when: a parent downloads their child's data in the browser
  - Needs: A12.3, B40
- [x] **Azim** — `B42` Remove scores and percentages from every parent screen
  - Done when: no parent screen shows a score, a percentage or a comparison of children
  - Needs: —
- [x] **Azim** — `B53` Demo data: deleting a child and downloading its data skip the newer tables (daily tasks done, daily answers, tries, play check, skill levels, play time, paused days, feedback clips, therapists' answers and replies)
  - Done when: after deleting a demo child no row with its id is left, and the download holds every table that "Everything we store" counts
  - Needs: —
- [x] **Azim** — `B54` `apps/web/README.md`, "Live mode": it still describes the old backend (its repository, Google sign-in, SMTP, Mailpit, Payme/Click test keys). Rewrite it for `apps/api`
  - Done when: every step in that section works with `apps/api`
  - Needs: —
- [x] **Azim** — `B56` Connect the admin console's overview, users, audit log and feature flags to the server
  - Done when: in live mode an admin sees the real users and audit log in the browser
  - Needs: A13.8
- [x] **Azim** — `B43` New text for the public pages and the pricing page
  - Done when: they describe the new product, not the old 16 levels
  - Needs: G3 (placeholders for now)
- [ ] **Azim** — `B57` Privacy and terms pages: they still describe schools, teachers, emails and Payme/Click payments. Rewrite them for the new product with the final consent texts and the lawyer's answers
  - Done when: they match the consents the app asks for and say where the data is stored
  - Needs: G6, G7
- [ ] **Azim** — `B44` Native-speaker check of the Uzbek Latin and Russian text
  - Done when: a named person has signed off each language
  - Needs: —
- [x] **Azim** — `B45` Remove the hidden old features, or keep them hidden
  - Done when: the founders' answer is carried out
  - Needs: Q7
- [ ] **Azim** — `V6` Replace the device voice in games and My Voice with the audio files
  - Done when: no game uses the device voice when a file exists
  - Needs: V4
- [ ] **Azim** — `C6` Make the remaining exercise videos, in batches, and get them reviewed
  - Done when: every exercise in the approved list has an approved video in 3 languages
  - Needs: C5
- [ ] **Azim** — `F1` Buy the domain name and point it at the server
  - Done when: the address opens with HTTPS
  - Needs: Q4
  - Bought (2026-10-19): flexikeys.uz. Still to do: rent the server (Contabo, Q4) and point the domain's DNS at it
- [ ] **Azim** — `F2` Build and release the website for production
  - Done when: the website opens at the real address and talks to the real server
  - Needs: A13.4
- [ ] **Azim** — `F5` Pilot with real families in Tashkent
  - Done when: the spec's pilot numbers (section 17 of the spec) are being measured
  - Needs: F2, F3, Q4, G6, G7

---

### M8 — New parent questionnaire (Azim's priority, 2026-10-22)

*After this: a parent answers the CEO's 16 Oct questionnaire, and the plan, games and assistant still work from it.*
Source: `FlexiKeys Parent Intake Questionnaire.pdf` (174 parent questions, L1–L9 for the therapist, display rules
R1–R19, red flags). Same IDs as the CTO package (`dataset/cto/`, checked: all 183 match). Keep the question numbers:
the database fields never shift.

- [x] **Azim** — `IQ1` The questionnaire as data: every question, answer option, required mark, section and module, and the display rules R1–R19 and follow-ups written as rules the website and the server both read
  - Done when: a shared case file proves the website and the server show the same questions for at least 8 sample children (one-sided CP walking, CP GMFCS V, Down syndrome not sitting, autism only, DCD, delay, two diagnoses, under 4); every unclear rule is listed under the task for the therapist
  - Needs: —
  - For the therapist and the CEO (how IQ1 read the unclear points; each is one line to change in `questionnaire.json`):
    1. R5, autism only: C3–C6 and C12 are always asked; the rest of C and D open when C3–C6 are below the top step or E1 is stiff, floppy or changing ("a motor problem" is our reading)
    2. Two diagnoses: a question one diagnosis hides is still asked when another chosen diagnosis needs it
    3. "Walks" (CP7, CP13) = C6 with a walker or better; "stands" (DS4) = C5 with trunk support or better
    4. The rules' "Show" column only describes; questions are hidden only by "Hide" (so E5 is asked of everyone)
    5. C12 (lost a skill) is asked of every child, whatever the diagnosis
    6. DD1's milestone checklist is a temporary list until the physio gives the pictures per age band
    7. Drafts to check: seizure follow-ups (R17), the vision follow-up (R18), the budget ranges in I6, device sizes as one text (B11), day positions as one text (CP19), the body-map list of 12 parts
    8. F10 says "when something doesn't work out" instead of "fails"; A6 and A8 stay at sign-up; K1 is the baseline video
- [x] **Azim** — `IQ2` Server: save and check answers to the new questions (new kinds: number, body map, picture choice, milestone checklist, scale, time, file), health answers encrypted, "finished" by the new display rules; a round remembers which questionnaire it used, so old rounds stay readable
  - Done when: a round of the new questionnaire can be saved, continued and finished for each sample child; an old P-round still opens
  - Needs: IQ1
- [x] **Azim** — `IQ3` Bridge: turn new answers into what the plan, the skill model and the assistant already use (movement level, hand level, restrictions, goals, daily minutes, start levels), and add the questionnaire's red flags (lost skill, recent surgery or Botox, seizures still happening, choking, weak bones, shunt, pain, Down syndrome neck check, heart)
  - Done when: tests prove "not sure" and missing answers give the cautious choice, every red flag holds or removes what it says, and a plan is made from a new round
  - Needs: IQ2
  - For the therapist (how IQ3 reads the answers; `apps/api/app/modules/intake/bridge.py`):
    1. The questionnaire has no "a doctor said your child must not..." list (P14), so until a therapist sets restrictions (IQ6) every new-questionnaire plan leaves out jumping, tummy-lying, neck-bending and one-leg exercises
    2. Holds (no exercises, games only; the parent is told to see their doctor): lost a skill (C12), surgery or Botox in the last 6 months or with no date, seizures still happening, heart condition; autism only (package R21) is games and My Voice. Since A4.8, Down syndrome gets a plan with its restrictions and frequent pain with no place marked gets a plan without hard exercise
    3. Extra limits: Down syndrome neck not checked → no neck-bending or tummy-lying; weak bones, shunt or implant (or not answered) → no hard exercise; shunt or implant → no tummy-lying or neck-bending; one side weaker without a diagnosis → no leg-balance or hard exercise; pain or a broken bone in one place → that body area is left out; choking "sometimes" or more → no mouth exercises
    4. Without the GMFCS picture (DCD, delay...), the walking and sitting steps (C6, C3) give the movement level; 45+ minutes counts as 30; J9 goals: "Stand" → walk, "Use hands to eat" → eat and hands, "Play on tablet" → understand, "Less pain" has no exercise goal
- [x] **Azim** — `IQ4` Website: the questions screens for the new questionnaire (sections, modules, follow-ups, new answer kinds; pictures shown as text cards until IQ7)
  - Done when: each sample child's questions can be answered in the browser, saved, continued later and finished into a plan, in the demo and against the server
  - Needs: IQ1, IQ2, IQ3
  - Note: `/parent/children/new` asks the set the server hands out (`GET /intake/questionnaire`, from
    `INTAKE_QUESTIONNAIRE`; still `p41` until IQ8); the demo tries the new one with `?q=2026-10-16`. Live test:
    `e2e-live/questionnaire.e2e.ts` runs only against a server started with `INTAKE_QUESTIONNAIRE=2026-10-16`.
- [x] **Azim** — `IQ5` Uzbek (Latin) and Russian text for every new question and option, marked for the native-speaker check (B44)
  - Done when: no new question shows English in another language
  - Needs: IQ1
  - Note: draft text, `text_status` in questionnaire.json says so. For the B44
    check, words the translators were unsure of: DCD1–DCD6 options say "harder" not "worse" but the questions still
    compare with other children (rule 1, see DCD1's note); device names (stander / standing frame, gait trainer,
    rollator, AFO); "hips" on the body maps; AU7 "meltdowns" (uz); I1 occupational therapy ("Эрготерапия"); "therapist"
    is «специалист» in Russian («терапевт» is a GP); G7 options are in the child's voice in Uzbek; I6 amounts use
    "500 000" and soʻm/сум; L5 keeps the source's "А–Р"
- [x] **Azim** — `IQ6` Therapist assessment L1–L9 in the therapist dashboard; L2 overrides the parent's movement level and L9 the restrictions (rule 4)
  - Done when: a therapist's L2 and L9 change the plan; scores (L3 percentages) are never shown to the parent (rule 1)
  - Needs: IQ3
  - Note: L2 is the form's T2 (GMFCS) and L9 is T6 (restrictions, now with "no hard exercise" for L9's maximum
    effort); the rest of section L is the form's "L" answer, therapists only. A T6 answer ends the questionnaire's
    red-flag hold and its restrictions are the ones used. L9's massage areas are only stored: the plan has no
    massage yet (Q: founders' decision on massage)
- [ ] **Azim** — `IQ7` Pictures for C10 (GMFCS), D1 (MACS/Mini-MACS), G2 (CFCS), C13, CP2 and the body maps
  - Done when: each picture question shows drawings approved by the physio
  - Needs: Q13 (permissions), drawings from the physio and a designer
- [x] **Azim** — `IQ8` Switch: new parents get the new questionnaire; consents (section K), monthly re-check and baseline videos follow the CEO's answers
  - Done when: the old P1–P41 screens are no longer shown to new families
  - Needs: IQ4, IQ5, IQ6, the CEO's answers to the review's 9 points
  - Note (2026-10-22): `INTAKE_QUESTIONNAIRE` now defaults to `2026-10-16`; a round started on P1–P41 keeps it, and
    the next round (re-check) asks the new set with the answers it still has. The older tests pin `p41` (server
    tests' conftest, the demo tests' build, the live CI server). Section K moved to IQ9; the monthly re-check is FA4;
    the five consents of section K go with the lawyer's answers (B57)
- [ ] **Azim** — `IQ9` Section K baseline videos: the 11 video tasks with the recording rules, only the tasks the child
  can do (from C and D), saved as movement clips with the movement-video consent; task 11 (tapping targets) is
  recorded by the app
  - Done when: a parent films the tasks the questions say the child can do, and the therapist sees them
  - Needs: the physio's rule for which task shows after which C and D answers; Q14 (what the monthly re-check asks)

### M9 — Founders' answers of 22 Oct (Azim, 2026-10-22)

- [ ] **Azim** — `FA1` Speech delay in the questionnaire's diagnosis list (B1), with its own plan rule
  - Done when: a parent can pick it and the plan follows the founders' rule for it
  - Needs: Q14 (which plan a child with only speech delay gets)
- [x] **Bekzod** — `FA2` Ages 2–18 all get the plan made from their answers and game results; age alone never gives the limited plan (founders, 30 Oct 2026)
  - Done when: a 2-year-old and an 18-year-old with the same answers get a normal plan and are not put on the therapist's list because of age
  - Needs: —
  - Note (30 Oct 2026): no age check gave a smaller plan or a therapist flag; age only picks age-fitting exercises (bands 2-4, 5-8, 9-12, 13-20, 26-33 of the 33 each). `tests/test_plan_ages.py` and `questionnaireBridge.test.ts` prove it
- [x] **Azim** — `FA3` Remove Uzbek Cyrillic: three app languages (Uzbek Latin, Russian, English); families on Cyrillic move to Uzbek Latin
  - Done when: no screen offers Cyrillic, and a saved Cyrillic choice opens in Uzbek Latin
  - Note: migration 0038 moves accounts and children on `uz_cyrl` to `uz`; the server refuses `uz_cyrl` (422); the
    transliterator (lib/cyrillic.ts) is gone
- [ ] **Azim** — `FA4` 12-week plan in 3 steps of 4 weeks, a short re-check with a video every month that builds the next step
  - Done when: a plan shows 3 steps; the monthly re-check opens the next step
  - Needs: Q14 (Free's share of the 12 weeks; what the re-check asks)
- [x] **Azim** — `FA5` ~~The therapist approves the plan before the parent sees it~~
  - DROPPED (Azim, 2026-10-25): therapists approve videos only, never a plan (section 3). See A4.7 and A4.8
- [ ] **Azim** — `FA6` Who can start: delay or not sure gets the limited plan (not only when one side is weaker)
  - Done when: each launch group gets its plan: CP and DCD full; delay or not sure limited; autism games and My Voice; Down syndrome an AI plan with its restrictions (A4.8, not through the therapist)
  - Needs: Q14 (what the limited plan is)
- [x] **Azim** — `FA7` Home massage out of the first release: L9's massage areas stay stored, no massage anywhere a parent sees
  - Done when: no plan item or assistant answer suggests home massage
  - Note: the plan has no massage exercise; the assistant never gets the knowledge base's massage section or its
    massage rule (KB-MAS-*, KB-CONF-05) and is told not to suggest it. The questionnaire's touch and massage questions
    (AU8, E8, and "Massage" as a therapy now in I1) stay as the CEO's set has them; they only feed the later massage
    feature. L9's massage areas are only stored
- [x] **Azim** — `FA9` The assistant's instructions say "the child has cerebral palsy"; with DCD, delay, autism and Down
  syndrome children (founders, 2026-10-22) they should name the child's own condition from the answers
  - Done when: a DCD child's chat does not call the child's condition cerebral palsy
- [ ] **Azim** — `FA8` Home Kit optional: a family without the kit gets exercises with household things
  - Done when: a plan for a family without the kit has no kit-only tool
  - BLOCKED (2026-10-22): 21 of the 33 exercises need a kit tool, so without the kit a plan has only the other 12 until
    the household exercise library exists (the CEO's 109 activity cards need videos, C-tasks). Waiting for Azim: switch
    now (smaller plans for families without a kit) or after the household library
- [ ] **Azim** — `Q14` Ask the founders 4 follow-ups to their answers of 22 Oct
  - 1. ~~"Therapist approval is Pro only" and "the therapist approves every plan before the parent sees it": which one?~~ Answered by Azim (2026-10-25): no therapist approves a plan; every family sees its AI plan straight away. Tell the founders
  - 2. What is the "limited plan" (Free, delay or not sure)? For example: shorter, lying and sitting only, no balance and no hard exercise
  - 3. Which plan does a child with only speech delay get: games and My Voice, or the limited plan?
  - 4. How much of the 12 weeks does Free get (now the first week of 4), and what does the monthly re-check ask?

### Parent review fixes (30 Oct 2026, Bekzod)

*Bekzod filled in the sign-up and the parent questionnaire as a parent (Russian and English). Every point has a
decision; the source is "FlexiKeys — parent questionnaire fixes" (30 Oct 2026). Order: B59, B60, B61, B62, B63, then FA2.*

- [x] **Bekzod** — `B59` Sign-up: city and district names in the app language, and the age line "for children aged 2 to 18" on the sign-up screen and step A (items 1, 5)
  - Done when: in Russian the city and district lists are in Russian, in English in English; the stored value is unchanged; the sign-up screen and step A say "2 to 18"
  - Needs: —
- [x] **Bekzod** — `B60` Child basics: date of birth as Day / Month / Year, height and weight required, no "Not sure" on family facts (items 2, 3, 4, 5, 6)
  - Done when: date is Day / Month / Year with a hint; year 0001, future dates and ages outside 2–18 are refused on the website and the server; height and weight are required with the new ranges; A3, A4, A4_kg, A5, A7, A9 show no "Not sure"
  - Needs: B59
- [x] **Bekzod** — `B61` Diagnosis and body parts: B1 without "Not sure", B3_parts replaces B3, C2_side deleted, ages in months checked against the child's age (items 7, 8, 13)
  - Done when: B1 has no "Not sure"; B3_parts replaces B3 and its pattern feeds every rule B3 fed; C2_side is gone; an age at diagnosis (or DD2/DD2_walk) larger than the child's age shows the message and is refused by the server; old saved answers still load
  - Needs: B60
- [x] **Bekzod** — `B62` Skill questions: wording and options (items 10, 11, 12, 14, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25)
  - Done when: every text of the review's section 5 is in place in en and ru with a uz draft; hints show on the step questions; C1, C4, C7, D12 changes work with the rules and the bridge; the cases files cover the new ids
  - Needs: B61
- [x] **Bekzod** — `B63` Optional answers: clear by tapping again; "Not sure" on C14, C17, C19 (item 18)
  - Done when: tapping a chosen optional answer clears it, and the three questions show "Not sure"
  - Needs: B62
- [ ] **Bekzod** — `B64` C1 (head control) "Not yet" or "Only for a short time" changes the child's setup: a tablet stand at eye level and supported seating (Home Kit and settings), and a flag for the therapist that switch access may be needed (review item 14, part 3)
  - Done when: a child with C1 "Not yet" or "Only for a short time" gets the tablet stand and seating advice in the Home Kit and settings, and appears on the therapist's list with "switch access may be needed"
  - Needs: B62
  - Note (B62): nothing yet turns questionnaire answers into device or seating settings (`feeds: ["S"]` is only a label), so B62 did the wording and the show rule only, as the review said
- [ ] **Bekzod** — `B65` A cleared optional answer is cleared on the server too. Since B63 a parent clears an optional answer by tapping it again, but the website sends only given answers, so an answer saved earlier comes back after a reload (`Questionnaire.tsx` save, the "ponytail" comment)
  - Done when: an optional answer saved, then cleared and saved again, is gone after a reload, in the demo and against the server (a "clear" in the save request; null stays "Not sure")
  - Needs: B63

### Feedback fixes (1 Nov 2026)

*The founders' and two beta testers' feedback (Uzbek, Russian and English UI, phone and laptop). Every point has a
decision; the source is "FlexiKeys — founders' and beta testers' feedback fixes" (1 Nov 2026). Order: B66 to B70.*

- [x] **Bekzod** — `B66` Bugs: file upload on a phone, games on a laptop screen, "Bilmayman" twice (2.1, 2.2, 2.3)
  - Done when: from a phone at the test address, a photo and a PDF upload in B10, B13, CP21, DD3_files and I4_files, and a voice note records and saves; at 1280×720 and 1366×768 every game's play area and buttons are visible without scrolling, and phone portrait still works; CP1, DS1, E1 show one "don't know" answer; B5 shows two different texts in uz; the new duplicate-text test passes
  - Needs: —
  - Done in code (1 Nov 2026): the upload links were signed for `http://localhost:9100`, which a phone cannot reach; `compose.yaml` now takes `S3_PUBLIC_ENDPOINT` from `.env` and `apps/web/README.md` "Testing on a phone" has the steps (MinIO's CORS already accepts PUT from any origin). All 58 games fit 1280×720 and 1366×768 without scrolling. CP1, DS1, E1, B5 and the test are done
  - The upload check from a real phone (B10, B13, CP21, DD3_files, I4_files, voice note) passed: Bekzod confirmed it on 6 Nov 2026
- [x] **Bekzod** — `B67` Health consent required + section banners (3.1, 3.2)
  - Done when: no "Not now" on the consent step and earlier decliners are asked again; every step opens with the banner (section number, large title, one-line intro) in en, ru, uz at phone width and in dark mode
  - Needs: B66
- [x] **Bekzod** — `B68` Step questions: tick everything + "Write in your own words" (4.1)
  - Done when: a parent can tick several answers; the saved value is the hardest one; the exclusive options work; old answers load with the right boxes ticked; cases cover a ticked set and the saved value
  - Needs: B67
  - Note (1 Nov 2026): the `<id>_note` answers are saved with the round like every answer, but no screen shows a therapist the parent's questionnaire answers yet, so there is nowhere to show them; they will appear with that screen
- [x] **Bekzod** — `B69` Diagnosis questions: B7 wording, CP1_types and `cp_type`, CP14 in step G (4.2, 4.3, 4.4)
  - Done when: B7 shows the plain words; several CP types can be ticked and `cp_type` feeds every rule and P10 that CP1 fed; old CP1 answers still work; CP14 shows in G only when the child uses words
  - Needs: B68
- [x] **Bekzod** — `B70` Wording and split questions (4.5–4.15)
  - Done when: every text in 4.5–4.15 is in place in en and ru with a uz draft; D13, E6 and H5 are retired and replaced; E6_where and P35 work with new and old answers; I4_files takes a video; the cases files cover the new ids
  - Needs: B69
  - H5_calm stored; ask the physio whether it should set the time for stretching and massage.
- [ ] **Bekzod** — `B71` Child mode's top bar is wider than a 390 px phone: Back, the name, My Voice, full screen and Pause do not fit, so Pause is cut off at the right edge (found during B66, 1 Nov 2026)
  - Done when: at 360 and 390 px wide every top-bar button is fully visible and still at least the profile's target size
  - Needs: —

### Questionnaire review 2 (5 Nov 2026)

*Bekzod filled in the whole questionnaire again as a parent (English UI) on the build with the 1 Nov fixes. Every point
has a decision; the source is "FlexiKeys — parent questionnaire review 2" (5 Nov 2026). Order: B72 to B76.*

- [x] **Bekzod** — `B72` Step A: date fields, height and weight units and ranges, no arrows, Caregiver, home languages (2.1–2.6)
  - Done when: Day / Month / Year are equal and start empty; height 30–250 cm and weight 5–200 kg on the website and the server; ft-in and lb work and save cm / kg; no number field shows arrows or changes on mouse wheel; A5 shows "Caregiver"; A7_langs takes several languages including English and old A7 answers still work
  - Needs: —
  - Note (6 Nov 2026): equal boxes from 640 px up; on a phone Month is 1.5× the others, because "September" does not fit an equal box at 360 px. A7's real option ids are `uzbek`, `russian`, `other`, so A7_langs keeps them and adds `en`; `homeLanguage` gives uz / ru / en / other. No code read A7, so nothing changes for English yet: `homeLanguage` is ready for the first screen that needs it. kg had no rounding, so lb converts to one decimal (11 lb = 5.0 kg passes the 5 kg check)
- [x] **Bekzod** — `B73` Section intro screen (3)
  - Done when: entering each section forward shows the big title, which moves into the banner; back navigation and reduced motion show no intro; it works at phone width and in dark mode
  - Needs: B72
  - Note (6 Nov 2026): no animation package in the project, so `SectionIntro.tsx` uses the browser's own animations. About 1.7 s in all. The website has no dark theme yet; the layer uses the banner's colour tokens, so it follows when one comes. Checked in Edge at 360 px and 1366×768
- [x] **Bekzod** — `B74` Wording and options (5.1–5.11)
  - Done when: every text in section 5 is in place in en and ru with a uz draft; paired options untick each other and old double answers load as "by themselves"; new `always` / `never` / `not_sure` options work with the rules; the cases files cover the new ids
  - Needs: B73
  - Note (6 Nov 2026): no rule reads B7 `intellectual`, G3 `always` is outside G2_SHOW as `mostly` is, and no rule reads H8, so nothing got easier. G7 feeds no code, so it has the "first words and pictures" hint. `walker` and `u_support` explanations are drafts for the physio; `walker` overlaps `rollator`
- [x] **Bekzod** — `B75` Help nearby and goals (6.1, 6.2)
  - Done when: the old center question is retired and its answers map to `_place` / `_lang`; places use the new answers where data allows; J9 shows the four new goals in two groups and they feed the plan (or the TASKS line is written)
  - Needs: B74
  - home_visits stored; places data has no field for it yet.
  - online stored; places data has no field for it yet (only a clinic's slots have one).
  - Note (6 Nov 2026): no code read I8, so `rankPlaces` is new: places that fit the language and kind wishes go first, and "Free or low cost" puts the cheapest first; no place is hidden. Find help now reads goals through `rulesView` (it read raw P33, which the new questionnaire never saves). The plan keeps at most 3 goals after mapping (`.slice(0, 3)`, unchanged), and "Learn letters and numbers" and "Use hands to eat" are two goals each, so a third pick can drop out
- [x] **Bekzod** — `B76` Quick check and hiding baby questions (4.1, 4.2)
  - Done when: a test in `questionnaire.test.ts` counts the questions shown for personas M, W and S and passes (M's limit: see "Optional questions folded" in section 3); skipped sections are not counted or shown; typical answers are worked out on read and labelled in the therapist view; old children without QC answers see everything as before
  - Needs: B75
  - Note (6 Nov 2026): counts, own-words boxes and section K left out: M 135 → 50, W 135 → 49, S 132 → 120. M's real limit is 50 (A 8, B 8, QC 6, DD 4, C 1, E 7, G 5, H 2, I 2, J 7). A stopwatch for persona M still needs a person; the word count gives an estimate of 8–10 minutes. E7 and E13 are `always`: QC_body does not cover bones or implants, and a typical "no" would lift a cautious restriction (rule 2). The therapist's "not asked" list is one card with a heading, not a label on each row, because that page had no view of the parent's answers before. New output: `notAsked` on `/therapist/children/{id}/form`
- [ ] **Bekzod** — `B77` An open old round with CP1 can finish
  - Done when: the server's `upgrade` also maps `CP1` to `CP1_types`, as the website does, and a test finishes an open old round that only has `CP1`
  - Needs: —
  - Note (6 Nov 2026): found during B76, left alone under "only that task"
- [ ] **Bekzod** — `B78` The roadmap safety test has its own time limit
  - Done when: "never selects a conflicting video — every safety combination" in `roadmap.test.ts` passes on a busy machine
  - Needs: —
  - Note (6 Nov 2026): 2.3 s on an idle machine, over the 5 s default when the computer is busy (failed 4 of 4 runs under load, and once beside the server tests). It is a time limit, never a wrong answer. Not caused by B75: the test uses none of the new goals
- [x] **Bekzod** — `B79` The section intro also plays on open
  - Done when: Section 1 of a new questionnaire opens with its intro; a parent who pressed "Save and finish later" sees the intro of the section they stopped at when they come back; going back still shows none; the health consent and reduced motion still show none
  - Needs: B73
  - Note (7 Nov 2026): Bekzod's request after trying the demo. One rule covers both: the section the page opens at gets the intro, once

### Skill games (8 Nov 2026)

*Bekzod's "FlexiKeys — skill areas, harder levels, 25 new games and the progress panel" (8 Nov 2026), from the
"FlexiKeys Game Catalogue" (8 Nov 2026). Every point has a decision; all 25 new games are built for now and Bekzod
drops the ones he does not like after trying them. Order: B80 to B89. Each task needs the one before (they share
`skill.ts` / `skill.py`, `games.json` and `skillGames.ts`).*

- [x] **Bekzod** — `B80` Skill areas, activity fields and difficulty from tier and step (sections 0, 2, 3.1)
  - Done when: rule 1 is changed in `CLAUDE.md` and `TASKS.md`; `reasoning` and `speed` exist on the server and the website; `puzzle` feeds reasoning; every activity has `area`, `theme`, `input_modes`, `steps`; `games.json` has one row per step; tries take `tier` and `step` and old tries still work; `skill_cases.json` covers the new difficulty and picks
  - Needs: —
  - Note (9 Nov 2026): migration 0041. The theme-world fields are worked out in `levels.ts` from each world's number (`worldStep`), so the 16 worlds' content is unchanged. Live mode does not send tries yet (`saveTries` is not in `lib/live/api.ts`, as before this task); the website's mock does, and the server takes the new fields
- [x] **Bekzod** — `B81` Animation (section 4)
  - Done when: `motion` is added; `anim.tsx` has the five pieces; all 18 existing engines use them; reduced motion turns movement off; the 4× slowdown result is in the note
  - Needs: B80
  - Note (9 Nov 2026): `motion` 14.6.0 (exact; works with React 19.2). The pieces sit in the shared parts every engine uses: Enter in `Target` + `Frame`, the hint pulse in `Target`, round done in `Frame`, correct in `OptionCard` (the 9 choice-style engines; the board engines keep their pop on a placed piece). Flip is first used by Card Pairs and Odd One Out (B84). The hint now follows the 5 Oct brief in every engine: the pulse after 2 mistakes (1 for hint level 3), and after 4 the other answers fade and rest (left out of scanning), so every round ends in success. Enter fades through a CSS variable, so the tried and faded looks are kept. `PlayMotion` wraps child mode, the play check and both demo pages: reduced motion or a child's calm screen stops movement. Edge, 1366×768, 4× CPU slowdown, a demo round entering plus 3 wrong answers (pulse, fade): 55 frames a second on average, 95% of frames within 17 ms, one 100 ms frame when the round is built. `SectionIntro.tsx` is unchanged
- [x] **Bekzod** — `B82` Skill games for the 12 existing kinds + demo page (sections 2.3, 5, 9 demo part)
  - Done when: `skillGames.ts` has 12 skill games with 12 steps each, rounds are generated with a seed and pass the one-right-answer test; `/demo/games` plays every step in mock mode
  - Needs: B81
  - Note (9 Nov 2026): the step tables are in `skillGames.ts` (one line per step, with its "can do" sentence in en, ru, uz). Rounds come from `lib/games/` (`makeRounds`, seed = child + date + activity); `games.test.ts` plays every step in all three languages for 200+ rounds: one right answer each, no repeats in a session. New word lists (`words.ts`: sound groups, words by length, short sentences) and 16 short stories (`stories.ts`, 4 per tier) are separate per language; uz texts drafted 8 Nov 2026 — native-speaker check (B44). The skill games reuse the engines' parts (`ChoiceEngine`, the sequence, maze and typing rounds), so touch, hold-to-choose, switch scanning, the hint pulse and fade and access events work as before. Every step fits a 390×844 phone and a 1366×768 laptop without scrolling (checked in Edge): on phones the 5×5 light grid and puzzle board use 60 px cells (the 76 px minimum stays everywhere else) and mazes from 6×6 get a one-row arrow pad. `games.json` has the 144 skill-game steps as level 0; the server keeps them apart (`skill.SKILL_STEPS`), so today's choice is unchanged until B83. `/demo/games?game=<kind>&step=1-12&access=dwell|scan` is open in mock mode and for admins in live mode
- [x] **Bekzod** — `B83` Tiers, unlocking, Skill games tab, Free / Pro (sections 3.2, 3.3, 9 tab part)
  - Done when: `open_tiers` works on the server and the website with cases; the `area_tier` table exists; today's games include open skill-game steps; the tab shows areas with soft locks; Seed is free and other tiers are Pro
  - Needs: B82
  - Note (9 Nov 2026): migration 0042 (`area_tier`). `openTiers` / `open_tiers` and `openSkillSteps` / `open_skill_steps` in both skill copies, with `open_tiers`, `open_steps` and `choose_skill` rows in `skill_cases.json`. The server checks the tiers after each batch of tries (clean tries of the area since the top tier opened, counted from the tries table) and the mock does the same. `GET /children/{id}/skills` gives each area's `topTier`; `GET /children/{id}/games` adds the open skill-game steps (Seed, plus higher tiers with Pro) and gives each game's `tier` and `step`. The tab sits beside the world map ("Where shall we go?" | "Skill games"), not in the bottom bar: five 76 px buttons do not fit a 390 px phone. A tier that is closed or needs Pro is a sleeping cloud, as on the world map; the child never sees a billing link, so `ProLock` (a parent card) is shown to parents in the Progress tab (B89). A tier plays the step where the child succeeds about 75% of the time. Fixed on the way: in a game the phone header was 43 px too wide and cut off Pause, so the child's name hides there on phones. Live mode shows Seed until the website reads `topTier` (with the progress panel, B89)
- [x] **Bekzod** — `B84` New games 1–7: Attention and Memory (6.1, 6.2)
  - Done when: the 7 games play all 12 steps in `/demo/games` with touch, hold-to-choose and switch; generators pass their tests; texts in en, ru, uz
  - Needs: B83
  - Note (10 Nov 2026): generators in `lib/games/attention.ts` and `memory.ts` (200+ rounds per step in `games.test.ts`: one right answer, no repeats), players in `skillAttention.tsx` and `skillMemory.tsx`, step tables in `skillGames.ts`; `AREA_OF` in both skill copies has the 7 kinds (`games.json` now has 19 skill games). Two pictures alike on one board are `id~k` copies (`copyId`, `baseId`). Odd One Out: up to 16 pictures on one board; 20–36 (Tree 3 to Summit) do not fit a phone at a size a child can press, so the child first picks the row with the different one, then the picture in that row (a wrong row is a mistake, the right row is not a try). Follow the Fish: the fish can be chosen only once they stop, so scanning works; after 2 mistakes the right fish left glow again, after 4 the others fade; calm screen or reduced motion: the fish jump instead of swimming. Card Pairs: a mismatch is a mistake only when the partner had been seen; after 4 flips with no pair one pair pulses for 2 s. Shopping List: Summit is 8 things heard once, no replay, picked after 20 s of swimming fish (no countdown). Back Again (n-back): Yes / No with no clock, 1-back to 3-back, from Tree 3 also "same place?" on a 3×3 grid. Who Ordered What: 2 to 8 pairs. Every step of the 7 games fits a 390×844 phone and a 1366×657 laptop without scrolling, no target under 60 px (Edge); each was played to its end with taps, and a switch press chooses in every one. uz texts drafted 8 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B85` New games 8–15: Flexibility and Reasoning (6.3, 6.4)
  - Done when: as B84 for these 8 games; `pipes` and `logic_houses` generators prove a solution (exactly one for `logic_houses`)
  - Needs: B84
  - Note (10 Nov 2026): generators in `lib/games/flexibility.ts` and `reasoning.ts` (200+ rounds per step in `games.test.ts`), players in `skillFlex.tsx` and `skillReason.tsx`. Step tables (Seed 1 … Summit 3): Switch It [cards, rule change every k cards (0 = at random), rule said aloud, boxes] 8,6,said,2 · 10,5,said,2 · 12,4,said,2 · 12,4,2 · 12,3,2 · 12,3,3 · 12,2,2 · 12,2,3 · 14,random,2 · 12,random,3 · 14,random,3 · 16,random,3. Opposite Day: pictures 2 · pictures 3 · shapes 2 · mixed 3 · mixed 4 · near misses 3 · near misses 4, 5, 6 · colour words in another ink 3, 4, 6. Secret Rule [rules, change after k right cards, cards]: 2,10,12 · 2,8,12 · 2,6,12 · 3,8,12 · 3,6,12 · 3,5,15 · 3,4,12 · 4,6,12 · 4,6,16 · 4,5,16 · 4,4,16 · 4,4,20. What Comes Next: AB colour 2 · AB shape 2 · AB both 3 · AAB 3 · ABC 3 · grows 4 · turns 4 · 3×3 grid 1 rule 4 · grid 2 rules 4 · grid 2 rules 4, 5, 6 options. Balance Scale: one scale heavy · light · 2 scales heaviest · lightest · shuffled · circles for a square level 1 · 3 scales heaviest · lightest shuffled · circles level 1 with 4 options · 3 scales shuffled · circles level 2 · circles level 3 with 5 options. Water Pipes [cols×rows, flowers]: 3×1 · 4×2 · 3×3 · 4×3 · 4×4 · 5×4 · 5×5 · 6×5 · 6×6 · 6×6 two · 7×6 two · 7×7 two. Who Lives Where [houses, clues, of them "lives in house n"]: 2,1,1 · 3,2,1 · 3,2,0 · 4,3,1 · 4,3,0 · 4,4,1 · 4,4,0 · 5,4,2 · 5,5,1 · 5,5,0 · 5,6,1 · 5,6,0. Shadow Match [options, wrong ones, turn]: 2 any none · 3 any none · 3 any same · 3 look-alike same · 4 any other · 4 look-alike other · 3 mirror same · 4 mirror same · 4 mirror other · 4, 5, 6 mirror other and flipped. Opposite Day's Summit steps carry `needs: {area: literacy, tier: 3}` (both skill copies: `needsMet` / `open_skill_steps`, `games.json` rows `needs_area`, `needs_tier`), so colour words come only once Language tier 3 is open. Secret Rule: a wrong card only slides back (`ChoiceSpec.quietMiss`), the rule is never said. Water Pipes: the generator lays a working path first, then turns at least half its pieces; `answers` proves the solution waters every flower and the start does not; a piece is "right" when it matches the solution; after 2 wrong turns a wrong piece pulses; on a phone the board shows the columns that fit at 60 px with "Look left / right". Who Lives Where: a solver over every order keeps only clue sets with exactly one answer. Shadow Match uses two new chiral shapes (zigzag, boot). Every step fits a 390×844 phone and a 1366×657 laptop without scrolling, no target under 60 px (Edge); each game was played to its end with taps (Water Pipes by a script that turns the pieces it reads), and a switch press chooses in every one. uz texts drafted 8 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B86` New games 16–22: Math and Language (6.5, 6.6)
  - Done when: as B84 for these 7 games; each language has its own word lists and texts in the amounts in 6.6
  - Needs: B85
  - Note (12 Nov 2026): generators in `lib/games/math.ts` and `language.ts` (200+ rounds per step in `games.test.ts`), players in `skillMath.tsx` and `skillLang.tsx`. Step tables (Seed 1 … Summit 3): More or Less [dots per group, how many more, extras] 1–5 by 3–4 more · 1–6 by 2–3 · 1–8 by 2–3 more or fewer · 3–10 by 2 · 4–12 by 2–3 mixed sizes · 5–12 by 1–2 · 6–15 by 2 mixed · 8–16 by 2–3 covered after 3 s · 8–16 by 1–2 mixed, 3 s · 10–18 by 2 mixed, 2 s · 12–20 by 2 mixed, 2 s · 16–20 by 1–2 mixed, 2 s (mixed: the smaller group has the bigger dots; covered: clouds slide over the dots, no countdown). Number Line Jump [line, marks every, numbers every, places offered]: 0–10,1,5,5 · 0–10,1,ends,5 · 0–20,1,5,5 · 0–20,1,10,5 · 0–50,5,25,4 · 0–50,5,ends,5 · 0–100,10,50,5 · 0–100,10,ends,5 · 0–100,5,50,4 · 0–1000,100,500,5 · 0–1000,50,ends,4 · 0–3 in quarters (½, ¼, ¾), whole numbers labelled, 4. Bazaar Shop: one note among 2 (to 5 000) · 3 (to 10 000) · 4 (to 20 000) · pay with 2 of 4 notes · 2 of 5 · 3 of 5 (to 20 000) · 3 of 6 (to 50 000) · change from 10 000 among 3 · 4 of 7 (to 100 000) · change from 20 000, prices to 500, among 4 · 5 of 8 · change from 50 000, prices to 500, among 4. A wallet holds one of each note, and each note is worth more than all smaller ones together, so a price is paid only one way (`payWays`). Notes are plain coloured cards with the number; the 500 is a round coin. Missing Number: a + ? = c to 5 with apples, 2 options · same, 3 · to 10 with apples · to 10 · a − ? = c to 10, 4 · + or − to 20 · + or − to 100 · a × ? = c (tables to 5) · × or ÷ (tables to 10) · a + b − ? = c to 50 · a × ? + b = c · a × ? − b = c (to 12 × 9, e.g. 12 × ? − 7 = 29); `holds` tries every option in the sum. Rhyme Time: rhyme among 2 · 3 · 3 starting alike · 4 · 4 alike · 5 alike · 6 · 6 alike · take a sound away among 2 · 3 · 4 · 4 with the wrong ones rhyming with the answer. Word Builder [letters, picture, extra keys]: 3,picture,0 · 3,picture,2 · 3–4,picture,2 · 4,picture,2 · 4–5,picture,3 · 5,picture,3 · 5–6,picture,4 · 5–6,heard,2 · 6,heard,3 · 6–7,heard,2 · 6–7,heard,4 · 7,heard,0 (keys are the word's letters, mixed up, from `reducedKeys`; words are the picture words of `vocab.ts`). Do What I Say: "Show me the cat" among 2 · 3 · 4 · colour and shape among 3 · 4 · size, colour and shape among 4 · a two-sentence text (heard and seen) among 3 · 4 · read alone (only the question is said) · a 3–4-sentence text among 3 · 4 · read alone. Word lists per language (`content/words.ts`, never translated): rhyme families give en 57, ru 43, uz 35 pairs; sounds taken away en 8, ru 7, uz 5. Texts (`content/sayTexts.ts`): Seed and Sprout sentences are built from the picture and shape words (64 and 25 per language), Tree 20 texts of two sentences, Summit 20 texts of three or four, each in en, ru, uz with a question and four pictures. Russian says "Где …?" so nouns stay in their dictionary form, with the adjectives agreeing (`showShape`). Fixed on the way: `reducedKeys` could loop forever when the number of unused keys was a multiple of 7 (test added). The uz rhyme example tosh / bosh is left out: no emoji ≤ 12 shows a stone. Every step fits a 390×844 phone and a 1366×657 laptop without scrolling, no target under 60 px (Edge, in en; the language and money games also in ru and uz); each game was played to its end with taps, and a switch press chooses in every one. uz texts drafted 8 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B87` Speed (section 7)
  - Done when: `speed_open` works with cases; the 3 Speed games score by time window and show no timer or failure; a child with dwell or switch input never sees Speed
  - Needs: B86
  - Note (12 Nov 2026): `speedOpen` / `speed_open`, `speedWindow` / `speed_window` and `speedCorrect` / `speed_correct` in both skill copies, with `speed_open`, `speed_window` and `speed_correct` rows in `skill_cases.json`. Speed opens only with access settings from the play check (touch, no repeat guard, may let go) and under 10% access events among the latest 30 tries (so 3 of 30 closes it); no play check yet = no Speed. Closed, Speed is in no slot of `GET /children/{id}/games`, not in the Skill games tab, and child mode refuses it like a sleeping tier; its θ is kept and it shows again once open. Windows (ms), each tier's first step at the spec's number and the steps between spread evenly towards the next tier: Seed 3000 · 2667 · 2333, Sprout 2000 · 1767 · 1533, Tree 1300 · 1133 · 967, Summit 800 · 800 · 800 (Summit never goes faster than 800). A Speed try counts as right only when the answer is right and its `responseMs` is within the window (server `_move_skills` and the mock's `saveTries`); Speed tries move only the speed θ, access events still never count. The games (`lib/games/speed.ts`, players in `skillSpeed.tsx`, `input_modes: ["touch"]`): one item at a time waits the window, then gently floats away and the next one comes; a right answer grows and fades. No clock, countdown or bar, no hints, no red, no X, no sound for a miss (no praise per item either: at this pace it would talk over the game); a "Let's go!" screen first, so nothing moves while the instruction is said. Step tables (Seed 1 … Summit 3): Quick Snap [cards, looks, how alike]: 8,2 very different (shape and colour) · 10,2 different · 10,3 different · 10,3 shapes of one colour · 12,4 shapes · 12,3 colours of one shape · 12,4 colours · 12,2 shapes that look alike · 12,3 alike · 12,3 one shape lighter or darker · 12,2 one shape turned · 12,4 turned (about half the cards match the one before; the first is only looked at). Tap the Star [items, share of moons, look]: 8, only stars · 10, only stars · 10, 20% moons (blue moon, yellow star) · 10, 30% · 12, 30% · 12, 30%, moon the same yellow · 12, 40%, same yellow · 12, 30%, moons like stars (same yellow, lighter or darker, small or big, a little turned) · 14, 40%, like stars · 14, 40% · 16, 40% · 18, 50% (a moon left alone counts as right, its time = the window; a star left alone floats away; the first item is always a star; never twice in the same place). Fast Sort [items, boxes]: 8 pictures, animals / transport · 10, fruits / toys · 10, animals / transport / clothes · 12, fruits / toys / transport · 12 shapes by colour, red / blue · 12, green / yellow / blue · 12 pictures, fruits / vegetables · 12, fruits / vegetables / nature · 12 shapes, blue / purple / green · 12 pictures, fruits / vegetables / nature / animals · 14 shapes, red / orange / pink / yellow · 16, red / orange / pink / purple. The "can do" sentence of every step names its window ("each within 0.8 s"). Every step fits a 390×844 phone and a 1366×657 laptop without scrolling, no target under 60 px; every step was played to its end tapping, Seed 1 and Summit 3 also with no taps at all (items float away, the game still ends), a few also in ru and uz; the tab shows Speed only for steady touch (checked: no play check, dwell, touch, touch with 3 access events). Live mode: the server leaves Speed out of today's games when closed; the website's Skill games tab in live mode still reads no access settings or tries, so it keeps Speed hidden until it reads the server's progress answer (B89, like the tiers). uz text drafted 8 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B88` New games in the plan (plan engine)
  - Done when: in `apps/api/app/modules/plans/engine.py` and `apps/web/src/lib/roadmap.ts`, each new non-Speed kind is added at the **end** of the `GOAL_GAMES` lists of its area (`memory`, `attention`, `literacy`, `numeracy`; reasoning kinds go to `understand`, math kinds also to `school`); Speed kinds are in no goal; `ENGINE_VERSION` is bumped; `roadmap_cases.json` is rebuilt and every changed case is checked by hand for safety (rule 2)
  - Needs: B87
  - Note (12 Nov 2026): `ENGINE_VERSION` py-1 → py-2. Added at the end of each list, old games keep their place: memory + card_pairs, shopping_list, n_back, pairs_recall · attention + odd_one_out, track_fish, which_way · literacy + rhyme, word_builder, do_what_i_say · numeracy + more_less, number_line, bazaar, missing_number · understand + next_pattern, balance, pipes, logic_houses, shadow_match · school + more_less, number_line, bazaar, missing_number. The flexibility games (switch_sort, opposite, secret_rule) have no goal of their own and the spec names none for them: they also go to `understand`, after the reasoning games (where Sort, an older flexibility game, already is). quick_snap, tap_star and fast_sort are in no goal. Plan games are display only (name and minutes); the new kinds' names come from the Skill games tab's names (`messages/planGames.ts`), so the parent's Today, the plan tab and the therapist's reasons show them in en, ru, uz. The AI planner's fixed game set grows with the lists. Safety check (rule 2): every one of the 286 roadmap cases was built before and after — exercises, their levels, dates, the exercises-allowed flag, the exercise reasons and the game minutes per day are the same in all 286; only the games changed, in 3 cases (goals communicate + eat + school; memory + attention + literacy; numeracy), each now rotating through more games of its own goals, never a Speed game. Fixed on the way: the "every safety combination" roadmap test gets 30 s (it timed out at 5 s on a busy machine)
- [x] **Bekzod** — `B89` Progress panel (section 8)
  - Done when: levels 1–100 and the 8-week history show for parents and therapists; the child sees trees that never shrink and no numbers; areas with under 10 tries say "Not enough games yet"; no comparison anywhere; works in mock and live mode
  - Needs: B88
  - Note (13 Nov 2026): migration 0043 (`skill_snapshot`, one row per child, area and Monday, Tashkent time). `skillLevel` / `skill_level` (θ −3 … 4.5 → 1 … 100; Python rounds halves up like the website), `shownLevel` (null under 10 clean tries), `weekStart`, `topStep`, `history`, `snapshotAt` and `bestLevel` in both skill copies, with `skill_level`, `week_start`, `top_step` and `history` rows in `skill_cases.json`. After each batch of tries the server (`_write_snapshots` in `play/router.py`) and the mock's `saveTries` write this week's row of every area the batch moved: θ, clean tries so far, and "can do now" = the hardest skill-game step with at least 3 right clean tries in the last 14 days (Speed right only within its window; same step in two games: more right tries, then the game id). New addresses in `play/progress.py`: `GET /children/{id}/progress` (family) and `GET /therapist/children/{id}/progress` (a therapist the child is shared with; adds tries and access events of the last 4 weeks). Each gives the shown areas (access never, Speed only while open) with the level now (from the same θ as the plan, null = "Not enough games yet"), the highest level ever (for the trees), the 8 weeks up to this one (a week without games carries the last snapshot forward; null before the first or under 10 tries), the step now and 4 weeks ago, and the open tier. Parents: the cards are at the top of the Progress tab (`features/parent/SkillProgress.tsx`): area, big level, a plain SVG line of 8 weeks, "Now: … 4 weeks ago: …" (only "Now" when the same; no sentence while there are under 10 tries), the not-a-diagnosis line, and — without Pro — a `ProLock` saying the harder tiers come with Pro (the B83 promise). Therapists: the same cards on the child page with tries, access events as "3 of 40" (a count, never a percentage) and the highest open tier. Child: a third tab beside the map and the skill games, "My trees" (`features/play/Trees.tsx`): branches = the highest level ÷ 10, so a tree never shrinks; under 10 clean tries it is a seed (the spec says "no tries"; with under 10 there is no level to grow from yet). New branches grow in (motion, off with reduced motion); the line "You got better at {area}!" is shown and said once per device (the last trees seen are kept in this browser). The three map tabs sit in one row on a 390 px phone. Live mode: the parent pages and the therapist page read the progress addresses; `sel.tiers` and `sel.speedOpen` take the open tiers and Speed from them, so the live Skill games tab now shows the real tiers and Speed (the B83 and B87 promises) on a parent's device. A class device in child mode has no adult signed in and the new server has no child-token progress address yet, so there it still shows Seed only and seeds for the trees. The demo seeds about six weeks of Ali's skill history (Math under 10 tries), `DB_VERSION` 21, so the demo shows the panel at once. Checked in Edge at 390×844 and 1366×657 in en, ru and uz: no horizontal scroll, no "%" in any card, no digit on the child's trees screen, no target under 60 px, the "got better" line once and not on the next visit. uz text drafted 8 Nov 2026 — native-speaker check (B44)

### Localize MVP and games for parents (13 Nov 2026)

*The founders' "Localize MVP" task: the part a local parent meets first (home page, sign-up, add a child, the first
questionnaire section, the assistant) fits their language and habits. Found by reading the code on 13 Nov 2026; the
questions only the founders can answer are in "Tasks for Founders" (13 Nov 2026). B96 is Bekzod's request of the same
day. Order: B90 to B96.*

- [x] **Bekzod** — `B90` The assistant's first screen is about the home plan
  - Done when: the subtitle, the greeting and the three suggested questions are about today's task, the exercises and the games, in en, ru, uz; nothing says "learning" or "keys"
  - Needs: —
  - Note (13 Nov 2026): before → after (en). Subtitle: "Ask about progress and get ideas for playing together at home." → "Ask about today's task, the exercises and the games in your child's plan." Greeting: "Hi! Ask me anything about your child's learning." → "Hello! Ask me about today's task, an exercise or a game in your child's plan." Questions: "How is my child doing this week?" / "What can we practise at home?" / "Why did the keys get bigger?" → "What do we do today?" / "How do I fit the tasks into our day?" / "My child is tired today. What should we do?" uz and ru text drafted 13 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B91` Emergency and safety words the way people type them
  - Done when: Uzbek words without the apostrophe ("qattiq ogri"), Uzbek Cyrillic without its special letters and Russian in Latin letters ("sudorogi") get the 103 answer; the website's copy of the list is the server's; calm questions still pass
  - Needs: —
  - Note (13 Nov 2026): `emergency.json` (both copies). Before: "qattiq ogri", "xushidan ketdi", "каттик огрияпти", "u rebenka sudorogi" and "on ne dishit" went to the AI as normal questions. After: each gets "Call 103 now". The apostrophe is optional, k may stand for q and x for h, Cyrillic қ ғ ў ҳ may be к г у х, and 13 Russian words are also listed in Latin letters. "ne dish" needs a word start, so "one dish" stays calm. "Epilepsy" in Latin letters is left out: in English it is a calm word. The neck restriction's Uzbek words also take the missing apostrophe (`safety.py`)
- [x] **Bekzod** — `B92` The child's name never reaches the AI, in any form
  - Done when: the name with Uzbek and Russian endings ("Alining", "Алига", "Али") and typed in the other alphabet is replaced before anything is sent; a test proves it
  - Needs: —
  - Note (13 Nov 2026): `name_pattern` in `assistant/safety.py`. Before: only the exact name was replaced, so "Alining", "Алига" and "Мадины" went to the AI service. After: the name is found in Latin and Cyrillic letters (a letter table each way, with the usual variants: q / к / қ, h / х / ҳ, oʻ / о / у / ў, o / а), with the Uzbek endings (-jon, -xon, -m, -ning, -ni, -ga, -da, -dan …) and the Russian case endings (Мадины, Мадине, Мадину, Мадиной; Тимура, Тимуру, Тимуром). It can match too much (the name "Alim" for Ali), never too little on the forms in the tests; a spelling with another vowel ("Темур" for Тимур) is not found
- [x] **Bekzod** — `B93` The assistant answers in the language of the question
  - Done when: a Russian question on the Uzbek screen gets a Russian answer and the other way round; a mixed question gets the language most of it is in; a question with no clear language keeps the screen's language; Uzbek in Cyrillic is answered in Uzbek Latin until the founders decide; the demo does the same
  - Needs: —
  - Note (13 Nov 2026): `answer_lang` in `assistant/safety.py` and `answerLang` in the website's `content/answerLang.ts`, from one word list (`languages.json`, both copies, checked by a test). Before: the answer came in the screen's language, so "Сколько минут нужно играть?" on the Uzbek screen was answered in Uzbek. After: each word of the question counts for one language (Uzbek and Russian words in either alphabet, English), the most words win, and the screen's language is kept on a tie or when no word tells. The fixed answers (103, the safe answer, the month's limit, "no source") and the exercise names told to the AI follow the same language, and the saved message keeps it. Unchanged address: `POST /children/{id}/assistant/messages` still takes `{text, lang}`; `lang` is now the screen's language, used only as the fallback. Uzbek in Cyrillic is answered in Uzbek Latin ("Tasks for Founders", F4)
- [x] **Bekzod** — `B94` The demo assistant fits the product and says it is a demo
  - Done when: in demo mode the answer names today's exercises and games from the child's plan, and the chat says plainly that the real assistant is not connected here
  - Needs: B90
  - Note (13 Nov 2026): before, the demo answered every question with "This week your child played about 68 minutes in total. Strongest area right now: Letters. Good to practise together: Animals…" (the old product's levels). After: "Today's plan: <exercises>; <games with minutes>." and one line on how to do an exercise, or "There is no plan yet…", a rest day, or no task today (Free: the first week only, as on Today); the "not medical advice" line is added for a medical word, as before. Above the chat, in demo mode only: "Demo: the real assistant is not connected on this site. The answers here are a short example made from the plan." The therapist's chat on the child page shows the parent's greeting and questions ("your child's plan"), as it did before. uz and ru text drafted 13 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B95` Leftover text from the old product on the parent's first screens
  - Done when: the parent home page no longer says "pick a nickname and avatar" or "teachers", in en, ru, uz; every changed text is listed with before and after in the task note
  - Needs: —
  - Note (13 Nov 2026): before → after (en; ru and uz the same way). The first card a new parent sees: "It takes a minute: agree to how we keep data safe, pick a nickname and a friendly avatar — and you're ready to play." → "Answer the questions about your child and FlexiKeys builds a 4-week plan of exercises and games. You can save and finish later." Side card: "Suggestions from teachers and specialists" → "Suggestions from your specialists"; "From your child's teacher or therapist." → "From your child's therapist." (Russian says «специалист», as everywhere.) Only the parent home page was read for this task. Still old, left for their own tasks: the child card's "learns {language}" and "Level {n}" lines (the 16 worlds), the Reports summary (B98), the Privacy and Terms pages (B57). uz and ru text drafted 13 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B96` Parents see the games right away, and the games chosen for their child
  - Done when: the parent menu has "Games"; "All games" lists every skill game by area and each can be tried with no child added; "For your child" shows the games of the child's plan (today's first), or says what is needed when there is no child or no plan; a try from this page saves nothing; without Pro a parent tries the Seed steps
  - Needs: —
  - Note (13 Nov 2026): Bekzod's request. New page `/parent/games`, second in the parent menu, and a "See the games" button on the first card of a parent with no child. "All games": the 37 skill games under their 7 areas, each with its name, the first and the last step's "can do" sentence and "Try"; Speed has the line "Speed games open only for a child with a steady touch". "For your child" (`#child`): the games of the child's plan from `planGames` (`features/parent/games.ts`, tested): today's first with their minutes, then the rest, each kind once, on Free only the first week's; "Play with {name}" starts child mode; a child picker when there are several; with no child "Add a child", with no plan the way back to the questions. "Try" opens the skill-games demo player (`/demo/games?game=<kind>&from=parent`), which now has a Back button and, for a parent without Pro, only the Seed steps; in the live app that page was for admins only and now lets parents in too (a parent there always gets the parent view). Nothing a try does is saved: the player has no child. The games of the 16 worlds that are in a plan but are not skill games (Tracing, Colouring, Connect the dots, Follow the path, Build a sentence) are listed without "Try". The demo parent is on Pro, so the demo shows all 12 steps. Checked in Edge at 390×844 and 1366×768 in en: no horizontal scroll, the player's top row fits a phone. `e2e/games.e2e.ts`; `/parent/games` is in the accessibility check. uz and ru text drafted 13 Nov 2026 — native-speaker check (B44)
- [ ] **Bekzod** — `B97` A "What I can do / What I cannot do" box in the assistant
  - Done when: a parent sees both lists before the first question, in en, ru, uz
  - Needs: the founders' approval of the wording ("Tasks for Founders", F5)
- [ ] **Bekzod** — `B98` The weekly report's summary still describes the old product: "Strongest area right now: Letters. Good to practise together: Animals. Try naming these things…" (`ai.parent.*` in `parent/reports/page.tsx`; found during B94, 13 Nov 2026)
  - Done when: the summary on the Reports page is made from the plan and the skill levels (tasks done this week, the area that moved), in en, ru, uz, and the `ai.parent.*` texts are gone
  - Needs: —

### Warm Hills and Cloudy (15 Nov 2026)

*Bekzod's "FlexiKeys — Warm Hills design, Cloudy, quick start, Cloudy games and exercise slots" (15 Nov 2026):
`docs/warm-hills-cloudy-spec-2026-11-15.md`, from the one-page demo he approved (`docs/demo-2026-11-15/`). The demo
shows how things look and move; the spec says what to build, and wins where they disagree. Order: B99 to B106
(B104–B106 in any order after their needs).*

- [x] **Bekzod** — `B99` Warm Hills tokens, shapes and the colour setting (spec 2.1, 2.2)
  - Done when: the four schemes exist as tokens; Warm Hills is the default; the swatches in Account switch the scheme and it is remembered on the device; cards, buttons, tiles and inputs have the outline and the key-style button; contrast numbers are in the note; dark mode still works
  - Needs: —
  - Note (15 Nov 2026): the scheme is the spec's tokens (`--sky`, `--paper`, `--ink` … in `globals.css`), Warm Hills on `:root` and Sky, Mint, Lilac under `data-pal`; the old `--fk-*` names the components use are mapped onto them, so every screen follows the scheme. `lib/scheme.ts` keeps the choice on the device (`fk-pal`, try/catch, a small script sets it before the first paint); the four swatches are in Account ("Colours"). Shapes: `Card`, the main and second `Button`, inputs, the game frame and the option tiles have the 1.5 px outline in `--edge`; cards are 24 px round, tiles 18, inputs 16; the main button is the key (gradient, 4 px lower edge, 3 px down when pressed). Headings use Fredoka through `next/font` (it has no Cyrillic, so Russian headings fall back to Nunito). Measured contrast (`lib/contrast.test.ts`, all four schemes; text on the page / on a card): Warm Hills text 11.1 / 11.8, soft text 5.1 / 5.5, button text 6.9 (top) to 5.0 (bottom), link 5.1; Sky 12.6 / 13.8, 5.6 / 6.1, button 4.5 to 5.4, link 6.2; Mint 11.1 / 12.0, 5.3 / 5.8, button 8.0 to 6.4, link 5.6; Lilac 12.7 / 14.2, 5.4 / 6.1, button 4.7 to 5.6, link 6.2. Three things differ from the demo so the 4.5:1 rule holds: the top of the button gradient is darker in Sky (`#5670D0`, the demo's `#6C86DE` gave white text 3.4) and Lilac (`#8061CE`, was 3.2); the accent used as text is `--link` (Warm Hills `#A84C16`, Mint `#1B6E5C`; `--accent-text` gave 4.46 on the page and 4.1 on the pale menu background); success used as text or under white is `--leaf-deep` (Warm Hills `#3F6E33`, the others `#267870`; white on `--leaf` gave 4.0). Dark mode: the repo has none (no `dark` style or `prefers-color-scheme` anywhere), so there was nothing to keep and no dark values were invented. Not changed here: the pastel chip colours and the marketing pages' own hard-coded colours
- [x] **Bekzod** — `B100` First screen and simpler navigation (spec 2.3, 2.4, 3)
  - Done when: a parent with no child sees the new first screen with scenery; the sidebar shows four main entries and "More"; no page is lost; tilt, shine and slide effects work and are off with reduced motion
  - Needs: B99
  - Note (15 Nov 2026): a parent with no child sees `features/parent/FirstScreen.tsx` in place of "Let's add your first child": the heading (no number of questions in it), the text, "Start, 2 minutes" (`/parent/children/new?quick=1`, the quick start of B103; until then the usual questionnaire opens), "Play with Cloudy" (the games demo, B104), the four numbered chips and the scenery card with the floating F and K keys. The scenery (`components/Scenery.tsx`, CSS only, drawn as in the demo, `aria-hidden`) is also the foot of every parent page; it is not on child screens. Menu: Overview, Games, Exercises, Plan, then a divider and "More". "Plan" is a new page `/parent/plan` that shows each child's plan (the existing `PlanTab`) with the way to the child page and its tabs, and stays lit on the child pages; "Exercises" is the new page `/parent/exercises` with its heading (the slots are B106). On a laptop "More" is a button that opens Reports, Find help, Home Kit, Assistant, Subscription and Account in the side panel (open by itself on those pages); on a phone the bottom bar is the four entries plus "More", which leads to `/parent/more`, a page listing the six. No page was removed and every old address works. Effects (`PageFx`): cards with `fk-tilt` (child cards on Overview, the More cards) lean up to 8° toward the mouse with a light spot, mouse only; the main button has the moving shine on hover; questionnaire questions slide in from the right (0.35 s); game tiles already pop in (B81). All are off with reduced motion (the tilt is not started, the rest fall under the existing reduced-motion rule). Checked in Edge at 1366×768 (en) and 390×844 (uz). `e2e/help.e2e.ts` opens "More" first. uz and ru text drafted 15 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B101` Cloudy component (spec 5.1)
  - Done when: one component draws the six forms and four faces, changes form with sparkles, takes its colours from the scheme and repaints on a scheme change; a test page shows every form in every scheme
  - Needs: B99
  - Note (15 Nov 2026): `components/Cloudy.tsx`: `<Cloudy size form face walk />` draws cloud, bunny, cat, fox, bear (the same 12 puffs moved; the demo's `FORMS` numbers) and the tiger (a full drawing: the puffs shrink into a ball and the tiger pops out), with the faces happy, surprised (`wow`), wink and laugh; `<CloudShape />` is the outlined cloud. Drawn forms go through `DRAWN` / `DRAWN_FORMS`, so a dragon is one more entry there (Q16); no dragon is drawn. A change of form takes 0.9 s and throws nine sparkles in `--sun` (none with reduced motion). Colours: the demo's `tones()` table as CSS mixes of the scheme's tokens (cloud white with `--sky-deep`, bunny white with the accent, cat `--sky-deep`, fox `--accent`, bear `--hill2`, tiger `--accent-text`), so a form repaints by itself when the scheme changes, with no script. The demo's fixed pinks and cream (inner ears, cheeks, nose, muzzle) are also taken from the scheme (accent mixed with white, `--paper`), so no form shows a colour from outside it. Everything is drawn in code; no image file. Test page: `/demo/cloudy` shows every form in each of the four schemes, the four faces, and a button that changes the form (open in mock and live mode, nothing is saved). The scheme blocks in `globals.css` are now `[data-pal="…"]` (not only on `<html>`), which is how the test page shows four schemes at once. Fixed on the way: the B99 card shadow was written `rgb(150, 90, 30 / …)`, which browsers drop, so cards had no shadow; it is `rgba(…)` now
- [x] **Bekzod** — `B102` Cloudy on the parent pages, the switch and the tour (spec 5.2, 5.3, 5.4)
  - Done when: clouds drift and Cloudy does all six actions; he never blocks a click; he is absent from child play screens and still on the questionnaire; "Cloudy moves: Off" parks him and pressing him still changes form and face; the tour runs its 4 steps and can be stopped; reduced motion starts Off; the frame cost is in the note
  - Needs: B101
  - Note (15 Nov 2026): `features/parent/CloudyRoam.tsx`, mounted in the parent layout only (so never on `/play`, the demo player or sign-in). Five outlined clouds drift right, fixed to the screen, behind the cards; Cloudy rides one and about every 5 s hops and changes form, hides behind his cloud and peeks, flies to a visible main button and sits on it (the button squashes), makes his cloud rain, pops it, or blows it away (the demo's weights); he is surprised when the mouse comes within 70 px, sits on a main button the mouse rests on (at most once in 5 s), and leaves a trail of dots when he flies fast. Pressing him changes form and face with a jump and the box says "Now I am a fox." He has `pointer-events: none`, his press is found by position, and a 120 s watch found him on top of a pointer 0 times. On the questionnaire he sits still in the corner with no clouds; on the payment page (Subscription) he is not drawn. Switch "Cloudy moves: On / Off" in the header and in Account, kept on the device (`fk-anim`): Off parks him bottom-right as a cloud (above the feedback button), the clouds keep drifting, a press still changes form and face. With reduced motion the switch starts Off and the clouds do not drift. Tour: offered once per device (`fk-tour`), 4 steps, each goes to its page (Overview, Plan, Games, Exercises), puts the dashed ring on the place and changes his form; Next, Stop the tour, Escape; started again from pressing Cloudy or from Account ("Show me around", the keyboard way). The tour text is a polite live region; Cloudy and the clouds are `aria-hidden`. Frame cost (Edge, 1366×768, CPU slowed 4× to stand for a mid phone): 1.7 ms a frame on average, 0.13 ms without the slowdown; only `transform` is set, with no React render per frame, and the loop stops while the tab is hidden. Not done: the two-minute watch in all four schemes and three languages at phone width (checked: Warm Hills, English, 1366×768 and a 390×844 phone with reduced motion). uz and ru text drafted 15 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B103` Quick start (spec 4)
  - Done when: quick mode shows at most 22 questions for personas M, W and S (test); a plan is built right after; the safety cases pass and are listed for the physio; the "more exact" card opens the full questionnaire with answers filled in; finishing it clears `quick`; old children are unchanged; works in mock and live mode
  - Needs: B100
  - Note (16 Nov 2026): Quick start (spec 4). "Start, 2 minutes" (`/parent/children/new?quick=1`) opens `features/intake/QuickStart.tsx`: one question per screen, the six Quick check rows on one screen, short dashes for progress, Back and Next, "Save and finish later", and the health consent screen before the first health question. Which questions: `quick: true` in `questionnaire.json` (both copies) and `quickVisible` / `quick_visible` (website and server, the same rule, proved by `questionnaire_cases.json`): the quick questions the full questionnaire would ask this child, the safety ones always, then J9, C6, D7, C3 while there is room under 22 (goals first; C3 is dropped first, then D7, then C6). The room questions come last, so the room is known when they come; this is the one change to the order of spec 4.1. Height and weight are not asked; the plan works without them (test). Safety questions kept (each feeds a rule in `questionnaireBridge` / `bridge.py`): B1 diagnosis (autism only holds exercises, module restrictions), B6 seizures, B7 heart and shunt, B8 surgery, CP3 Botox (CP), DS2 heart (Down syndrome), C10 the movement picture (CP; it decides on standing and walking exercises), C12 a lost skill, E3 and E4 pain and where, E7 and E7_where broken bones and where, E13 devices under the skin. Not asked, because no answer already gives the cautious rule: E10 choking (the mouth exercises stay out), DD4 one side weaker, DS1 neck bones, B8_date and CP3_date (no date counts as recent, so a surgery or Botox holds all exercises; B8_type and CP3_muscles then change nothing). E6_now (a wound now) feeds no rule yet. Counts (test): M 20, W 19, S 22 (S, with CP and pain, gets C10 and has no room for C6, D7 and the goals: the plan starts with the default goals hands, sit, communicate). Above 22 only with CP, pain and a broken bone: 23, with Down syndrome too 24, as spec 4.1 says safety wins. Plan: the last Next builds it at once from `effectiveAnswers` ("A little" and "A lot" areas stay empty, never typical) and marks it quick; the round stays open. Server: migration `0044` adds `plans.quick` (nullable, old plans untouched); `POST /children/{id}/intake/{n}/finish?quick=true` checks only the quick questions (422 round_incomplete with `missing`, 409 quick_not_offered for a P1-P41 round, 403 without the health consent), builds the plan with `quick` and leaves the round open; `PlanOut.quick` and the therapist's `PlanReasons.quick`; a therapist's change (T2, T5-T8) rebuilds a quick plan from its round and keeps it quick (it did nothing before a finished round). Mock database: the same (`finishIntake(child, round, quick)`, `sel.planRound`). Safety proof, `lib/quickPlan.test.ts`: for five sample children, every single answer to every question the quick start did not ask (each option, Not sure, a recent and an old date, and one answer to a follow-up it opens) is tried; none may forbid an exercise of the quick plan (restriction, body area, hold). Movement level, age and tool are a fit, not a ban. Games have no safety rule. This test found that for CP the movement picture C10 beats "how the child walks" (a walking child whose parent picks the wheelchair picture must not get walking exercises), so C10 became a safety question. The five plans are in `roadmap_cases.json` (291 cases; the server builds the same ones). For the physio to check by hand: M (20 questions; restrictions high_intensity, jumping, leg_balance, mouth_face, neck_flexion, prone, single_leg_weight): emotion_cards. W (19): blow_bubbles, emotion_cards. S (22; also standing, walking; pain in the left leg): ball_roll_seated, finger_walk, sit_reach_sides, reach_up_seated, pegboard_big, emotion_cards, putty_squeeze, spoon_scoop. Down syndrome, age 3 (22; standing, walking, neck_flexion, prone): reach_up_seated, seated_leg_lifts, sit_reach_sides. CP, walks (GMFCS I), every area a little (22): bridge, foot_discs_steps, seated_foot_discs, seated_leg_lifts, sit_to_stand. "Make the plan more exact": a card at the top of the plan (`PlanTab`) while the plan is quick, naming the Quick check areas still open (up to three, else the general line); "Answer more" opens the full questionnaire at the first section with a question open, the quick answers filled in; finishing it builds the plan again without `quick`. The "questions again in 3 months" card waits until then. The therapist's plan card shows "Quick plan — full questionnaire not finished". Cloudy parked on a phone (Off, or on the questionnaire) now sits behind the cards, so he never covers an answer. Checked: vitest 716, the new e2e test in `questionnaire.e2e.ts`, the whole quick start in Edge at 1280 and 390 px (en). The server tests that need no database pass; `tests/test_intake_quick.py` needs the database (Docker) and first runs in CI. uz and ru text drafted 16 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B104` Find Cloudy (spec 6.1)
  - Done when: the game plays all 12 steps on `/demo/games` with touch, hold-to-choose, switch and keyboard; rounds pass the one-right-answer test; nothing is timed; texts in en, ru, uz
  - Needs: B101, B82
  - Note (16 Nov 2026): Find Cloudy (spec 6.1), kind `find_cloudy`, area Attention, the first skill game everywhere (`SKILL_GAMES` starts with it; `/demo/games` opens it when no game is named) and larger: a wide sun-coloured card with Cloudy himself on the parent Games page, a taller row in the child's Skill games tab (`CLOUDY_KINDS` in `skillGames.ts`, ready for Grow Cloudy). Rounds: `lib/games/cloudy.ts` (`makeRounds` with the seed, 3 rounds a session at every step; the one-right-answer test plays all 12 steps, 200+ rounds, in en, ru, uz). Player: `features/activities/skillCloudy.tsx`, a sky scene built from the parts `ChoiceEngine` is made of (`Frame`, `Target`, the hint, `answer` telemetry through `usePlay()`), like Follow the Fish, because `ChoiceEngine`'s option cards cannot move. Step table (clouds; what Cloudy does): Seed 1: 3, stays half out the whole time; Seed 2: 4, the same; Seed 3: 5, the same. Sprout 1: 5, peeks out for 1.1 s every 3 s, again and again; Sprout 2: 5, every 5 s; Sprout 3: 6, every 5 s. Tree 1: 6, peeks once, then 3 swaps; Tree 2: 6, 4 swaps; Tree 3: 7, 4 swaps. Summit 1: 7, 5 swaps; Summit 2: 8, 5 swaps; Summit 3: 8, 6 swaps and once a jump to another cloud, in view. From Tree, at least a third of the swaps (at least one) move Cloudy's own cloud, so the child must follow it (test). Tree and Summit have "Show again". The clouds cannot be chosen or scanned while they move; after that nothing is timed (peek mode: the clouds never move, so the child can choose any time). Right cloud: it puffs away, Cloudy turns into a bunny (hops), a fox (dashes across) or a cat (vanishes and comes back somewhere else), one per round, and one sentence names it ("Cloudy is a fox now. Foxes run fast!"). Wrong cloud: it wobbles softly; after 2 the right cloud gets the hint ring, after 4 the others fade. No red, no X, no timer. Reduced motion (and the calm screen): no glide, no wobble, no animal move; the two clouds that swap get a sun ring first and then change places at once, slower (1.4 s a move). On a phone the sky is tall with at most 3 clouds a row, so each cloud stays about 75 px wide at 390 px (Summit 3 checked); every cloud is at least 60 px, as in Follow the Fish. Not added to the plan's game lists (`roadmap.ts` and `engine.py` area lists), so every plan stays the same (`roadmap_cases.json` unchanged); it is in today's skill-game choice like the other skill games. Server: `AREA_OF` has the kind; `games.json` and `skill_cases.json` regenerated, the parity tests pass. Checked: vitest 730, the new e2e test plays three rounds with touch (Summit 3), hold-to-choose, switch scanning and the keyboard (`games.e2e.ts`), Edge screenshots at 1280 and 390 px. uz and ru text drafted 16 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B105` Grow Cloudy (spec 6.2)
  - Done when: as B104 for this game; the four stages end with the tiger; the ending has no sound and is calm with reduced motion; Summit is offered only with Math tier 2 open
  - Needs: B104
  - Note (16 Nov 2026): Grow Cloudy (spec 6.2), kind `grow_cloudy`, area Memory, second in `SKILL_GAMES` and larger, like Find Cloudy. Rounds: `growCloudy` in `lib/games/cloudy.ts`, one round per growth stage, 4 a session (cloud → bunny → fox → bear → tiger, `GROW_FORMS`); the one-right-answer test plays all 12 steps in en, ru, uz. Player: `GrowRound` in `features/activities/skillCloudy.tsx`. Raindrops float above Cloudy (they never fall); a tapped drop flies to him, he gulps it, and a row of small drop marks fills (no number); full, he grows a little bigger and turns into the next animal, with one sentence ("Cloudy grew into a fox!") and Next. Step table (drops per stage; rule): Seed 1: 3, tap any drop; Seed 2: 4; Seed 3: 5. Sprout 1: 3 drops + 3 leaves, tap only the drops (a tapped leaf just floats away, no mistake and no try saved); Sprout 2: 4 + 3; Sprout 3: 4 + 4. Tree 1: 4 drops of different sizes, smallest to biggest; Tree 2: 5; Tree 3: 6. Summit 1: 4 numbered drops, the numbers show for 4 s, then hide, tap in order 1, 2, 3…; Summit 2: 5, 4 s; Summit 3: 5, 3 s. The drops cannot be chosen while the numbers show; after that nothing is timed. Wrong drop: it wobbles softly; after 2 wrong taps Tree gives the right drop the hint ring and Summit shows the numbers again for 1.5 s (each time from then on); after 4 the others fade. Summit steps carry `needs: numeracy tier 2` (test), so the Skill games tab and today's choice offer them only with Math tier 2 open (the B83 rule `needsMet`); `/demo/games` plays every step. Ending after the 4th stage: the tiger leaps, the sky turns to evening with stars, a rainbow fades in, the scene shakes gently for 1 s; no sound effect (the last tap gives no praise sound; the tap click on pressing and the spoken sentence stay, as in every game; the usual chime comes only on the "Well done" screen after Done). Reduced motion and the calm screen: no leap, no shake, no evening, no stars; only the rainbow fades in (a Web Animations opacity fade, so the reduced-motion CSS rule does not make it pop). The rainbow has no red band. Both Cloudy games read reduced motion only once the page runs in the browser, so the first render matches the server's page (it gave a hydration warning before). Phone: a tall sky, 3 places a row, every drop and leaf 60 px or more (Summit 3 checked at 390 px). Not in the plan's game lists, so every plan stays the same (`roadmap_cases.json` unchanged). Server: `AREA_OF` has the kind; `games.json` (with `needs_area`/`needs_tier` on the Summit steps) and `skill_cases.json` regenerated, the parity tests pass. Checked: vitest 744; e2e: four stages with touch (Summit 3), hold-to-choose, switch scanning and the keyboard (`games.e2e.ts`); Edge screenshots of Sprout 1, Tree 3, Summit 3 at 390 px and the reduced-motion ending. uz and ru text drafted 16 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B106` Exercises section with slots (spec 7)
  - Done when: the page shows the seven slots as "Waiting for physio check"; an admin can upload a video and mark an exercise approved; an approved exercise with a video plays; the plan never includes an exercise that is not approved (test); works in mock and live mode
  - Needs: B100
  - Note (16 Nov 2026): `/parent/exercises` (`app/parent/exercises/page.tsx`) shows one card per exercise of the library: a poster with a play mark, the title, the body area and "about 2 min". A card plays only when the video is approved in the page's language (product rule 3); every other card says "Waiting for physio check" and has no button. The child's plan comes first ("In the plan", a child picker when there are several children), then the spec's seven slots in its order, then the rest. Not a separate exercises.json as the spec suggests: the slots are rows of the existing library (`content/exercises.ts`), so the server, the plan engine and the review use them with no second list. "Sit to stand" was already there; the six new rows (reach_toy, open_close_hand, sitting_balance, tummy_time_toy, animal_walks, rolling_side) have no video in any mode (the demo too) and cautious tags (for example "prone" on tummy time and rolling, "standing"/"walking"/"high_intensity"/"leg_balance" and GMFCS 1–2 on animal walks): the physiotherapist must check the tags with each video. No placeholder clips for them (`test_videos_placeholders` still expects 33). Plans did not change (`roadmap_cases` has only the longer library). New `GET /videos` lists which exercises have an approved video and in which languages (no file links); live mode builds the page from it (`shelfFrom` in `lib/live/map.ts`) and asks `GET /videos/{id}?lang=` for a link when a video is played (`api.watchVideo`, mock and live). Admin: `/admin/content` has a new "Exercise videos" card with every exercise and the state of each language, and the upload form (moved to `features/pro/VideoRegister.tsx`, also still on the Video reviewer page). Deviation: the spec asks for an "approved" tick by the admin with the physio's name; product rule 3 and the server let only a physiotherapist's own account approve, so the card links to the Video reviewer page instead. Tests: roadmap test "an exercise enters a plan only when its video is approved in the child's language" (216 plans, three languages, a therapist assigning unapproved exercises); server `test_the_list_names_only_approved_videos`; `e2e/exercises.e2e.ts` (slots wait, plan first, the admin uploads, the physio approves, the parent plays). uz and ru text drafted 16 Nov 2026 — native-speaker check (B44)

### Update 3 part 2 (19 Nov 2026)

*Bekzod's spec `docs/update3-look-colours-spec-2026-11-19.md` (Update 3 tasks 3 and 4) and the demo in
`docs/demo-2026-11-19/`: the demo is the reference for how things look and for every colour value; the spec says what
to build, and wins where they disagree. Order: B107 to B110.*

- [x] **Bekzod** — `B107` Colour tokens for six schemes, and the colour tests (spec 2)
  - Done when: the 11 sets exist with the demo's values; old tokens are gone; the no-raw-colour test and the contrast test pass; Cloudy's face uses `cloudyFace`; nothing looks broken in any set (screenshots of Overview, Plan, a game and the questionnaire in each set, in the task note)
  - Needs: —
  - Note (19 Nov 2026): `lib/theme.ts` is the only file with scheme colours: the demo's `P` copied exactly (a test compares it with the demo), `cloudyFace`, four pale tints mixed from the tokens (`tint`, `tint2`, `accentSoft`, `sunSoft`) and Cloudy's six form tones; the root layout puts all 11 sets on the page as CSS variables on `[data-scheme][data-mode]`. Tailwind names that were hue names became roles (`teal`→`primary`, `sky-soft`→`tint`, `ink-2`→`muted`…); white text on coloured fills became `btn`/`btn-text`. `content/taskColors.ts` holds the task colours (glyphs, colour words, pens, the sort-by-colour frame, banknotes, group dots, water, vision mode); `content/pictureColors.ts` (the only line in `colourAllowList.txt`) holds the rainbow, the toothbrush, Google's logo and the QR code. `lib/noRawColours.test.ts` and `lib/theme.test.ts` (281 contrast checks: the spec's pairs plus text on every tint and Cloudy's face on every form) pass. `lib/appearance.ts` replaces `lib/scheme.ts` (the old `fk-pal` choice is read once). Error text on parent pages is `primary` (accent text), the emergency call button is the inverted `ink` fill. Shop coats and backgrounds are now tones of the scheme. Screenshots: `Desktop\FlexiKeys\Update3_screens\B107` (outside the repo).
- [x] **Bekzod** — `B108` Soft and Sharp styles (spec 3)
  - Done when: `data-style` switches every part in the table; Soft is the default; blur only where allowed; the frame-rate number is in the note; game targets are never blurred
  - Needs: B107
  - Note (19 Nov 2026): `data-style` (Soft by default in the root layout) sets two numbers, `--soft` and `--sharp` (1 or 0), in `globals.css`; the cards (`.fk-card`, `.fk-rim`), main and second buttons (`.fk-btn`, `.fk-btn-2`), tiles, the scenery (hills, sun, trees) and Cloudy's outline (Soft: `cloudyLine`, 2 px; Sharp: `edge`, 3 px) mix their values from these numbers, so a preview with its own `data-style` inside a page is drawn right. The header (`.fk-header`), the page clouds and the hills' blur use plain `[data-style]` selectors. Values are the demo's CSS and its `SHARP` list. Inputs keep the 1.5 px `edge` outline in both styles (a text box needs a 3:1 outline). Blur is now only on the header, the page clouds and the hills; it was removed from the child bottom bar, the pause, break, rest and grown-up gate overlays, the parent bottom bar, the dialog backdrop and the landing page's sun spot (now a gradient). `lib/styles.test.ts` checks the default, that every shared part switches, and the blur budget. Frame rate (Overview in Soft, production build, Edge emulating a phone of 412×915 at 2.6× pixels): 57–59 fps at normal CPU speed; with the CPU slowed 4× (a mid Android phone, roughly) 29–44 fps in Soft and 37–38 fps in Sharp across runs. Sharp has no blur and is not faster, so the slow part is the page's script, not the blur, and the header blur stays. Still to do: measure on a real mid Android phone.
- [x] **Bekzod** — `B109` Scenery, Cloudy and games follow the scheme; fixed task colours (spec 5, 6)
  - Done when: scenery, Cloudy forms and both Cloudy games repaint with the scheme; `taskColors.ts` holds every task colour and the 3:1 test passes (with rings where needed); theme-world backgrounds come from the scheme; the test page shows all sets and both styles
  - Needs: B108
  - Note (19 Nov 2026): Scenery (`components/Scenery.tsx`) now uses every scenery token: a far hill (`hillFar`), the near hills, trees with a `tree2` highlight, two drifting `cloud`s (blurred in Soft, outlined in Sharp, still with reduced motion), the sun (the moon in dark sets, same tokens) and five small stars that show only in dark sets (`--stars` per set). Grow Cloudy's leaves were a 🍃 emoji and are now drawn in `tree1` with a `gameEdge` line; drops were already `accent` with a `paperSolid` shine. The play screen, the play error page, the status pages and the play check had the old fixed sky gradient; they now use `sky1` → `sky2` (the no-raw-colour test missed them because Tailwind writes `#eaf3fc_0%`; the rule is fixed). Task colours: `taskColors.ts` now also holds the which_way blue (`WHICH_WAY_BLUE`, the middle arrow's ring was `hill1`), the switch_sort frame is `SORT_BY_COLOUR_FRAME` (was `sun`), and the print on banknotes is a fixed dark `NOTE_INK` (it was `ink`, unreadable on the pale notes in dark sets). Rings: each task colour is tested at 3:1 on `paperSolid` and on `sky1` (the `surface-2` wells), every shade of a glyph included; where it fails, `--ring-<name>` is the set's `ink` and the item gets a 2 px ring (`.fk-task-ring`, drop shadows, no blur). Rings needed: every pastel task colour in all five light sets (on light paper the ring is dark, not light as the spec guessed); in dark sets only the glyph red (its pale shade) in five, the dark "shadow" glyph in all six, and the blue glyph and the which_way blue in Night. No task colour sits on `gameCloud`. Theme worlds: no world has its own background; the play screen is `sky1` → `sky2` or the child's shop background, both from the scheme. `/demo/cloudy` shows every form and the scenery in all 11 sets in Soft and in Sharp. Screenshots and the full ring table: `Desktop\FlexiKeys\Update3_screens\B109`.
- [x] **Bekzod** — `B110` Appearance settings for parents and My colours for children (spec 4)
  - Done when: Account → Appearance sets colour, light/dark and style; Light works from Night as described; the child's My colours sheet sets colour and style per child and works with all four input modes; no appearance control is on the landing page, first screen, questionnaire, sign-in, payment or game screens; works in mock and live mode
  - Needs: B109
  - Note (19 Nov 2026): `components/AppearanceSettings.tsx` (Account → Appearance, replaces the 15 Nov `SchemePicker`): six swatches with their names, Light / Dark and Soft / Sharp as two-button pills. The repo had no "as on the device" option, so there is none. Light is never disabled: on Night it says "Back to {scheme}, light" on hover or focus (a tooltip the pointer can move onto, hidden by Escape) and goes back to the last day colour (Warm Hills if none). Choosing Night now stores dark, so the children's pages, which take the parent's light or dark, are dark too. `features/play/MyColours.tsx`: a round brush button in the play header on the world map and the Skill games tab only (not in a warm-up, a level or a game), and a sheet with six clouds in each scheme's `accent`, Soft and Sharp with a round and a square, and Done. Every button is a child-mode `Target` (touch, hold, scanning, keyboard; the child's target size); scanning and the focus trap cover the sheet; Escape closes it and focus goes back to the brush. Kept per child (`fk-look-child-<id>`); a new child gets the parent's scheme and Soft; `usePlayLook` puts the child's look on the play pages and the parent's back when child mode closes (checked in Edge: parent Night/Sharp, Ali Mint/Sharp dark, back through the grown-up gate to Night/Sharp). The look is on the device only and calls no server, so mock and live mode behave the same (live not run here: no Docker). `lib/appearance.test.ts` checks the store and that no other file has a look control. axe found accent text on the `tint2` chips at 4.47:1 in Warm Hills light: `tint2` is now a little paler, and the contrast test checks accent text on both tints. uz text of `messages/look.ts` drafted 19 Nov 2026, native-speaker check (B44). Passing in Edge: `a11y`, `games`, `drawing`, `escape`, `gates`, `parent-gate` e2e. Screenshots: `Desktop\FlexiKeys\Update3_screens\B110`.

### Update 4 (22 Nov 2026)

*Bekzod's spec `docs/update4-launch-ui-libraries-spec-2026-11-22.md`: ready for the parents' event (50+ parents with
a rehab center), the white-warm look and the UI libraries. Order: B111 to B120, one commit each.*

- [x] **Bekzod** — `B111` Production deployment files (spec 2)
  - Done when: all files exist; `compose config` passes; a local production start works (sign-up, upload, game); only Caddy publishes ports; mock mode on Vercel unchanged
  - Needs: —
  - Note (22 Nov 2026): `deploy/compose.prod.yml` replaces the A13.3 `deploy/compose.yaml` and `deploy/.env.example` (one production file, not two): `caddy`, `web` (live mode, built with `NEXT_PUBLIC_SUPPORT_URL` and `FK_STORAGE_ORIGIN`), `api`, `worker` (kept: the nightly jobs — 90-day try cleanup, file purge — need it), `postgres`, `redis`, `minio` (always on now, no profile: the files stay in Uzbekistan). Only `caddy` has `ports:` (checked in `compose config`); named volumes for Postgres, Redis, MinIO and Caddy; `restart: unless-stopped` on all; health checks on postgres, redis and api. The api no longer runs `alembic` at start: `deploy.sh` runs it once. `apps/api/Dockerfile` is now two stages with a non-root `app` user; the web Dockerfile already was (Next `output: "standalone"`). `deploy/Caddyfile`: `{$DOMAIN}` → web, with `/api/v1` and `/healthz` → api (deviation: the website keeps calling `/api/v1` on its own domain, because sign-in is first-party httpOnly cookies + CSRF; a cross-site API would need the cookies and the CSP changed), `www.` → 301 to the domain, `api.` → api (the app later, the load test), `files.` → MinIO with `request_body max_size 500MB`; the same headers as `security-headers.ts` plus HSTS. New server setting `CORS_ORIGINS` (empty = none) for `api.`. MinIO: the bucket is made on first start (`MINIO_DEFAULT_BUCKETS`) and `deploy.sh` sets it private every deploy (`mc anonymous set none`); `MINIO_API_CORS_ALLOW_ORIGIN=https://<domain>` (MinIO cannot limit CORS to PUT and GET only; it allows the website origin, and only signed links work); the MinIO web console is off. `deploy.sh` (pull, build, `alembic upgrade head`, bucket private, `up -d --wait`, health check; `set -euo pipefail`), `backup.sh` (gzipped `pg_dump`, a `mc mirror` of the bucket as `files.tar.gz`, `commit.txt`, 14 days, rsync to `BACKUP_TARGET`), `restore.sh <date>` (into a fresh `flexikeys_restore_<date>` database, prints the migration and counts), `deploy/README.md` (first start, update, roll back, logs, backups, restore, local test, load-test warning). `.gitattributes` keeps the scripts LF. Checked on this computer (Docker Desktop, `DOMAIN=localhost`, `ENV=dev`): `compose config` passes; the stack builds and starts healthy; `https://localhost/uz` 200, `/healthz` 200 through the site and through `api.localhost`, `www.localhost` 301; MinIO answers a PUT preflight from `https://localhost` and not from another origin, and refuses an unsigned read (403); in Edge against `https://localhost`: `e2e-live/signup.e2e.ts` (2 tests) and `cards.e2e.ts` (a photo and a recorded voice uploaded to `files.localhost` and read back), and a throw-away test that starts a game session and saves a try (stored 1). `e2e-live/questionnaire.e2e.ts` fails on its own stale selector (`getByLabel(/^Height/)` now finds the unit group too), not on the stack. Mock mode: no website code changed. Found: production refuses the simulated SMS, so the live server cannot take real sign-ups until B121
  - Update (28 Nov 2026, Update 4 task 1 again: `FlexiKeys_Production_Files_Task` for the ServerPlus server, 4 GB RAM, 40 GB disk; branch `deploy-prod`, not pushed). Done: settings file is now `deploy/.env.prod` (ignored by `.env*`), `DOMAIN` → `FK_DOMAIN` (Caddyfile default `flexikeys.org`, one file for production and `localhost`), Caddy's certificate email from `FK_ACME_EMAIL`; log rotation on every service (`json-file`, 10 MB × 3); the web build capped at `NODE_OPTIONS=--max-old-space-size=2048` (new `ARG NODE_OPTIONS` in `apps/web/Dockerfile`, empty by default) and `deploy.sh` builds `api` then `web`, checks the required values, names the failed step, and ends with `docker image prune -f`; bucket set-up is a one-shot `minio-setup` service (profile `tools`, safe to re-run); `backup.sh` keeps only database dumps on the server (14 days), sends the dumps and the MinIO volume to `BACKUP_TARGET` with rsync over SSH (helper service `backup-copy`, profile `tools`) and exits 1 with a warning when `BACKUP_TARGET` is empty; `restore.sh <date>` restores the database only, into a fresh database; the README uses `git@github.com:<owner>/flexikeysweb.git` (planned owner `flexikeys`), `df -h`, `free -h` and the 03:15 cron line. Checked on this computer (Docker Desktop, scripts run with bash in a Linux container, `FK_DOMAIN=localhost`, `ENV=dev`, throw-away `.env.prod` deleted after, own project name so the older `flexikeys_*` volumes stayed): `compose config` passes with `.env.prod.example`; only `caddy` publishes ports; `deploy.sh` twice (second run = re-run); site 200, `/healthz` 200 through the site and `api.localhost`, `www.` 301, unsigned file read 403, PUT preflight allowed from `https://localhost` only; sign-up, a photo upload through `files.localhost` read back byte for byte, one game record (stored 1); `backup.sh` (dump made, warning, exit 1; with a throw-away SSH target: dumps and files copied, exit 0); `restore.sh` (fresh database, migration 0046, counts; bad date refused); files restored from the target into an emptied MinIO volume (README steps, `--chown=1001:0` needed); then `down -v`. Lint, types, 1125 web tests, `ruff`, mock `next build` pass (the mock `postbuild` `cp` fails on Windows only).
    Still waiting (teammate): push `deploy-prod`, the server's deploy key on GitHub, DNS A records `@`, `www`, `api`, `files` → server IP, clone on the server, first `./deploy.sh`. And B121: with `ENV=prod` the server does not start until a real SMS provider exists.
  - Update 2 (28 Nov 2026, the task file's second version): `deploy/check-dns.sh` (new: asks 1.1.1.1 and 8.8.8.8 for `@`, `www`, `api`, `files`; exactly one A = `FK_SERVER_IP`, no AAAA; one line per name with what to change at ahost.uz; `demo.` CNAME only warns; no `dig` → `sudo apt -y install dnsutils`); `deploy.sh` runs it first unless `FK_DOMAIN=localhost`; `FK_SERVER_IP` and the Eskiz settings in `.env.prod.example`; README sections "DNS at ahost.uz", "SMS (Eskiz)", "Domain renewal" and the first-start order. Public DNS on 28 Nov 2026 (1.1.1.1 and 8.8.8.8 agree): NS `rdns1/2/3.ahost.uz` (records are edited at ahost.uz); A `flexikeys.org` = `185.196.212.52` (ahost.uz parking, to be replaced); no AAAA; `www` = CNAME to `flexikeys.org`; `api`, `files`, `demo` do not exist; MX `mx.zoho.eu` and TXT (SPF, `zoho-verification`) = the team's Zoho mail, keep them. `check-dns.sh` with `FK_SERVER_IP=203.0.113.10`: all four names WRONG, exit 1; `shellcheck` (Docker image) clean on all four scripts; local start again: DNS check skipped for localhost, sign-up, photo through `files.localhost`, game record, backup warning + exit 1, restore into a fresh database; `down -v`. Lint, types, 1125 web tests, mock `next build` pass.
  - BLOCKED for real families until B121 (real SMS); the files themselves are done
- [x] **Bekzod** — `B112` Privacy page and sign-up consent (spec 3)
  - Done when: `/privacy` in three languages matches what is really stored; linked from landing, sign-up and consent screens; sign-up needs the checkbox; missing consents and parent controls are listed in `TASKS.md`
  - Needs: —
  - Note (22 Nov 2026): `/privacy` (`/uz|ru|en/privacy`, `features/marketing/PrivacyPolicy.tsx`, texts `privacy.*` in the new `messages/launch.ts`) replaces the September text, which promised things the code does not do (13-month retention, "nickname and birth year only", schools, a speech service). Written from the server's models and the browser storage: where (our server in Tashkent, health answers and assistant messages encrypted, nightly backups kept 14 days), then for each kind of data what / who can see it / how long: account (incl. region and the centre link of B113), child profile, questionnaire answers (health only with the health consent), plan and each day, games (each try 90 days, `app/worker.py`; levels until the profile is deleted), videos/photos/voice (files gone the next night, `purge_files`; voice deleted when the consent is taken back), therapist sharing, assistant (outside AI only after the lawyer's check), payments (B114's manual records, no card numbers), feedback and the audit log, what the browser keeps, rights, questions (Help button). A note "Draft 22 Nov 2026 — needs lawyer/mentor check" with a link to Q20 shows at the top only in mock mode and for admins. Linked from the landing footer (already there), the sign-up step, the three health-consent screens (quick start, questionnaire, old wizard) and the child's Privacy tab (`components/PrivacyLink.tsx`). Sign-up already had a required consent checkbox; its label is now "I agree to the Privacy policy" (en/ru/uz, server `accounts/consent.py` too), and the account stores the policy's version `2026-11-22` with the date (`users.consent_version`, `consent_at`; website `PRIVACY_VERSION`); old accounts keep `2026-09-v1`, and nobody is asked again (`needs_signup` checks that a version exists). Checked, not built: health consent, video consent (`movement_videos`), therapist-share consent, voice consent, and the parent controls (see what is stored, download JSON, delete the profile, delete the account) all exist in mock and live mode. Found instead: the consent texts themselves are out of date (B122). Checked at 360 px in uz (no sideways scroll). uz text drafted 22 Nov 2026 — native-speaker check (B44)
- [ ] **Bekzod** — `B122` The child's consent texts promise what the code does not do (found during B112, 22 Nov 2026)
  - Done when: `consent.core` no longer says "nickname, birth year" (the server keeps the name and the full date of birth), "When you turn something off, the related processing stops within 24 hours" says "at once" (`require_consent` stops it on the next request), "Anonymous statistics are removed within 30 days" matches `purge_files` (the next night), and the "AI help" consent either gets a server side (Q11) or is hidden in live mode; en, ru, uz
  - Needs: Q11 for the AI consent; the rest needs nothing
- [x] **Bekzod** — `B113` Region, center links and pilot numbers (spec 4)
  - Done when: region is asked; `ref` is saved at sign-up; the admin page shows sign-ups, retained and quiet families with CSV downloads; rule tests pass
  - Needs: B112
  - Note (22 Nov 2026): Region: sign-up already asked region and district (the 14 regions with names in uz/ru/en, `content/districts.ts`); the region no longer starts on Tashkent city: the parent must choose. An account without a region (none can be made now; for older or admin-made ones) gets a "Where do you live?" card once on Overview with Save and Skip (`features/parent/RegionPrompt.tsx`; Skip remembered on the device); `PATCH /me` now takes a region alone and drops a district that belonged to the old region. Centre links: migration `0045` adds `center_links` (name, unique code) and `users.ref_code`; `GET/POST /admin/center-links` (422 `invalid_ref_code`, 409 `code_taken`; the list counts sign-ups per code). `lib/ref.ts` keeps `?ref=` from any page in `localStorage` (`fk_ref`, try/catch, 30 days; `RefCatcher` in the root layout); `PATCH /me/signup` takes `ref` and keeps it only when the account has none and the code is known (first code wins, unknown ignored). Pilot numbers: `/admin/pilot` (menu "Pilot numbers"), `GET /admin/pilot`: finished sign-ups, sign-ups per day / region / centre link (and "No link"), retained families (count and share of finished sign-ups), quiet families (name, phone as a `tel:` link, region, centre, sign-up date, last active), a CSV per table (UTF-8 with BOM for Excel), and the centre links with a Copy button (no QR library). Counted from `tasks_done` and game `tries` per family (Tashkent days), never from answers. The 2.3 rule as code (`app/modules/pilot/rules.py`, the demo's copy `lib/pilot.ts`): retained = at least 3 active days in at least 3 of the last 4 full Monday–Sunday weeks before the current week (so a family needs 4 weeks of use); quiet = no active day today or the two days before. Tests with fixed dates on both sides (`tests/test_pilot.py`, `lib/pilot.test.ts`), plus `lib/ref.test.ts`. The website's default `SITE_URL` is now `https://flexikeys.org` (the links on the page use it). Checked: server tests, vitest 1116, the page in the demo at 1366 and 360 px (no sideways scroll). uz text drafted 22 Nov 2026 — native-speaker check (B44)
- [x] **Bekzod** — `B114` Offer, manual payments, Help button (spec 5)
  - Done when: the offer comes from one file and shows on landing and Account; reminders never touch child screens; admin records payments and revenue shows on pilot numbers; Help opens the support link or is hidden
  - Needs: B113
  - Note (22 Nov 2026): Offer: `apps/web/src/content/offer.ts` (30 free days from the end of sign-up, 299,000 so'm per 3 months; the server does not need the numbers). One line under the landing page's buttons and an "Our offer" card on Account → Plan (`/parent/billing`) with the date this family's free month ends; `GET /me` now gives `signedUpAt` (the consent time). When the free month is over and the family is not paid, the parent sees a gentle reminder on Overview and in the card ("Nothing is locked: your child keeps playing"), with a "Write to us to pay" link to the support link when it is set. Nothing is locked. A test checks that no child route or child feature imports the offer, the reminder or the Help button (`content/offer.test.ts`). Manual payments: migration `0046` (`manual_payments`: family, amount in so'm, method as free text, paid until (a day), note, who recorded it); `GET /admin/billing`, `POST /admin/families/{id}/payments`. Recording a payment makes the family paid (Pro) until the end of that day in Tashkent, and never shortens a later date. The admin's Billing page now reads `GET /admin/billing` in live mode (before, it read family data the admin never loads, so it was empty in live). Each family has a "Record payment" dialog with its list of payments. Pilot numbers show revenue received and paying families. Help: a "Help" button in the parent header (`features/parent/Offer.tsx`) opens `NEXT_PUBLIC_SUPPORT_URL` in a new tab; it is hidden when the variable is empty and not shown on child screens. Checked: server tests, vitest, and in the demo: recording a payment at 360 px changes the pilot numbers to 299 000 so'm and 1 paying family. uz text drafted 22 Nov 2026 — native-speaker check (B44)
  - Open for Bekzod (Q18): the older Free/Pro plan with its 7-day Pro trial is still in place. The landing page still says "Free to start, 7 days of Pro free" next to the new offer line, and Free still limits the plan to its first week. This update only adds the offer. Deciding how the free month and the Pro trial fit together changes what parents get, so it waits for the answer to Q18.
- [x] **Bekzod** — `B115` Only approved exercises in live mode (spec 6)
  - Done when: the test proves an unapproved exercise never reaches a parent in live mode
  - Needs: —
  - Note (22 Nov 2026): The server already kept every exercise without a physio-approved video in the child's language out of plans, out of `GET /videos` and out of `GET /videos/{id}` (product rule 3; in production placeholder videos never count). "Approved in admin" means that physio approval: approval stays with physiotherapists (16 Nov decision); there is no second switch. New `tests/test_approved_only.py` proves it over the whole library: after a real question round, no exercise without an approved Uzbek video is in the stored plan, in `GET /children/{id}/plan`, `/today` or `/videos`, or in the exercise list, and its video address gives 404. Website: in live mode the Exercises page now lists only exercises approved in the parent's language. Before, it also showed the others as "Waiting for physio check"; mock mode still does. Every approved exercise shows "Checked by a specialist" (ru «Проверено специалистом») on the Exercises page and on Overview's daily exercise cards (`features/parent/Checked.tsx`). uz text drafted 22 Nov 2026 — native-speaker check (B44)

- [x] **Bekzod** — `B116` White-warm Warm Hills light (spec 7)
  - Done when: new values in place; contrast test green; landing forced to Warm Hills light Soft; screenshots in the note
  - Needs: —
  - Note (22 Nov 2026): Warm Hills light now uses the spec's white-warm values (`lib/theme.ts`: sky1 #FFFFFF, sky2 #FFF7EA, paper rgba(255,255,255,.86), paperSolid #FFFFFF, ink #3D2A1C, muted #6E5A47, accent #F29A4A, accentText #A8521C, btnA→btnB #FFC47E→#F49B4B, btnText #3D2A1C, line #F0DFC4, sun/sunGlow #FFD36E/#FFE9B8, hillFar/hill1/hill2 #FCE9CC/#F8D9A8/#F4C68A, cloud #FCEBD3). Warm Hills dark and the other schemes are unchanged; the demo-copy test now expects these values on top of the 19 Nov demo. Every contrast test passes with them. `gameEdge` (#A06A40) stays above 3:1 on sky2, so nothing was darkened, and Cloudy stays visible on white (outline and shade), so `cloudyBody` stays #FFFFFF. The landing page is always Warm Hills light, Soft: `APPEARANCE_SCRIPT` paints it before the first paint on `/`, `/uz`, `/ru`, `/en`, and `useFixedLook()` keeps it while the page is open; leaving the page brings back the parent's own look (test in `appearance.test.ts`). Two fixes for 360 px found while checking: the parent header was 7 px too wide (logo, Cloudy switch, language, bell, sign-out), so the header logo shows only the cloud under 400 px (`Logo compact`), which also leaves room for the Help button; and the drifting clouds are now `absolute` inside their clipping box, because `fixed` escaped it. Screenshots: Desktop\FlexiKeys\Update4_screens\soft and \sharp (landing, Overview, add-child questionnaire, a game on /demo; 360 and 1366 px; no sideways scroll on any). With Sharp saved, the landing page still shows Soft.

- [x] **Bekzod** — `B117` UI libraries set-up and CLAUDE.md rule (spec 8.1)
  - Done when: the four packages are installed at pinned versions; the CLAUDE.md section exists
  - Needs: —
  - Note (22 Nov 2026): Installed at exact versions: `@base-ui/react` 1.9.0 (the old name `@base-ui-components/react` now says it was renamed), `sonner` 2.0.8, `vaul` 1.1.2, `@number-flow/react` 0.6.2; `motion` 14.6.0 stays. The "UI libraries" section is in `CLAUDE.md`. Type check and production build pass. (On Windows only, `npm run build`'s `postbuild` step fails because it uses `cp`; that was already so, and the Linux Docker build is not affected.)

- [x] **Bekzod** — `B118` Use the libraries (spec 8.2)
  - Done when: hand-made dialogs, toasts, sheets and changing numbers are replaced as described; child sheets close only with Done; no NumberFlow or toast on child screens (test); all four child input modes still work
  - Needs: B117
  - Note (22 Nov 2026):
    - **Dialogs and sheets.** The shared `Modal` (`components/ui.tsx`) is a Base UI dialog on laptops and a Vaul bottom sheet under 768 px. The parent can drag it down or press its close button, and Escape returns focus to the button that opened it.
    - **Other Base UI parts.** The switch (`Toggle`) uses Base UI, and so do the bell's notifications (a popover), the parent's child-page tabs (arrow keys select, as before) and Account → Appearance (toggle groups, plus the "Back to …" tooltip with a hidden copy for screen readers).
    - **Child screens.** On a phone, the child's My colours is a Vaul sheet with `dismissible={false}`. Escape, an outside tap and a drag do nothing; only Done closes it, and scanning and the focus trap work as before.
    - **Toasts.** Sonner messages (`components/Toasts.tsx`) are unstyled with token colours. They sit bottom-centre on phones and bottom-right on laptops above the feedback button, and they're mounted only in the adult `AppShell`. Errors use `accentText` with an icon, never red. "Saved" now comes as a toast on Account, child settings, support, the admin payment, the parent's payment and the copied centre link.
    - **Offline.** The questionnaire keeps typed answers on the phone (`fk-q-draft:*`). Offline it shows "You are offline — your answers are kept on this phone" and Next waits; back online it saves the section and shows "Back online — saved". uz text drafted 22 Nov 2026 — native-speaker check (B44).
    - **NumberFlow** (`components/Num.tsx`) is loaded after the page shows and is used on parent, therapist and admin stat cards and the pilot numbers. It follows reduced motion, and the plain number stays in the page for screen readers.
    - **Child-screen test.** `components/libraries.test.ts` follows every import from the child area and fails if NumberFlow, Sonner or our wrappers are reached. It caught `Stat` once: `Stat` is shared with the child check page, so the numbers are wrapped where `Stat` is used instead.
    - **Kept by hand.** Native `<select>`s (best on phones), inline form errors next to their field, and the marketing menu.
    - **Tests.** a11y, questionnaire, flows and dashboards e2e pass against the dev server. The dashboards text snapshots are updated for the labels B113–B115 had added (offer, payments, "Checked by a specialist", privacy link). The desktop "hold-to-choose" e2e fails on the dev server with or without this change (the button is gone before the click); it passes on tablet.
- [x] **Bekzod** — `B119` Shine Border on the landing button (spec 8.3)
  - Done when: one quiet effect, token colours, off with reduced motion and with "Cloudy moves" off, lazy-loaded
  - Needs: B116, B117
  - Note (23 Nov 2026):
    - **What.** Magic UI's Shine Border is copied into `components/effects/ShineBorder.tsx` with its MIT note. The only changes: `cn` became a plain join, and two raw colours became tokens (`--accent` as the unused default; `--ink` in the mask, which is never shown). No `shadcn init` and no `components.json`.
    - **Where.** It's a 2 px ring around the landing page's "Start free" button (`components/effects/LandingShine.tsx`). It uses `--sun`/`--accent` and makes one slow sweep, then a pause, every 9 s. It's loaded with `next/dynamic` and `ssr: false`, and it's off with reduced motion and when "Cloudy moves" is off. `effects.test.ts` checks it's used only on the landing page and that it's lazy, token-coloured and turned off as above.
    - **Checked** in the browser at 1366 and 360 px: it moves, then pauses; it's gone with reduced motion and with Cloudy moves off; no sideways scroll.
    - **Rule exception (gone in B120).** The first version moved `background-position`. B120 found it cost a slow phone about 1 s of drawing work, so it now turns a light arc with transform and opacity only.
- [x] **Bekzod** — `B120` Phone speed, offline answers and load test (spec 9)
  - Done when: Lighthouse numbers before/after in the note and on target; offline test passes; load test passes with 0 errors and p95 under 2 s; cleanup works
  - Needs: B111–B119
  - Note (23 Nov 2026):
    - **Lighthouse** (12.6.1, mobile: simulated slow 4G phone; median of 5; production build; before = 0f5d62b, the commit before B111):

      | Page | Before | After |
      |---|---|---|
      | Landing `/en` | 98, LCP 0.9 s | 97, LCP 0.8 s |
      | Sign-up `/signup` | 100, LCP 1.4 s | 100, LCP 1.4 s |
      | First questionnaire step | 100, LCP 1.0 s | 99, LCP 1.1 s |

      On target (85+, LCP under 2.5 s). Measure with Docker and other heavy programs closed: with Docker running the same pages scored 65–80, because Lighthouse scales the computer's own slowness up to a phone's.
    - **Fixed on the way.** The B119 shine moved `background-position` (about 1.1 s of drawing on a slow phone); it now uses transform/opacity and starts only after the page is idle. The landing page downloaded the dialog, switch and drawer code it never shows: they moved to `components/overlays.tsx`; the archetypes block loads on its own; the offer line moved to `features/marketing/OfferLine.tsx`. Landing JS 643 → 590 KB, sign-up 521 → 467 KB (before B111: 558 and 436 KB).
    - **Offline.** `e2e/offline.e2e.ts`: the connection drops in section 2; the offline message shows, Next waits, the answer stays on the phone (`fk-q-draft:`), and it is sent with "Back online — saved" when the connection returns.
    - **Load test.** `deploy/loadtest.mjs` and `loadtest-cleanup.mjs` (deploy/README.md). The server's test sign-in is off unless `FK_LOADTEST_SECRET` is set; it only works for `+998 00 …` numbers with the secret in `X-FK-Loadtest`, skips the code limits and SMS, and production refuses a secret under 32 characters (`tests/test_loadtest_bypass.py`). Local production stack, 50 parents at once: 0 errors, slowest step "quick plan" p95 1.3 s. With one server process it was 2–4.4 s, so the server now runs `API_WORKERS` processes (4 by default). Cleanup deleted all 50 accounts; the database had 0 test users, children or empty families after.
    - **Tests.** vitest 1125, server tests, ruff, mypy, lint and typecheck pass. All desktop e2e pass in Edge except: hold-to-choose (fails before this change too), the framing check (expects Chrome's `chrome-error:` page, Edge gives none) and the worker test (`arq` needs `SIGUSR1`, which Windows lacks); these are this computer, not the code. `plans.e2e.ts` looked for the old "paid" status box; since B118 it's a toast.
- [ ] **Bekzod** — `B123` The page's language tag is always Uzbek (found during B120, 23 Nov 2026)
  - Done when: `/en`, `/ru` and `/` send `<html lang>` in the page's own language from the server, so screen readers and search engines read it right
  - Needs: —
- [ ] **Bekzod** — `B121` A real SMS provider (Eskiz.uz, Q6) for production (found during B111, 22 Nov 2026)
  - Done when: `SMS_PROVIDER=eskiz` sends the sign-in code by SMS; the server starts with `ENV=prod`
  - Needs: an Eskiz.uz account and its keys (Azim, section 7)
  - Note (28 Nov 2026, Bekzod chose SMS before Google sign-in; Google comes after launch): the code is done on branch `deploy-prod`. `SMS_PROVIDER=eskiz` with `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`, `ESKIZ_FROM` (default `4546`): `app/modules/auth/sms.py` `EskizSms` signs in at `notify.eskiz.uz/api/auth/login`, sends with `/message/sms/send` (number without `+`), keeps the token per process and signs in again once on 401; no new package (urllib, like the assistant). A failed SMS: sign-in answers 503 `sms_unavailable` with no code (the website says "try again in a few minutes", uz/ru/en); a therapist invite is kept and the failure logged. The server refuses `eskiz` without its email and password; `ENV=prod` with Eskiz starts. Tests: `tests/test_sms_eskiz.py` (a fake Eskiz: one sign-in, token reuse, 401 → new token, refused SMS, wrong password, 503 at sign-in) and `test_settings.py`; all server tests pass except `test_worker.py` (Windows only). Not tested against the real Eskiz (no account yet). Left: the Eskiz account, its balance and approved templates (`FlexiKeys: XXXXXX` and the three `INVITE_SMS`, deploy/README.md "SMS (Eskiz)"), then one real SMS on the server; then tick this task.
  - BLOCKED: Eskiz needs a YATT or a company, which the team does not have yet (28 Nov 2026). No longer blocks the launch: B124 (email sign-in) replaces the phone sign-in in production
- [ ] **Bekzod** — `B124` Sign in with an email code instead of SMS (Azim and Bekzod, option A, 28 Nov 2026)
  - Done when: people sign up and sign in with their email and a 6-digit code sent from `info@flexikeys.org` (Zoho SMTP); helper and therapist invites go by email (or a link); admins sign in with the email code and the authenticator; the server starts with `ENV=prod`, `MAIL_PROVIDER=smtp` and the simulated SMS (the phone sign-in is then off); the Vercel demo (mock mode) signs in by email too
  - Needs: a Zoho plan with SMTP and an app password typed into the server's `.env.prod` (Bekzod)
  - Note (28 Nov 2026): code done on branch `deploy-prod`. Server: `POST /auth/email/start` and `/auth/email/verify` (same answers as the phone ones), `app/modules/auth/mail.py` (`MAIL_PROVIDER` fake/smtp, stdlib smtplib, default `smtppro.zoho.eu:465`), one-time codes per address (`otp.py` keys `email:<address>`), migration 0047 (`users.email` unique, `users.phone` optional, `email` on `helper_invites` and `care_links`). Helper and therapist invites by email send an email (uz/ru/en, no child's name); the older phone invites still work. `create-admin` / `reset-second-step` / `POST /admin/users` take an email. Production refuses the simulated email instead of the simulated SMS; with simulated SMS the phone sign-in answers 403 `phone_sign_in_off` in production. Admin lists (users, pilot, billing, feedback, audit) show the email. Website: the sign-in screen asks for the email (with a Spam hint), the helper and sharing forms take an email, mock mode signs in by email (demo accounts `parent@demo.flexikeys.org` and so on, `DB_VERSION` 22 reseeds old browsers), texts uz/ru/en. Tests: server all pass (new `tests/test_auth_email.py`); website lint, typecheck, 1125 unit tests; mock browser tests pass in Edge except the hold-timing tests (a different game fails each run on this laptop) and the clickjacking frame test (Edge, not touched by this change); the axe scans pass with a longer timeout; live browser tests for sign-up, helpers, sharing pass against a local server. Left: Bekzod's Zoho check and app password, one real email on the server, then `ENV=prod`; then tick this task. uz/ru texts drafted by Claude — native-speaker check (B44)

- [x] **Bekzod** — `B158` Sign-in code emails from no-reply@flexikeys.org through Zoho CPaaS (ZeptoMail API), HTML email in uz/ru/en (5 Dec 2026)
  - Done when: MAIL_PROVIDER=zeptomail sends the code and invite emails through the API; the token only in .env; tests pass with no network; fake still works
  - Note (5 Dec 2026): the task file called this B147; B147–B157 were already taken by Update 6 (local), so it is B158. Live switch: README "Email (Zoho CPaaS)".
- [x] **Bekzod** — `B159` An admin without the authenticator step could open the admin dashboard's frame (found on the live site, 5 Dec 2026)
  - Done when: an admin who has not entered the authenticator code is sent to the login page's "One more step" screen from every dashboard area; a wrong authenticator code says so (not "check the email"); tests
  - Note (5 Dec 2026): **Cause.** `RequireRole` (components/AppShell.tsx) checked only the role, so the "Dashboard" button opened /admin with empty boxes. The server was never open: every admin call answered 403 `second_step_required` (live log). The gate is now `lib/gate.ts` (`gateRedirect`, tested in `gate.test.ts`); the message is `err.invalid_second_code` (`features/auth/secondStep.ts`).
- [x] **Bekzod** — `B160` Admins have an Account page, and the menu shows a name instead of "?" (Bekzod, 5 Dec 2026)
  - Done when: `/admin/account` (name, email shown, interface language, sign out everywhere; no account delete: staff are managed in Users) is in the admin menu; clicking the name in the corner opens it (parents too); with no name the corner shows the email and its first letter
- [x] **Bekzod** — `B161` An admin deletes an account from the Users page (Bekzod, 5 Dec 2026)
  - Done when: `DELETE /admin/users/{id}` (admin with the second step) deletes a parent with the family they own and its children (files in the nightly cleanup), or a staff account; not yourself (409 `cannot_change_self`); audit `user.deleted` with the admin; the Users page has a Delete button with a confirmation naming the account (uz/ru/en); tests
  - Note: the Uzbek "Disable" button said "Oʻchirish" (also "delete"); it is now "Bloklash".
- [x] **Bekzod** — `B162` Simplify the Brain Battle C++ code for explaining: one JSON builder, shared grid and seed helpers, shorter Room, no crash on empty moves (6 Dec 2026)
  - Done when: make has no warnings; bots.py prints ok for all 12 games; pages unchanged and working; API keys unchanged
  - Note (6 Dec 2026): the task file called this B148; B147–B161 were already taken, so it is B162. Branch `b148-simplify` (not pushed, not deployed). `src/helpers.hpp` replaces `json.hpp`. Checks: Linux `make` (Debian g++ 12) 0 warnings; bots ok for all 12 games; old/new API answers equal (70 checks); a full Today's 6 match in Edge with practice tries, no console errors; every game's answers with fixed seeds are byte-identical to the old code except the boards that `boardSeed`/`neighbour` were allowed to change. `PRESENTATION.md` still names `json.hpp` and `Room::livePoints` (not edited: the task kept it off limits).
- [x] **Bekzod** — `B163` Brain Battle: removing a player asks first (a click on a Cloudy in the lobby removed them at once) (6 Dec 2026)
  - Done when: a click on a Cloudy opens "Remove <name>?" with Cancel (focused) and Remove; Enter, Space, Escape or a click outside keep the player; the server refuses kick outside the lobby (409 `not_now`); make 0 warnings; bots ok for all 12 games
  - Note (6 Dec 2026): `public/host.html` (native `<dialog>`), `src/room.cpp:97` (one line, so the line-by-line PDFs keep their numbers). Checked in headless Edge: Enter, Space, Escape and a click outside keep, Remove removes, a nickname with HTML shows as text, no console errors; API: lobby kick 200, mid-round kick 409 `not_now`; Linux make 0 warnings; bots ok for all 12 games.
- [x] **Bekzod** — `B164` Brain Battle: "SAT Sprint" is called "Math Sprint" (the class disliked the word SAT) (6 Dec 2026)
  - Done when: the menu, rules card, round screens, results file and README say "Math Sprint" and no player sees "SAT"; the game id stays `sat` (pages, CSS, bots, saved playlists); no line in `src/` moves (the line-by-line PDFs quote line numbers); make 0 warnings; bots ok for all 12 games
- [x] **Bekzod** — `B165` Brain Battle has its own public repository (Beka1802/brain-battle), history kept; README with screenshots and sample inputs (9 Dec 2026)
- [x] **Bekzod** — `B167` Brain Battle live copy updated from Beka1802/brain-battle: host sign-up and log-in, new look, docs (9 Dec 2026)
- [x] **Bekzod** — `B168` Log in with Telegram (OpenID Connect, PKCE): first button on /login and /signup, email code below; link Telegram to an email account; old phone accounts found by the verified phone (11 Dec 2026)
  - Done when: a new parent signs up with Telegram only; an email parent links Telegram on Account and then signs in with either; the secret only in deploy/.env.prod; tests pass with no network; mock mode unchanged
  - Needs: —
  - Note (11 Dec 2026): server `app/modules/auth/telegram.py` (TelegramOidc, FakeTelegram, Mini App note) and `/auth/methods`, `/auth/telegram/start|callback|finish`, `DELETE /auth/telegram` in `auth/router.py` (`telegram_account` is the one function the Mini App will reuse); migration 0049 (`users.telegram_id` unique, `telegram_username`). The ticket only works in the browser that started (it must match the `fk_tg_state` cookie), so a `/login/telegram?ticket=…` link sent to someone else does nothing; a signed-in website caller must send the CSRF header before Telegram is attached. Unlink is refused when there would be no way in (no email, and no phone that can sign in: phone sign-in is off in production). Website: Telegram button + "or" + email (secondary) on /login and /signup, `/login/telegram` (choice "I'm new" / "I already have an account with email", 20 s limit with Try again), Sign-in card on the parent and admin Account pages, texts uz/ru/en. Found on the way: `sel.needsSignup` skipped parents without email/phone (a Telegram-only parent would have missed consent and district) — fixed; toasts now also show on the sign-in pages. Checked by hand in Edge against a local server with `TELEGRAM_PROVIDER=fake` (sign up, sign in again, cancel, stale ticket, link to an email account). Live switch: deploy/README.md "Telegram login" (Bekzod: BotFather, then `.env.prod`). Not tried against the real Telegram yet (no bot). The button uses Telegram blue #2AABEE with white text (contrast 2.6:1, below WCAG AA; Telegram's own buttons look the same) — question Q23. uz/ru texts drafted by Claude: native-speaker check
- [ ] **Bekzod** — `B125` `check-dns.sh` stops `deploy.sh` on one stale DNS answer (found during B124, 28 Nov 2026)
  - Done when: a name counts as WRONG only if it is wrong on two tries a few seconds apart (one public DNS node kept the old parking address for `@` and stopped two deploys, while every other answer was right), and `deploy.sh` after the first start can go on with a warning once the certificates exist
  - Needs: —

### Founders' test fixes (29 Nov 2026)

On 29 Nov the founders tried the site as a parent and could not test it (plan days do nothing, no videos, no games
after the touch check, an error on the child page). Spec: `FlexiKeys_Founder_Test_Fixes_29_Nov_for_Claude_Code.md`.

- [x] **Bekzod** — `B126` Live-mode stubs removed, touch check saves (spec 1)
  - Done when: the list of stubs is in the note; a fresh child in live mode goes questionnaire → touch check → Save → plan with today's games; a test fails if a live page can show "not connected to the server"
  - Needs: —
  - Note (29 Nov 2026):
    - **Cause.** The live website still called the old server for child play, and six calls had no live version at all; each of those answered "Bu qism hali serverga ulanmagan" (`err.not_available`). The touch check's Save was one of them, so nothing was saved.
    - **Stubs found** (`lib/api/index.ts` answers `not_available` for any call without a live version): `saveAccessSettings` (touch check Save), `saveTries` and `addPlayTime` (every game), `ownWordsHints` (questionnaire P39), `deleteAssignment` (therapist), `setConsent("ai_processing")` (Privacy tab). Calls to addresses the new server does not have: child play `POST /children/{id}/session`, `GET /children/session`, `/sessions`, `/sessions/{id}/events`, `/activities/complete`, `/activities/progress`, `/activities/tasks`, `/rewards/*`, `/adaptive/profile`, `/aac/cards`, `/aac/events`, `/aac/compose-sentence`; the bell `GET /notifications` and `POST /notifications/read` (a 404 on every page); the therapist's notes, goals and recommendations (B131). And two that were silently lost: `updateChild` and `updateSupport` sent the old server's field names.
    - **Built.** Child play in live mode runs on the signed-in parent's session (the new server has no child sign-in): tries → `POST /children/{id}/tries`, game time → `/children/{id}/game-sessions`, the step to play from `GET /children/{id}/skills`; the theme world's coins, stars and cloud-shop stickers stay on the device (`lib/live/device.ts`, only for fun). Touch check Save → `PUT /children/{id}/access` plus a finished play-check run with "I helped" (`POST`/`PATCH /children/{id}/play-check`), then straight to the plan. The access settings set the access mode and the games' floors as in the demo (`accessFromCheck`, `lib/playcheck.ts`). Child settings and support → new `prefs` on the child (migration 0048, `PATCH /children/{id}` `{prefs: {avatar, uiLang, access, support}}`, merged). Own-words hints use the same keyword rule in both modes (`lib/hints.ts`). The bell stays empty in live mode (the server has no notifications yet). Live mode does not offer the AI consent (the server's assistant needs none).
    - **Fewer errors in the browser.** `GET /children` now says `hasPlan` and `hasAccessSettings`, so the website no longer asks for a plan or access settings that do not exist (a 404 each time). A new parent before the sign-up step and a signed-out browser no longer fire requests the server must refuse.
    - **Tests.** `src/lib/live/connected.test.ts`: every api call has a live version (except `resetDemo` and `deleteAssignment`, which no live page reaches), the live code never answers `not_available`, and every address the website calls exists in `apps/api/openapi.json` (only B131's four are listed as missing). Server: `tests/test_children_prefs.py`. `e2e/playcheck.e2e.ts` expects the plan after Save. Checked in live mode on this laptop: sign-up → questions → touch check → Save → plan; Play now → a game; the tries reached the server.
- [x] **Bekzod** — `B127` Child page error (spec 2)
  - Done when: the cause is in the note; both children open; a test covers a child with no touch check and a child with no plan yet
  - Needs: B126
  - Note (29 Nov 2026):
    - **Cause.** "Nimadir xato ketdi" under the child's name came from the "Play now" button: live `startChildMode` read `GET /children/{id}/consents` as the old server's list, but the new server sends one object per scope, so `.some` threw a TypeError and the button showed the general error (`err.generic`). The server logs had no 500s. B126 replaced that code (child play now runs on the parent's session and checks only that the child is in the family).
    - **One block, one error.** Each tab of the child page is wrapped in `BlockBoundary` (`components/BlockError.tsx`): a tab that fails to draw shows "This part did not load" with "Try again"; the header, Play now and the other tabs keep working. In live mode a child's plan or skill levels that fail to load show the same line in their own block only (`db.failed`, `sel.failed`), and "Try again" asks the server for that part again (`api.reload`).
    - **Unfinished steps.** No plan and the questions started: "Finish the questions" with Continue (the questionnaire where it stopped). A plan but no touch check: "Finish the touch check" with Continue (`/play/check`). No questions yet: the old "Answer the questions" card. Texts en/ru/uz in `messages/founders.ts`.
    - **Tests.** `e2e/child-page.e2e.ts` (desktop and tablet): Ali (a plan, no touch check) shows the touch-check card and Play now opens child play; Madina (no questions, no plan) opens with "Answer the questions", no touch-check card, and her Progress and Settings tabs open, all without an error text. `messages/areas.test.ts` now checks the new catalog. Unit tests, lint, typecheck and the parent browser tests pass (the dashboards text snapshots differ only in line endings on this laptop).
- [x] **Bekzod** — `B128` Day page, dates, why-no-exercises card (spec 3)
  - Done when: every day card opens its day; games play and return to the day; ticks persist; the right "why no exercises" card shows; dates are in words in all three languages; no overflow; works in mock and live mode
  - Needs: B126
  - Note (29 Nov 2026):
    - **Cause (nothing happened on a day card).** The plan's day cards were plain boxes with no link, and there was no day page. **Cause ("M11 29, Sun").** The cards used the browser's date names; browsers have no Uzbek month names and gave the weekday in English. **Cause (text off the right edge).** "Why this plan" had no wrapping for long words.
    - **Day page** `/parent/plan/<child>/<YYYY-MM-DD>`: the date in words, "Today", the time in all (games plus as much again for exercises, as the plan engine shares the day); the day's exercises, then its games (the order the engine builds a day in); "Start the day" opens the first item not done, then "Continue the day". An exercise plays its video right there (the existing player: no autoplay, "We did it", then easy / OK / hard). A game's "Play" opens that very game in child mode (its skill game at the highest tier the child may play, or for a theme-world kind its activity, e.g. "sentence" in level 15); when it ends, "Back to the day" leads out through the grown-ups' gate (rule: a child never leaves child mode alone) and the item shows a soft done tick. A day still to come can be opened and played; it says the ticks count on the day itself, and none are saved.
    - **Ticks** stay after a reload and on other devices: new `POST /children/{id}/done-games {day, index}` (201, twice = once, 404 no such game, 409 `not_yet`; stored in `tasks_done` like the exercises, no migration), and `GET /children/{id}/plan` games now carry `done`. A game's tick has no easy / hard (the PATCH answers 404). Mock mode: `db.gamesDone`.
    - **Why no exercises**: a doctor's hold → "Exercises are added once your doctor allows them." with "Update answers" (opens the questionnaire at its health questions, `?at=health`); no health consent → the existing line and Privacy; allowed but no physio-approved video yet → "Exercise videos are being prepared…". Never two cards; none for a games-and-My-Voice plan (autism only).
    - **Plan page**: the whole day card is a link with "Open the day →"; the games, then the exercises group under them; dates from our own table (`fmtPlanDay`: "29-noyabr, yakshanba", «29 ноября, воскресенье», "Sunday, 29 November").
    - **Found on the way.** In live mode starting child mode makes the parent pages send the browser to a bare `/play`, which can beat the day page's `/play?game=…`; the planned game is also kept in this tab's session storage until child mode closes (`PLANNED_KEY`).
    - **Tests.** `e2e/day-page.e2e.ts`: today's card → day page, video without autoplay, the tick stays after a reload; a planned game played to its end → back through the gate → tick, kept after a reload; a coming day can be tried but not ticked; the two "why" cards; uz and ru date words; no sideways scroll at 360 px on the plan and day pages, and the "Why this plan" text fits. `lib/format.test.ts` (date table), `features/play/planned.test.ts` (every game a plan can hold opens), server `tests/test_today_game_done.py`. `spec.e2e.ts` reads the new card parts. Checked in live mode against a local server: questions → touch check → plan → today's card → game → the tick is on the server. The touch-check test's hold time is 1250 ms instead of 1200 on this laptop (a known timing quirk; it passed earlier today).
- [x] **Bekzod** — `B129` Exercises page, admin upload, Cloudy overlap (spec 4)
  - Done when: Mashqlar always shows the cards; an uploaded and approved video plays there and in a plan; `docs/how-to-add-an-exercise-video.md` exists; Cloudy never covers content (every parent page at 360 px and 1366 px)
  - Needs: —
  - Note (29 Nov 2026):
    - **Cause (empty Mashqlar).** B115 listed only approved exercises in live mode; no video is approved on the server yet (production has none), so the page was empty. Now every exercise of the library is listed in both modes: an approved one plays and says "Checked by a specialist", the others say "Waiting for physio check" and cannot be played; the child's plan first ("In the plan"). A child under a doctor's hold gets one line at the top, the same text as the day page ("Exercises are added once your doctor allows them."); the cards stay to look at.
    - **Cause (Cloudy on the text and the first child button).** Cloudy rode his clouds and sat on buttons in front of the page with nothing checking what was under him. Now each frame the page is hit-tested under five points of his body; over text, a button, a field, a picture or a card he is not shown (opacity only), and comes back over free space. **Cause (switch cut off).** In production the header also has the Help button; between 400 and 1023 px the logo's word, Help and the long Uzbek "Cloudy harakatlanadi: Yoniq" did not fit, and at 400 px the sign-out button left the screen. Now the switch shows its words only from 1024 px (a round cloud button below), and the logo's word only from 640 px; Account keeps the switch with words.
    - **Found on the way (live).** After "Make the plan" the "plan ready" screen did not appear: the page went back to the last question. **Cause:** B126 starts a child's plan query only once the server says the child has a plan; that new query made the whole parent area show its loading spinner for a moment, which unmounted the questionnaire and lost its "plan ready" screen. Now the spinner covers the first load only; a page on screen stays while more data loads behind it (`RequireRole`).
    - **Admin upload, checked end to end against a local server:** upload link → file in storage → registered → the physiotherapist approves (the card shows "Approved by" with their name) → it plays on Mashqlar and is in a new child's plan (no safety block). How-to for the team: `docs/how-to-add-an-exercise-video.md`. There is no button yet for an admin to add a physiotherapist account (new task B132). `apps/web/public/demo/exercise-sample.mp4` is not in the repository, so the Vercel demo keeps its placeholder clips (skipped, as the spec allows).
    - **Tests.** `e2e/cloudy-space.e2e.ts`: on Overview, Plan, Games, Mashqlar, More and Account at 360 and 1366 px Cloudy is never drawn over content (sampled for 5 s per page) and the switch is whole; the switch fits at 11 widths from 360 to 1366 px in Uzbek. `e2e/exercises.e2e.ts`: the whole library is listed; a doctor's hold adds the line and keeps the cards. `e2e-live/exercises.e2e.ts`: an approved video against the real server is in the plan, plays from storage, and the other cards wait; it also checks the "plan ready" screen stays. Two tests were out of date after my own B127 and B128 and are updated: `e2e/therapist-form.e2e.ts` (the plan card's exercise lines are now `[data-plan=exercise]`) and `e2e-live/intake.e2e.ts` ("Finish the questions" card). Unit tests, lint, typecheck and the mock browser tests pass; on this laptop, as before, the dashboards text snapshots differ only in line endings and Edge reports a refused frame without the `chrome-error:` address (the `X-Frame-Options: DENY` and `frame-ancestors 'none'` headers are sent).
- [ ] **Bekzod** — `B132` An admin adds a physiotherapist (or other staff) account in the browser (found during B129, 29 Nov 2026)
  - Done when: Admin → Users has an "Add" form (email and role) that calls `POST /admin/users`; the new person can sign in; `docs/how-to-add-an-exercise-video.md` points to it
  - Needs: —
- [x] **Bekzod** — `B133` The pricing page lacked the 299 000 so'm / 3 months offer (found during B130, 29 Nov 2026)
  - Done when: `/pricing` shows the offer (30 days free, then 299 000 so'm for 3 months) above Free and Pro, in uz, ru and en
  - Needs: —
  - Note (29 Nov 2026): **Cause.** B114 put the offer on the landing page and in the parent's Billing, but the pricing page was not in its list, so it still showed only Free and Pro at 49 000 so'm. Now an "Our offer" card above them reads the same `OFFER` numbers and the same offer line (no new texts). Test: `e2e/founder-fixes.e2e.ts` (B133) and journey 1.
- [x] **Bekzod** — `B134` The sign-up step's Terms and Privacy links answered 404 (found during B130, 29 Nov 2026)
  - Done when: no request on the sign-up and consent screens answers 404
  - Needs: —
  - Note (29 Nov 2026): **Cause.** The links were `next/link`, which loads the next page's data ahead (`/terms?_rsc=…`). `/terms` and `/privacy` live under the marketing pages' own root layout (`[locale]`), and that ahead-of-time load from an app page answered 404 (the page itself opened fine). Now they are plain links that open a new tab (they did already), so nothing is loaded ahead. Test: `e2e/founder-fixes.e2e.ts` (B134); every journey also fails on any 4xx/5xx.
- [x] **Bekzod** — `B135` The quick start lost answers offline (found during B130, 29 Nov 2026)
  - Done when: offline in the quick start, Next waits with the "You are offline" message, the answer stays on the phone, and it is saved when the connection returns
  - Needs: —
  - Note (29 Nov 2026): **Cause.** B120 made the full questionnaire safe offline, but the quick start (B103, the way most parents start) was a separate screen without it: offline, Next tried the server and showed "Something went wrong", and a page reload lost what was typed. Now it keeps the same phone draft as the full questionnaire, Next waits offline, and the open screen is saved when the connection returns. Test: `e2e/founder-fixes.e2e.ts` (B135) and journey 11.
- [x] **Bekzod** — `B136` "Finish the questions" opened the long questionnaire at section 1 (found during B130, 29 Nov 2026)
  - Done when: a parent who stopped in the quick start goes back into it, at the screen where they stopped
  - Needs: —
  - Note (29 Nov 2026): **Cause.** B127's "Finish the questions" card (child page, no plan yet) always opened the full questionnaire, whose section 1 asks height, weight and more that the quick start never asked; a parent who stopped halfway through the 2-minute start had to begin the long form. Now, for a round on the new questionnaire, the card opens the quick start, which resumes at its first open screen (P1–P41 rounds keep the full questionnaire). Tests: `e2e/founder-fixes.e2e.ts` (B136), `e2e-live/intake.e2e.ts` (against the real server).
- [ ] **Bekzod** — `B130` End-to-end tests and phone check (spec 5)
  - Done when: `npm run e2e` and `npm run e2e:live` both pass with zero failures and zero skips; the phone check is in the report
  - Needs: B126–B129
  - Note (29 Nov 2026):
    - **The 11 journeys** (`e2e/journeys/journeys.e2e.ts`, mock mode, in Uzbek; journey 1 also in ru and en), each at 360 × 800 (`phone` project) and 1366 × 768 (`laptop`): 1 sign up from the landing and pricing pages (the offer line, 299 000 and 49 000 so'm, the consent is required), log out, log in; 2 the quick start → touch check → today's card; 3 the week tabs, every day page and back, a planned game played to its end → the parent gate → ticked, kept after a reload; 4 a day's approved video plays (no autoplay), "Bajardik" ticks it, "How did it go?" stays after a reload; 5 a seizures answer: no exercise in the saved plan, the day says why; 6 Mashqlar for each kind of child (a plan, no plan, a doctor's hold); 7 the Games page links every game, and each of the 39 games' step 1 played to its end with presses only; 8 every tab of the child page for Ali and Madina; 9 every More page, and Account's colour, style and Cloudy switches kept after a reload; 10 two children on Plan, Mashqlar and Games; 11 offline in the quick start and in a game: nothing lost, saved when back.
    - **Every journey fails on** a console error, a page error, any 4xx/5xx answer (except 401 before sign-in), "Nimadir xato ketdi" / "Bu qism hali serverga ulanmagan" (in all three languages), a text key shown instead of its words, or sideways scroll (`e2e/journeys/guard.ts`). The quick start is answered from the questionnaire's own content in the page's language (`e2e/journeys/quick.ts`), so the tests hold no Uzbek words of their own.
    - **Zero skips.** The desktop-only tests used `test.skip(project !== "desktop")`; they are now tagged `@desktop` and the tablet project leaves them out (`grepInvert`), so a run lists no skipped test. The legacy skipped email sign-up test in `flows.e2e.ts` is removed (B124 replaced it). The live tests answered P1–P41, so the server had to run with `INTAKE_QUESTIONNAIRE=p41` and the test of the new questionnaire skipped itself. They now take the quick start on the server's default questionnaire, as in production (`e2e-live/helpers.ts` `childStep` / `childWithPlan`), and CI starts the server without the setting. `e2e-live/voice.e2e.ts` is removed: the P39 voice note exists only in P1–P41 rounds, which a server on the default questionnaire never starts; the server side stays covered by `apps/api/tests/test_intake_voice.py`. Live tests out of date since B118 (toasts), B124 (email accounts have no phone: the Home Kit test types one) and the folded optional questions are updated.
    - **Found and fixed (each its own task and test):** B133 pricing page without the offer, B134 Terms / Privacy links answering 404, B135 the quick start losing answers offline, B136 "Finish the questions" opening the long questionnaire.
    - **Runs (this laptop, Edge):** mock journeys and fix tests 108 passed; live 20 passed. On this laptop the live run once failed 7 sign-ins when everything ran at once: the local Redis container timed out (`redis.exceptions.TimeoutError`); the same 7 pass when run alone.
    - **Phone check (5.3):** journeys 2, 3 and 7 by hand on Bekzod's Android (Chrome) at flexikeys.org; it needs Bekzod's phone.
  - BLOCKED: the hand check on a real phone (spec 5.3) needs Bekzod: journeys 2, 3 and 7 on his Android; write what looks odd (slow screens, small buttons, sound, layout) in the report.
- [ ] **Bekzod** — `B131` The therapist's notes, goals and recommendations on the new server (found during B126, 29 Nov 2026)
  - Done when: a linked therapist can add a note (shown to the parent or not), a goal (and tick it) and a recommended game in live mode, and remove a recommendation; `NOT_ON_SERVER_YET` in `src/lib/live/connected.test.ts` is empty
  - Needs: —

### Update 5 (29 Nov 2026)

Spec: `FlexiKeys_Update5_Sky_and_Valley_Look_for_Claude_Code.md` (Bekzod). Every point has a decision; build what is written.

- [x] **Bekzod** — `B137` Two soft schemes as tokens, new default (spec 2)
  - Done when: `sky_soft` and `valley_soft` exist with the spec's values; contrast and no-raw-colour tests pass for both; the landing page, sign-up and new accounts use Clear sky — soft; accounts on the old default move to it; Account lists the two first, Clear sky — soft marked "Default", and the choice is remembered
  - Needs: B126–B130 (B130 is done except the hand check on Bekzod's phone, which waits on him)
  - NOTE: design screenshots missing (`docs/design-2026-11-29/` is not in the repository); built from the spec.
  - Note (30 Nov 2026):
    - `lib/theme.ts`: the two schemes in their own block (`SOFT`, after the 19 Nov palette, which stays the demo's). The spec's names map onto ours: `--sky-top` / `--sky-bottom` → new `skyTop` / `skyBottom`, `--primary` → `accentText`, `--btn-a` / `--btn-b` → `btnA` / `btnB`, `--edge` → `edge`, `--cloud-shade` → `cloudyShade`; new tokens `activeA`, `activeB`, `chipBg`, `chipInk`, `glow`, `tile1`–`tile4`. The older schemes get those new tokens from their own colours (page gradient = their two sky colours, chip = their pale hill wash and accent text…), so they look as before. The tokens the spec does not list (hills, trees, line, sun…) are ours, in the same blues and greens; nothing orange (a test checks every colour's hue).
    - **One colour changed for contrast:** Clear sky's primary is `#2361A5`, not `#2463A8`: the spec's value is 4.45:1 on the sky's top colour `#BFE0FA`, under 4.5:1 for text. Green valley's values all pass.
    - **Dark mode:** the spec gives light values only, so the two soft schemes show Sky's and Mint's dark sets in dark mode.
    - **Default:** `DEFAULT_SCHEME = "sky_soft"`: new accounts, the page before the saved look loads, the landing page, and now also sign-up and log-in (fixed look, before the first paint too). A look saved before this change and still on Warm Hills (the old default) moves to Clear sky — soft once; looks are saved with a version (`v: 5`) from now on, so a parent who picks Warm Hills again keeps it. Other saved schemes stay.
    - Account → Appearance lists Clear sky — soft ("Default") and Green valley — soft first. New texts in en / ru / uz (uz drafted 29 Nov 2026 — native-speaker check, B44).
    - Tests: `lib/theme.test.ts` (15 sets, the spec's values, the new contrast pairs, nothing orange), `lib/appearance.test.ts` (default, the one-time move, sign-up and log-in), `e2e/look.e2e.ts` (landing, sign-up, log-in and parent pages; Account order, Default mark, remembered choice).
- [x] **Bekzod** — `B138` Sky scene and glass surfaces (spec 3)
  - Done when: every parent page and the landing page sit on `SkyScene` in both schemes; only the main panel uses `backdrop-filter` (with the solid fallback); Sharp turns the blur off; child play screens have no scene
  - Needs: B137
  - Note (30 Nov 2026):
    - `components/SkyScene.tsx` + `globals.css` ("Update 5 look"): sky gradient, sun glow, three blurred clouds drifting 60 px over 16 s (transform only; reduced motion and the calm screen stop it), and the floor: a cloud bed (Clear sky) or three hills with two trees (Green valley). Drawn by the parent layout and the public pages' layout (`app/[locale]/layout.tsx`); the play screens have no scene (an e2e test checks).
    - Everything new is scoped to the two soft schemes in light mode, so the older schemes and dark mode look as before (their own scenery and cloud background stay; the new scene is hidden there). In the soft schemes the old hills foot and the background clouds are hidden, because the scene replaces them.
    - Wide screens: one frosted main panel (radius 40, 16 px from the window edges) behind the menu and the page. It is the only `backdrop-filter`; without support, and in Sharp, it is solid white at 92 %. The header has no blur in these schemes (a nearly solid white bar on phones).
    - Cards: white at 60 %, radius 32, no border, a soft ink-tinted shadow; Sharp: solid white with a 1 px outline. Today's day card: a soft 2 px ring. Main button: pill, gradient, a 4 px lower edge and a coloured glow, down 3 px when pressed. Menu: the active item is an activeA → activeB pill with a glow. Week tabs: a see-through track, the chosen tab white.
    - `lib/styles.test.ts`: the blur allow-list now includes the scene's clouds, cloud bed and far hill, and the main panel.
- [x] **Bekzod** — `B139` White Cloudy, float, sparkles, bubble (spec 4)
  - Done when: the white cloud shows in every scheme with the scheme's shade; float, sparkles and the plan page's bubble work and stop with reduced motion and the "Cloudy moves" switch; nothing is covered
  - Needs: B137
  - Note (30 Nov 2026):
    - `components/Cloudy.tsx` `WhiteCloud`: the spec's drawing (viewBox 200 × 140), one radial gradient per instance (`useId`), white → `--cloudyShade`, no outline, light spot, cheeks, a soft drop shadow. The four faces (happy = the spec's closed eyes and smile; wow, wink, laugh redrawn for this shape) are in `--cloudyFace`, not `--ink`: in dark mode `--ink` is light and would vanish on his white body; `--cloudyFace` is the scheme's ink in light mode. `var(--cloudyShade)` works as a `stop-color` through `style` (Edge/Chrome checked; no prop needed).
    - The cloud form is this drawing in every scheme; the animal forms are unchanged (the puffs fade out, the white cloud grows in, and back). The sidebar / header logo uses the same drawing, 46 px wide.
    - Float (12 px, ±2°, 5 s) and three twinkling stars (`spark1–3` tokens: #F2C94C, #B8A6FF, #F2A6BF) on the roaming Cloudy. "Cloudy moves: Off" (`data-still`) and reduced motion stop both and hide the stars.
    - Plan page: `features/parent/CloudyHello.tsx`, a white Cloudy with a white bubble next to the headline, one line from today's plan with real counts (plural forms by `Intl.PluralRules`). It sits in the page, so it never covers content. No items today: nothing drawn. New uz text drafted 29 Nov 2026 — native-speaker check (B44); ru plural forms also want a native check.
    - Tests: `e2e/look.e2e.ts` (white cloud, three stars, the bubble's text, Off and reduced motion stop them); `cloudy-space.e2e.ts` still green.
- [x] **Bekzod** — `B140` Plan and day pages in the new look, game pictures (spec 5)
  - Done when: the plan and day pages have the new headline, today's card with tiles, the small day cards, in both schemes at 360 and 1366 px; every tile and card opens the right place; every game kind has a picture or the star (`gameIcons.tsx`)
  - Needs: B138, B139
  - Note (30 Nov 2026):
    - Plan page: the headline "What shall we do at home today?" (en / uz / ru from the spec), under it the date in words, each child with a plan day today and the day's time ("about 20 min"); Cloudy's bubble (B139) under it.
    - `features/parent/PlanTiles.tsx`: today's card (the date, the "Today" chip, "Start the day", a tile per item: 4 per row on a laptop, 2 at 360 px; exercises first, then games, as on the day page). A tile is a link to its item on the day page (`#ex-<id>` / `#game-<n>`). The week list is now small day cards (a calendar icon on a `--tileN` colour, the date, "2 games · 3 exercises", an arrow; the whole card is the link). The games' and exercises' names now show on today's tiles and on the day page, not on every week card (the spec's small cards). Today's card is on the child page's plan tab too (the same `PlanTab`).
    - An exercise tile's time: the plan gives the exercises as much time as the games (the day page's total), split evenly between them.
    - `features/parent/gameIcons.tsx`: a picture made of simple shapes for 20 game kinds (all the plan's kinds, and paint, maze, puzzle, Find / Grow Cloudy), in tokens only (primary, the three sparkle colours, tree green, white). Any other kind: a neutral star.
    - Day page: the same tiles, bigger (picture area 110 px), one per row on phones; the exercise tiles keep their video and "We did it".
    - Tests: `e2e/day-page.e2e.ts` (headline, tiles, their links and anchors, pictures and the star; the day cards' counts in en / uz / ru). `spec.e2e.ts` reads each day's exercise count from the card (`data-exercises`); `journeys.e2e.ts` and the day tests find a day by its card (`data-plan-day`), as today's card links to the same day.
- [ ] **Bekzod** — `B141` Phone and speed check (spec 6)
  - Done when: Lighthouse mobile on the landing and plan pages: performance 85 or more, largest paint under 2.5 s (numbers before and after in the note); scrolling smooth with 4× CPU slowdown; end-to-end tests pass in both new schemes; screenshots in the note
  - Needs: B137–B140

### First exercise videos (30 Nov 2026)

The video team's first batch (26 Nov 2026): 18 videos in Russian and Uzbek, made for their own 102-exercise
"Activity Library" (IDs H01…G04, `video_map.csv`). The site keeps its 39 exercises for now (Bekzod, 30 Nov 2026); the
videos that fit one of them go in, the others wait until the library grows.

- [x] **Bekzod** — `B142` Add the first real exercise videos to the live server, waiting for physio review
  - Done when: `app.cli add-video <exercise> <uz|ru|en> <file.mp4> [seconds]` stores a file and registers it as
    "waiting for review", the same as an admin's upload (test in `test_videos_register.py`); the 7 matches below are on
    the live server in uz and ru and in the physio's queue; no family sees them before approval (product rule 3)
  - Needs: —
  - Matches (the physiotherapist checks each one with its tags): `bridge` = L04 Bridge; `sitting_balance` = S04
    Sitting balance; `open_close_hand` = W04 Open and squeeze the fist; `tummy_time_toy` and `tummy_time_reach` = H01
    Tummy time head lift; `rolling_side` = R03 Roll over; `sit_to_stand` = L01 Squats holding hands ("lean forward,
    nose over toes", the same cue).
  - Note (30 Nov 2026): the live server updated to main (06be576, deploy.sh; it was on deploy-prod from 28 Nov). The
    14 files (7 exercises × uz, ru) are in storage, all `waiting_review`, with their real lengths. The copies the
    server got them from are in `/home/deploy/videos-2026-11-26/` (can be deleted). There is no en version yet.
- [x] **Bekzod** — `B145` No demo accounts on the real site's login page
  - Done when: /login on the live site (NEXT_PUBLIC_API_MODE=live) has no "Demo accounts" box; the demo still has it;
    a live end-to-end test checks it
  - Needs: —
  - Note (30 Nov 2026): found by Bekzod on flexikeys.org. The login page always passed `showDemos`; on the real site
    the buttons asked the server for a code to parent@demo.flexikeys.org and the others, which nobody owns.
- [ ] **Bekzod** — `B143` A physiotherapist account on the live server, and the review of B142's 14 videos
  - Done when: the physiotherapist signs in by email, approves or sends back each video; approved ones play on Mashqlar
  - Needs: B142, the physiotherapist's email
  - Note (1 Dec 2026): the review of the 14 was done outside the app: Bekzod said the therapists who made them
    approved them, and asked for them to be shown. All 14 marked approved on the live server (a review note and an
    audit entry each, no reviewer account). Still open: the physio account, for later videos.
- [ ] **Bekzod** — `B144` The other 12 videos of the first batch (H05, K01, K03, P04, R05, S08, S09, ST02, ST05, U06,
  W02, W10 not yet used)
  - Done when: the library has an exercise for each (tags from the physiotherapist), and its video is added as in B142
  - Needs: the video team's library data (uz/ru titles, tags, conflicts) for those exercises
- [x] **Bekzod** — `B146` Mashqlar lists only the videos that can be played now; play opens them full screen
  - Done when: the Exercises page shows only exercises with a video approved in the page's language (none: one line
    says so); tapping play opens the video full screen at once (iPhone: its own full-screen player); e2e tests check it
  - Needs: —
  - Note (1 Dec 2026): asked by Bekzod after the 14 videos went live; the page in English showed every card as
    "Waiting for physio check", as there are no en videos.

### Update 6: Bekzod's feedback on the games (2 Dec 2026)

From `FlexiKeys Update 6.docx` (Bekzod, 2 Dec 2026, 16 points with screenshots). Website only; no server change.

- [x] **Bekzod** — `B147` After sign-up the parent lands on the welcome screen (/parent), not in the questionnaire
  - Done when: a new account's details form goes to /parent; the "Start, 2 minutes" button still opens the questionnaire; the e2e tests that sign up expect /parent
- [x] **Bekzod** — `B148` Cloudy over text or a card turns misty (faded, soft blur) instead of vanishing
  - Done when: `.fk-cloudy[data-misty]` (opacity 0.55, blur 2.5 px, behind the content) replaces opacity 0; `cloudy-space.e2e.ts` checks he is never invisible; the blur allow-list has the new rule
- [x] **Bekzod** — `B149` Find Cloudy: a tap on Cloudy himself counts as a tap on his cloud
  - Done when: while he can be seen and the child may choose, pressing him is the right answer; scanning keeps to the clouds
- [x] **Bekzod** — `B150` The round's Next / Done button: the Enter key presses it; a calm look
  - Done when: Enter presses it wherever the focus is (not in a text field), except with switch scanning (which owns Enter); it fades in at its own size (no pop), and asks to be pressed with a soft solid ring that fades in and out (no dashed outline, no growing ring, which drew stripes and grid lines)
- [x] **Bekzod** — `B151` Star path: stars, not dots (soft rounded tips); In order: each picture's word is said as it lights up
- [x] **Bekzod** — `B152` Sorting: no star in "Nature" (children take it for a toy)
- [x] **Bekzod** — `B153` Listen and find: the word is heard after "Listen and find"
  - Note: the try-out page (/demo/games) dropped the "queue" flag, so the word cancelled the instruction and Chrome/Edge often dropped both. Child mode was right. A device with no voice for the language (most have no Uzbek one) now shows the word.
- [x] **Bekzod** — `B154` Maze: every maze moves the cloud with up / down / left / right buttons (was only from 6×6)
- [x] **Bekzod** — `B155` Puzzle: a "Help me" button shows the hint at once (the right place glows, or Turn)
- [x] **Bekzod** — `B156` Follow the Fish: the first swim glides (the fish jumped: the first move had 0 ms)
- [x] **Bekzod** — `B157` "Watch how to play" before Card Pairs and Secret Rule; Secret Rule says its rule
  - Done when: a short example plays by itself the first 3 times on a device (`fk_howto_<kind>`), with "Let's play!"; Secret Rule says the rule with every card ("Put it under the card with the same colour"), shows it as a badge, and starts a change with "New rule!"
  - Note: this changes the games spec (§6.3 said the rule is never said). The parents' line on /demo/games still says "Finds a hidden sorting rule" (server content, `games.json`); change it with the next content update. New uz / ru text drafted 2 Dec 2026, native-speaker check (B44).
- [ ] **Bekzod** — `Q22` Picture stories is listed under Attention; Bekzod asks whether it is a Memory game. Moving it changes which skill level its tries count for (and the server's content). Decide with the physiotherapist.
  - Needed for: nothing (it stays in Attention until answered)

### New look, clean backend and the 11 Dec leftovers (15 Dec 2026)

The spec is `docs/agents/task-file.md`; where the work stands is in `docs/agents/PROGRESS.md`. Order: B169, B173, B174,
B175, B170, B171. B172 (the games' look) is part of B173.

- [x] **Bekzod** — `B169` Endless loading after the questionnaire: plan without AI in the request, safe retry, no endless spinners (spec: docs/agents/task-file.md Part 0B; do FIRST, before B173)
  - Done when: see Part 0B "Done when (B169)"
  - Needs: —
  - Note (15 Dec 2026): `/parent` for a family with one child makes 5 requests before its content (21 before), 10 in all. Measured on a local server with Slow 4G and a 6× slower processor, at phone size: the longest spinner without a message was 3.6 s; the finish request took 0.6 s with AI_PLAN on (no AI key, so no real AI call). Not measured: a real phone, the server's own log (Step 0). New uz / ru text needs the native-speaker check (B44).
- [ ] **Bekzod** — `B176` The therapist's form rebuilds the plan with the AI inside the request (`therapists/form.py`): move the AI part to the background, as B169 did for finishing the questionnaire (15 Dec 2026)
  - Done when: saving the form answers in under 2 s with AI_PLAN on; the AI's plan replaces the rules' plan later through `plans/refine.py`; saving twice makes no second plan
  - Needs: B169
- [ ] **Bekzod** — `B173` New look for the whole site: calm but fun (Duolingo/Lumosity feel), built on branch redesign, shown on localhost, merged only after Bekzod's yes (15 Dec 2026)
  - Done when: every page in the new look in uz/ru/en, phone + tablet + desktop; product rules and accessibility tests green; Lighthouse not worse than the baseline; Bekzod said yes on localhost
  - Needs: B169
- [x] **Bekzod** — `B181` Ground work for a parallel backend clean-up: app/core/, one public door (service.py) per module for what others use, a test slot per agent, an architecture test; API and database unchanged (17 Dec 2026)
  - Done when: no module imports another module's router; tests/test_architecture.py green; FK_TEST_SLOT=1 and =2 suites can run at the same time; openapi.json unchanged; gates green
  - Needs: B169
- [x] **Bekzod** — `B174` Clean backend: same FastAPI + PostgreSQL, routers / schemas / services / repositories per module, documented; API and database unchanged (15 Dec 2026) (spec: docs/agents/backend-task-file.md)
  - Done when: openapi.json unchanged, `alembic check` clean, all tests, ruff and mypy green, docs/architecture.md explains the code
  - Needs: B181
- [x] **Bekzod** — `B182` The data export (`GET /children/{id}/export`) answers 500 when the child's name has a Cyrillic letter or the Uzbek ʻ: the name goes into the `Content-Disposition` header, which takes only Latin-1 (`privacy/router.py`); the tests only use "Ali" (found 17 Dec 2026)
  - Done when: the export works for "Мадина" and "Gʻulom", with a test for both
  - Needs: —
- [ ] **Bekzod** — `B183` `billing.extend` has no lock: two payments for one family in the same moment can count as one month. Today only the simulated payment and the admin's extra Pro days use it; fix before real online payments (found 17 Dec 2026)
  - Done when: two payments at the same time give two months, with a test
  - Needs: B174
- [ ] **Bekzod** — `B184` Nothing writes the table `fixed_level` ("the therapist fixed this level"), but plans read it: build the therapist's button or remove the table's use (found 17 Dec 2026)
  - Done when: Bekzod decided which, and it is done
  - Needs: B174
- [x] **Bekzod** — `B185` The data export gives the parent the therapist's section L, also the GMFM percentages (L3). That breaks product rule 1 and the IQ6 spec ("No scores, percentages or comparisons shown to parents"). It also gives the owner the words of the helper's and the therapist's own chats, which `/children/{id}/chats` hides (found 17 Dec 2026)
  - Done when: Bekzod decided what the file holds; section L is not in it as scores; a test proves it
  - Needs: —
  - Note (17 Dec 2026): Bekzod said yes: section L and other people's own chats are not in the file
- [x] **Bekzod** — `B186` Health consent taken back: the server only records it. The plan keeps its exercises, the assistant's AI is still told the condition, the therapist's form still shows the parent's answers, and the answers stay stored. Spec §4: without it games and Find help only; the privacy page says the use stops at once (found 17 Dec 2026)
  - Done when: after taking it back there are no exercises in the plan, the condition does not go to the AI, the therapist does not see the parent's health answers, and the stored answers are handled as Bekzod decided; a test for each
  - Needs: —
  - Note (17 Dec 2026): every use stops now (plan with games only, AI, therapist's form, answers-in-use; tests/test_health_consent.py), and starts again when the consent is given again. Bekzod decided on 20 Dec 2026: delete the stored health answers (A), and let the parent answer again at once. To do after B174 wave 4, because it touches intake
  - Note (21 Dec 2026): the server part is ready on branch `b186-health-answers`, not merged: deletes the answers of every round and their files, opens the last round again when the consent is given again, and gives no exercises until the health answers are there. It waits for the website: today one tap on the switch takes the consent back without a question, so it needs a window that says the answers are deleted for good, a card that leads to the questions after giving it again, and the privacy page text
  - Note (21 Dec 2026): done with Bekzod's yes: the window, the card, the health answers kept on the phone, the day and exercises pages, the privacy page in uz, ru and en (e2e/health-consent.e2e.ts, e2e-live/questionnaire.e2e.ts). Open: a native speaker reads the new Uzbek texts
- [ ] **Bekzod** — `B187` The privacy page and the delete dialogs do not say that Home Kit orders stay after the account is deleted, with the phone, address and encrypted allergy answer (kept for accounting, spec §19). Change the text, or clear these fields when the account is deleted (found 17 Dec 2026)
  - Done when: Bekzod decided which; the texts in uz, ru and en and the server say and do the same
  - Needs: —
  - Note (17 Dec 2026): Bekzod chose to clear. The server does it every night for orders that are delivered or cancelled and whose family is deleted. Open: the privacy page does not name Home Kit orders at all (`apps/web/src/messages/launch.ts`); add it when the website may change again
- [x] **Bekzod** — `B188` A birth date typed into the assistant as 1.5.2019, 01/05/2019 or "1 May 2019" goes to the AI: `without_child` knows only two ways to write it (found 17 Dec 2026)
  - Done when: the usual ways to write the date in uz, ru and en are taken out, with a test
  - Needs: —
- [x] **Bekzod** — `B189` When a helper's or therapist's account is deleted, the voice and clips they recorded stay with the other family's child, without the person's name. Keep or delete? (found 17 Dec 2026)
  - Done when: Bekzod decided, and the server and the privacy page do and say the same
  - Needs: —
  - Note (20 Dec 2026): Bekzod decided: delete the voice (My Voice cards and the questionnaire's voice note), keep the clips. To do after B174 wave 4, because it touches intake
  - Note (21 Dec 2026): the server does it (tests/test_delete.py). The privacy page says it too
- [x] **Bekzod** — `B190` Sign-in, old bugs found in the B174 review: (a) `/auth/phone/start` took Arabic or full-width digits, and each way of writing got its own limit of codes; (b) characters outside ASCII in the second step, the Telegram `state` or the CSRF value gave a 500 instead of the normal refusal; (c) guesses of a code sent at the same moment got more than 5 tries (found and fixed 20 Dec 2026)
  - Done when: each is fixed with a test, and openapi.json is unchanged
  - Needs: —
- [ ] **Bekzod** — `B191` One uploaded film can be added as two clips; deleting one removes the file of both, and the other stays in the list with a dead link (found 20 Dec 2026)
  - Done when: the same file cannot be added twice, with a test
  - Needs: —
- [ ] **Bekzod** — `B192` Bookings: when the family cancels at the moment the clinic confirms, the visit ends as confirmed; when a clinic deletes a free time, its cancelled bookings vanish from the family's list, and so would one booked at that same moment, without telling the family (found 20 Dec 2026)
  - Done when: the booking row and the free time are locked before the decision; a cancelled booking stays in the family's list; tests
  - Needs: —
- [ ] **Bekzod** — `B193` The admin's switch `ai_assistant` only hides the assistant on the website: the server still answers, and the AI still costs money. An installed Android app would not stop either. `ai_weekly_reports` is the same (found 20 Dec 2026)
  - Done when: with the switch off the server refuses with a code it already has (503 `ai_unavailable`), but emergency words still get the 103 answer; a test
  - Needs: —
- [ ] **Bekzod** — `B194` Small server errors (500) that should be a clear refusal: `/places` with `lat=inf`; an admin's place with an unknown clinic; two reports of one place by the same person at the same moment. And `test_today_videos` fails when the `test_videos_*` files run before it (found 20 Dec 2026)
  - Done when: each has the right answer and a test; the test passes in any order
  - Needs: —
  - Note (21 Dec 2026), more of them: two first answers of a round or two presses on "new round" at the same moment; Done tapped while the worker changes the plan; a round from before B75 with I8 answered and I8_place empty can never start its next round; POST /done with a day beyond 2147483647
- [ ] **Bekzod** — `B195` An unhandled database error writes its values, so also an email or a phone number, into the server's log (found 20 Dec 2026)
  - Done when: such an error leaves no personal data in the log, with a test
  - Needs: —
- [ ] **Bekzod** — `B196` Visit reminders: if one SMS fails, the families before it get theirs again 5 minutes later, because the marks are saved only at the end. No effect while `BY_SMS` is off (found 20 Dec 2026)
  - Done when: each reminder is marked as soon as it is sent, with a test; before `BY_SMS` is turned on
  - Needs: —
- [ ] **Bekzod** — `B197` The answers to the daily questions never reach the next round of questions: all 8 in `daily.json` update P18-P31, and the questionnaire of 16 Oct 2026 (the default) has none of these ids. The spec asks for small updates between the 3-month rounds, and the text of PUT /daily in openapi.json promises them. The tests do not see it, because they use p41 (found 21 Dec 2026)
  - Done when: each daily question updates a question of the new questionnaire, or the promise is gone; a test with the new questionnaire
  - Needs: Bekzod (and the physiotherapist for which question updates which)
- [ ] **Bekzod** — `B198` Product rule 2: "Not sure" counts like "No" for C12 (the child lost a skill), DS2 (heart) and E3 (pain), and "Not sure" to B6 (seizures) only takes out hard exercises. TASKS.md (IQ3) wants the cautious choice. The website shows "Not sure" on all of them and has the same rule (`intake/bridge.py`, `questionnaireBridge.ts`, the shared example cases) (found 21 Dec 2026)
  - Done when: the physiotherapist decided for each of the four, and the server, the website and the example cases do the same; a test for each
  - Needs: the physiotherapist
- [x] **Bekzod** — `B199` An answer sent while another phone finished the same round was saved and looked used, but the plan never saw it (found and fixed 21 Dec 2026)
  - Done when: such an answer gets 409 round_finished; a test
  - Needs: —
- [x] **Bekzod** — `B200` A child saved with a longer name ("Ali Vali"): when the parent wrote only "Ali" in the chat, the name went to the AI. Live since the deploy of 21 Dec (found and fixed 21 Dec 2026)
  - Done when: the whole name and each word of it are taken out, also without -jon or -xon; tests
  - Needs: —
- [ ] **Bekzod** — `B201` Still sent to the AI when a parent types it in the chat: the child's name with a Russian ending in Latin letters ("Timura", "Madiny"), the name of a brother, a sister or the parent, a phone number, an email address (found 21 Dec 2026)
  - Done when: all of them are taken out, with tests, and usual words and numbers ("time", "10 minutes") stay
  - Needs: —
- [ ] **Bekzod** — `B202` Assistant chat: a question and its answer with the same saved time can come in the wrong order, on the screen and in what the AI gets (found 21 Dec 2026)
  - Done when: the question always comes first, with a test
  - Needs: —
- [ ] **Bekzod** — `B203` Product rule 2: the weekly summary and the plan explanation written by the AI are not checked for forbidden movements, as the chat's answers are. The AI gets only numbers and the plan's goals there, so the risk is small (found 21 Dec 2026)
  - Done when: a text that names a forbidden movement is replaced by the fixed sentence, with a test
  - Needs: —
- [x] **Bekzod** — `B204` Product rule 6: an invite that the family stopped at the same moment as the therapist accepted it became active; two therapists with one code both got a yes; one therapist could get two shares of one child (found and fixed 21 Dec 2026)
  - Done when: the invite is locked and read again before it is accepted; a test for each
  - Needs: —
- [ ] **Bekzod** — `B205` A therapist invite that ran out after 7 days still blocks a new invite to the same person (409 already_invited), counts for the limit of 5, and the family's list still says "invited", until the owner stops it (found 21 Dec 2026)
  - Done when: an invite that ran out blocks nothing and the list does not call it open, with a test
  - Needs: —
- [x] **Bekzod** — `B206` Games: two devices that send tries of one child at the same moment. All tries are stored, but the skill level counted only a part of them (4 of 7), and for a new child one device got a 500. The first /skills and /games of a new child at the same moment give a 500 too (found 21 Dec 2026)
  - Done when: the child's level rows are made once and locked before they change, with a test for each case
  - Needs: —
- [x] **Bekzod** — `B207` Games and My Voice, cases our own website cannot send, but an app could: the same try twice in one batch moves the level twice; a try time without a time zone gives a 500 and the batch is lost; a card change with an empty field or an unknown recording fails after the old photo is already deleted (found 21 Dec 2026)
  - Done when: each try counts once; a time without a zone gets 422; old files go only after the commit; tests
  - Needs: — (before the Android app)
- [x] **Bekzod** — `B208` Assistant: when the first of two AI calls worked and the second failed, its cost is not written down, so the month's budget counts too little; when the chat is deleted while the AI is thinking, the answer is a 500 (found 21 Dec 2026)
  - Done when: every AI call that was paid for is counted; the deleted chat gives a clear answer; tests
  - Needs: —
- [x] **Bekzod** — `B209` Five website tests are out of date, so ci-web is red on every push and a new error would not be seen: dashboards (2), questionnaire (B76), seo (language of the page), therapist-form (an excluded exercise) (found 21 Dec 2026)
  - Done when: each test checks what the page does today, and ci-web is green
  - Needs: —
- [ ] **Bekzod** — `B210` Product rule 1: the AI in the chat is told "never diagnose", but nothing checks its answer for a diagnosis, a percentage or a comparison with other children (found 21 Dec 2026)
  - Done when: such an answer is replaced by a safe one, as for product rule 2, with a test in uz, ru and en
  - Needs: —
- [x] **Bekzod** — `B180` Ready for the Android app (spec: docs/agents/backend-task-file.md, "B180"): `GET /app/config` without signing in (oldest and newest app version, what is on), and tests that a whole visit works with the tokens in the answers, by email and by Telegram (21 Dec 2026)
  - Done when: openapi.json changed only by this address, the tests pass, docs/architecture.md §6 tells how the app uses it
  - Needs: B174, Bekzod's yes (21 Dec 2026)
- [ ] **Bekzod** — `B213` The Android app, `apps/app/`: a Capacitor shell that opens flexikeys.org (app ID `org.flexikeys.app`), with our icon and start screen, a "no internet" page in uz, ru and en, the update window (`GET /app/config`), the microphone, card photos, saving the child's data file, the back button, and outside links in the phone's browser (Bekzod's yes, 21 Dec 2026)
  - Done when: a test build installs and all of this works on an Android phone; the website part is live
  - Needs: B180
  - Note (22 Dec 2026): built; all of it works on an emulated phone (Android 15), and the store-type build opens flexikeys.org. Left: the website part goes live (`/app`, the update window), then a try on a real phone: filming an exercise and sending it, a card photo, a game with sound, and "Log in with Telegram" before it is switched on
- [x] **Bekzod** — `B216` Pro is free for the first 2 weeks (Bekzod, 22 Dec 2026). It starts by itself when sign-up is finished; before, a parent had to press "Try Pro free for 7 days", and the offer said "30 days free" next to it
  - Done when: a new family is on Pro for 14 days and then on Free, every text says 14 days, tests on the server and the website
  - Needs: —
  - Note (22 Dec 2026): `billing.begin_free_pro`, called at the end of sign-up. A family that signed up less than 30 days before the deploy keeps the 30 free days the site promised then (Bekzod, 22 Dec 2026; migration 0050). An older family that never tried Pro keeps the button, now 14 days. The reminder to pay comes when the free days are over
- [x] **Bekzod** — `B214` The app may not sell Pro outside Google Play or link to a payment page or chat (Google Play Payments policy, read 22 Dec 2026). Inside the app: no price and no "how to pay" link on Account → Plan, the reminder, the Pro locks and the pricing page; a family that paid on the website keeps Pro
  - Done when: with "FlexiKeysApp/…" in the browser's name no page shows a price or a payment link, with a test
  - Needs: Q25
  - Note (22 Dec 2026): the class `fk-web-only` hides a part inside the app before the page is drawn (`globals.css`, `lib/appearanceScript.ts`); `e2e/android-app.e2e.ts` checks the pages
- [ ] **Bekzod** — `B217` On a small phone Cloudy's offer of the tour covers the "Play" button of the day page until the parent answers it (found 22 Dec 2026, journey 11)
  - Done when: at 360 × 800 the offer never covers a button of the day page, with a test
  - Needs: — (or as part of B173)
- [ ] **Bekzod** — `B218` From day 15 of a family on Free its therapist still sees the child in the list, but the page shows an empty form and saving says "This is part of Pro" (`therapists/service.py`). The saved answers still protect the child (found 22 Dec 2026)
  - Done when: the page says clearly why it is closed; Bekzod decided whether a therapist may still add a restriction on Free; a test
  - Needs: Bekzod
- [ ] **Bekzod** — `B219` Small things about Free and Pro left from B214 and B216: paying during the free days loses the rest of them (the admin's form suggests today + 3 months); two texts no longer fit ("Try Pro when you're ready", "The free week of the plan is over"); the terms and the privacy page name Payme and Click and contradict each other; a parent who also helps another family sees that child as Free; two presses of the old trial button at once can give a 500 (found 22 Dec 2026)
  - Done when: each is fixed or decided, texts in uz, ru and en
  - Needs: Bekzod (what happens with the rest of the free days); the texts of the terms before B215
- [ ] **Bekzod** — `B215` Everything Google Play asks for: the signed release build (key kept outside git), the store texts and pictures in uz, ru and en, the health apps form, the data safety form, the target audience form, and "not a medical device, ask your doctor" in the app and in the store text
  - Done when: the app is accepted in the internal test track of Google Play
  - Needs: B213, B214, Q26
- [ ] **Bekzod** — `B212` The website's build downloads the fonts Nunito and Fredoka from Google each time. On 21 Dec a deploy stopped because Google did not answer for a moment (the live site stayed up; the second try worked). Keep the font files in the repository (`next/font/local`) (found 21 Dec 2026)
  - Done when: the website builds without the internet's font server, and looks the same in uz, ru and en
  - Needs: —
- [ ] **Bekzod** — `B211` Product rule 7 is barely tested: a list of words and one game. `playcheck.e2e.ts` promises "no timer, no red, no failure sound" in its comment and checks none of them (found 21 Dec 2026)
  - Done when: a wrong answer in each game shows no timer, no red, no X and plays no failure sound, with a test
  - Needs: —
- [ ] **Bekzod** — `B175` Say who does the plan (parent: exercises; child: games) on the plan-ready screen (Part 3; was B169 Step 3)
  - Done when: see Part 3 "Done when (B175)"
  - Needs: B173
- [ ] **Bekzod** — `B170` Lag: what B173 did not already fix (Part 3)
  - Done when: see Part 3 "Done when (B170)"
  - Needs: B173
- [ ] **Bekzod** — `B171` Uzbek voice in the games: every fixed line made once with voicelab.uz, served from /audio/uz, device voice as fallback (Part 3)
  - Done when: in Uzbek every game's instruction, every picture word and the praise lines are heard on a phone with no Uzbek device voice; missing lines are listed by a test; no API key in git
  - Needs: B174
- [x] **Bekzod** — `B177` `tests/test_other_family.py` checked nothing since B128: it stopped with KeyError 'GameDoneIn' before the first address. Add the missing example body (16 Dec 2026)
  - Done when: the test tries every child address again and another family always gets 404 not_found
  - Needs: —
- [x] **Bekzod** — `B178` The e2e-live suite: 15 of 20 tests have failed on GitHub since before 12 Dec, because a test helper finds "Please answer this question to continue." 4 times (strict mode); fix the helper and whatever it hid; needed before D6 (16 Dec 2026)
  - Done when: all e2e-live tests are green on GitHub
  - Needs: —
  - Note (20 Dec 2026): the cause is in `.github/workflows/e2e-live.yml`: it starts the server with `INTAKE_QUESTIONNAIRE=p41`, but the tests answer the new questionnaire (B130). With the line's value gone, 19 of 20 pass on a computer. Two more things to change in the tests: answer the tour first (localStorage `fk-tour` = 1; Cloudy's window covers "Add card"), and `plan.e2e.ts` looks for "Games", the page now says "1 game"
  - Note (21 Dec 2026): both tests' changes are done; all 20 pass on a computer. Left: the workflow line (needs a push with the workflow right)
  - Note (22 Dec 2026): the workflow line is fixed (1ed251f); all 20 pass on GitHub

### Hosting (31 Oct 2026)

- [x] **Bekzod** — Website demo on Vercel (mock mode, no server)
  - Done when: the site opens at the `.vercel.app` address, sign-up and the questionnaire work in ru and en at
    phone width, and `apps/web/DEPLOY-VERCEL.md` says how to redeploy.
  - Needs: —

## 6. Ask and collect

These are not programming. The named developer asks the right person and writes the answer **in this file**
(in section 3 for a decision). Do them early: each one unblocks the tasks on its "Needed for" line.

**Azim**

- [x] **Azim** — `Q1` Send the founders the three differences from the spec (section 3) and get their answer in writing
  - Needed for: A6.1, C2
- [x] **Azim** — `Q2` Ask the founders: do the child games and My Voice get server support in the first version? Recommended: yes
  - Needed for: A6.3
- [ ] **Azim** — `Q3` Ask the founders: who is the reviewing physiotherapist, and how many videos a week can they review?
  - Found; still needed: their name, phone number (for their account) and videos per week
  - For now (2026-10-19): a placeholder reviewer (the demo's +998 90 000 00 03 "Rustam Yusupov"); the real person replaces it later
  - Needed for: C5
- [x] **Azim** — `Q4` Ask the founders and the lawyer: hosting at Contabo, or on a server in Uzbekistan?
  - Answer: Contabo. The lawyer's check is G7, before the pilot
  - Needed for: A13.3, F1, F5
- [x] **Azim** — `Q5` Ask the founders: reminders by browser notification, Telegram or SMS? Recommended: Telegram first
  - Needed for: A5.6
- [x] **Azim** — `Q7` Ask the founders: delete the old features (teachers, classes, email sign-in), or keep them hidden?
  - Needed for: B45
- [x] **Azim** — `Q8` Ask the founders: which Telegram payment flow, and when Payme and Click?
  - Needed for: real payments after the pilot
- [x] **Azim** — `Q9` Ask the founders: when does the mobile app start? Recommended: after M2
  - Needed for: planning only
- [ ] **Azim** — `Q11` Ask the founders and the lawyer (with G7): does the assistant need its own consent before a family's questions go to an AI company abroad? The spec's consents (§4) have none, so the server has none; the website's "AI help" switch only works in the demo
  - Needed for: F5
- [ ] **Azim** — `Q13` Ask CanChild (GMFCS, CFCS) and the MACS / Mini-MACS owners for permission to show picture versions in the app; ask the centre about GMFM, SATCo and the А–Р motor skills sheet (the questionnaire's own open items)
  - Needed for: IQ7
- [x] **Azim** — `Q12` Ask the founders: may AI choose each child's plan, only from the approved exercise videos and FlexiKeys' fixed set of games, after the rules removed everything unsafe (A4.6)? The spec (§13) says the plan comes from fixed rules, "not from an AI guessing". Azim's direction (2026-10-20): yes. Write the answer in section 3
  - Answer (2026-10-22, founders): yes, the AI chooses, only inside the safe list the rules allow
  - Needed for: A4.6
- [x] **Azim** — `Q10` Ask Shoxjahon once whether the `web-backend` server branch exists anywhere. If it is not found in a few days, stop looking
  - Answer (2026-10-19): dropped. We don't look for the old branch
  - Needed for: nothing; it could save work
- [ ] **Azim** — `G1` Get the final exercise list, approved by a physiotherapist: name, steps and safety tags for each exercise
  - Needed for: C2
- [ ] **Azim** — `G2` Get about 40 checked places in Tashkent: name, type, district, map link, contacts, languages, ages, works with CP, price range, date checked
  - For now (2026-10-19, Azim): build with placeholder data, clearly marked as test data and kept off production; the real data replaces it
  - Needed for: B34
- [ ] **Azim** — `G3` Get the Pro price, the exact Free contents, the Home Kit price and the exact items in the box
  - For now (2026-10-19, Azim): build with placeholder data, clearly marked as test data and kept off production; the real data replaces it
  - Needed for: A7.2, A11.1, B21, B38, B43
- [ ] **Azim** — `G4` Get the partner clinics and their free times
  - For now (2026-10-19, Azim): build with placeholder data, clearly marked as test data and kept off production; the real data replaces it
  - Needed for: B35, B36
- [ ] **Azim** — `G5` Get the game catalogue (3 → 20 games) and the onboarding assessment document, both named as sources in the spec
  - Game catalogue received (Azim, 2026-10-22): the CEO's `4_FlexiKeys_Game_Library.html` (23 games + My Voice), kept
    outside the repo in `~/code/flexikeys-docs/cto-package/`. Still to get: the onboarding assessment document
  - Needed for: B16
- [x] **Azim** — `G8` Decide: does the parent's own recorded voice on a My Voice card need its own consent? The website asks for a "voice recording" consent; the new server has no such consent yet, so in live mode cards have photos but no recorded voice
  - Answer (2026-10-19): yes, its own consent (the website's "voice recording" consent). Work: A8.7
  - Needed for: recorded voices on My Voice cards in live mode
- [x] **Azim** — `G9` Decide with the founders (spec §6 PROPOSAL): does an admin check each therapist's diploma by hand before their first share is active? And should a phone invite send an SMS to the therapist? Now the share works once the therapist accepts, and the parent passes the invite on by Telegram or by telling the therapist
  - Answer (2026-10-19): no diploma check for the pilot. Yes, a phone invite sends the therapist an SMS with the link. Work: A8.8
  - Needed for: a diploma check before a share, and invite SMS
- [x] **Azim** — `G10` Decide: visit reminders (1 day and 2 hours before) go by SMS now (simulated until Q6). Keep SMS, or move them to Telegram or the mobile app with the other reminders (Q5)? Each real SMS costs money
  - Answer (2026-10-19): the mobile app, later, with the other reminders (Q5). Work: A10.6
  - Needed for: real visit reminders
- [ ] **Azim** — `G6` Get the final consent texts in 4 languages. They must say that try records are kept on the server for 90 days
  - Needed for: F5
- [ ] **Azim** — `G7` Get the lawyer's answers: may children's health data be stored abroad, and may data be sent to AI and voice companies abroad? And: check that required health consent is allowed (section 3, 1 Nov 2026)
  - Needed for: A9.2, F5

- [x] **Azim** — `Q6` Compare SMS providers (Eskiz.uz and others): price and how to connect
  - Answer (2026-10-19): Eskiz.uz. Not connected yet: the demo (code on screen) is enough for now
  - Needed for: A13.2
  - For now: sign-in stays simulated (the code shows on screen) until launch

**Bekzod**

- [ ] **Bekzod** — `Q15` Ask the founders: the spec allows one new kind of game a week. With 43 kinds a child needs about 10 months to see them all. Should it be one new kind a week **per area**?
  - Needed for: nothing (the current rule stays until they answer)
- [ ] **Bekzod** — `Q16` Dragon art for Cloudy: Bekzod supplies an original or licensed image file. Until then there is no dragon form
  - Needed for: nothing
- [ ] **Bekzod** — `Q17` Which colour scheme and style are the default for the jury demo? (Warm Hills + Soft until answered.)
  - Needed for: nothing (Warm Hills + Soft until answered)
- [x] **Bekzod** — `Q18` Final price? (299,000 UZS per 3 months until answered.) The pricing page and Account → Plan also still show the old placeholder, 49,000 a month: which one is right? The free time is answered (Bekzod, 22 Dec 2026): the first 14 days of Pro
  - Answer (Bekzod, 22 Dec 2026): only 299,000 so'm for 3 months; the 49,000 a month price is deleted, and with it the "price is not final" notes and the 1- and 12-month pay buttons (one button: 3 months)
  - Needed for: B114 (the values live in `apps/web/src/content/offer.ts`)
- [ ] **Bekzod** — `Q19` What happens when the free days end and a family has not paid? (Until answered: the family is on Free, with a gentle reminder to the parent; the child keeps playing.)
  - Needed for: B114
- [ ] **Bekzod** — `Q20` Has a lawyer or award mentor checked the privacy policy and the database registration question?
  - Needed for: B112 (the `/privacy` page is a draft until answered)
- [ ] **Bekzod** — `Q21` flexikeys.org expires 25.10.2027 (ahost.uz) — auto-renew on? Who pays the renewal?
  - Needed for: keeping the live site up (deploy/README.md "Domain renewal")
- [ ] **Bekzod** — `Q24` Notifications on the phone (push): do we want them in the first Android app? They need a Firebase account (Google), a new table for the phones, and a decision what we send and when
  - Needed for: push notifications (not in B180; the app works without them)
- [x] **Bekzod** — `Q25` Pro in the Android app: hide the price and the payment link there (recommended for the first version: Google allows an app where people only use what they paid for elsewhere), or sell Pro through Google Play's own payment (Google keeps a part; more work)?
  - Answer (Bekzod, 22 Dec 2026): hide both
  - Needed for: B214
- [ ] **Bekzod** — `Q26` The Google Play account. Google takes health apps only from an **organization** account, not a personal one: it needs a registered company or organization, its D-U-N-S number (free, from Dun & Bradstreet, may take weeks), address, email and phone. Which organization is it? (Google's rule of 12 testers for 14 days is written for personal accounts)
  - Note (22 Dec 2026): no company yet; the team is registering a YATT (individual entrepreneur). Google's pages do not say whether a YATT counts as an organization: ask Google Play support, and ask for the D-U-N-S number in the YATT's name as soon as it is registered (free, up to 30 days)
  - Needed for: B215
- [ ] **Bekzod** — `Q23` The "Log in with Telegram" button is Telegram blue #2AABEE with white text: contrast 2.6:1, below WCAG AA (3:1 for big bold text). Keep it (people know Telegram's button by it), or use Telegram's darker #0088CC (3.9:1, passes for the big bold label)? One value in `content/pictureColors.ts` `TELEGRAM_BUTTON`.
  - Needed for: nothing (B168 ships with #2AABEE until answered)

---

## 7. Accounts

One owner for each. The owner keeps the password and the keys. Nothing from this table goes into git or chat.

| Account | Owner |
|---|---|
| GitHub repository | Azim |
| Test server | Azim |
| Production hosting | Azim (Contabo) |
| Domain name | Azim |
| Higgsfield | Azim |
| AI provider key | Azim (OpenRouter) |
| Voice provider key | Azim (ElevenLabs) |
| SMS provider | Azim |
