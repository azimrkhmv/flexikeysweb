# FlexiKeys — Tasks

This is the **only plan file** of the project. Everything left to build is here, as small tasks, each with the
name of the developer who does it. Finished tasks and answered questions are in `docs/tasks-done.md`, word for word.

> **Bekzod does the code since 25 Oct 2026.** Azim built the base alone (from 15 Oct 2026) and keeps the tasks that
> need a key, a purchase, a person or a founders' answer (section 4).

- **What we are building** is described in the founders' spec: `docs/product-spec-2026-10-06.pdf`. Where this file
  and the spec disagree, the spec wins — except for the three points listed in section 3.
- `PRD.md` is the older product document. The spec replaced the parts where they disagree.
- **Last updated:** 2026-12-31.

**Contents:** Now · Next · Waiting for a person · 1. How we work · 2. Rules of the product · 3. Decisions already made ·
4. Who does what · 5. Tasks (the open ones) · 6. Ask and collect · 7. Accounts

---

## Now

Phase 4 of the plan of 22 Dec 2026: the new look (`B173`, `B217`). It is on `main` since 24 Dec 2026 (6c4a314), together
with the small fixes of 23 Dec (`B221` to `B225`, `B227`, `B228`), and flexikeys.org shows it (seen on 29 Dec 2026).

1. `B259` (the sign-in page in Russian), `B260` (skip the questions), `B261` (the app's icon), `B232` (Google sign-in in the
   app, app 1.1.0) and `B262` (the winter hat and snow): on `main` and live since 31 Dec 2026. Left for `B232`: a try with a
   real Google account on a real phone
2. The simple day (`B233` to `B243`, `B245` to `B251`, `B254`, `B256` to `B258`): on `main` and live since 30 Dec 2026
   (database 0053). Left: a try on a real phone

## Next

1. `B175` (who does the plan), `B170` (lag), `B171` (Uzbek voice in the games), `B244` (Cloudy's own voice)
2. `B215` Google Play, as soon as `B213` and `Q26` are done
3. `B229`: a small thing found on 23 Dec; `B234`: the file behind
   "Download the app"; `B252`: a therapist's page that scrolls by itself; `B253`: a language chosen too early;
   `B255`: the games on a phone held sideways
4. `B268`, from 15 January 2027: the app's normal icon again, app 1.1.2 (`apps/app/README.md`, "The winter icon")

**Open, but not planned yet** (section 5 has the text): `A5.6`, `A13.4`, `A13.5`, `A13.6`, `B12`, `B64`, `B65`, `B71`, `B77`,
`B78`, `B98`, `B123`, `B124`, `B125`, `B131`, `B132`, `B141`, `B187`, `B196`, `F1` to `F4`, `V3`, `V4`, `V6`. Some of them look
finished in the code (`A13.4`, `B78`, `B124`, `F1`, `F2`): check each one and tick it.

## Waiting for a person

| Who | What we need | It blocks |
|---|---|---|
| Physiotherapist | What "Not sure" means for a lost skill, the heart, pain and seizures | `B198` |
| Physiotherapist, Bekzod | Which daily question updates which question of the questionnaire | `B197` |
| Physiotherapist | Is Picture stories an Attention or a Memory game? | nothing (`Q22`) |
| Physiotherapist, Bekzod | Speed games: is an item that the child leaves alone a wrong answer or a missed tap? | `B226` |
| Physiotherapist | A check of the first skill levels and of how hard each world is | `C8` |
| Physiotherapist | The final exercise list with steps and safety tags (`G1`) | `C2`, then `C4`, `C5`, `C6` |
| Physiotherapist | An email address for the account on the live server | `B143` |
| Physiotherapist, video team | Tags and library data for the 12 videos not used yet | `B144` |
| Physiotherapist, designer | Drawings for the picture questions; which filming task shows after which answers | `IQ7`; `IQ9` |
| Therapist | Reads and corrects the 30 parent questions | `E1`, then `E2`, `A4.7` |
| Native speaker of Uzbek and of Russian | Reads all texts, also the new ones about the health consent | `B44` |
| Native speaker of Uzbek and of Russian | Listens to the voices; rates the AI answers without seeing the provider | `V1`, `V2`; `E2` |
| Lawyer | May health data go abroad and to AI and voice companies? Is a required health consent allowed? (`G7`) | `A4.7`, `B57`, `F5` |
| Lawyer, founders | Does the assistant need its own consent? (`Q11`) | `B122`, `F5` |
| Lawyer or award mentor | A check of the privacy policy and of the database registration (`Q20`) | the `/privacy` page stays a draft |
| Bekzod | A try of the Android app on a real phone; the hand check of 29 Nov on his phone | `B213`, then `B215`; `B130` |
| Bekzod | May a therapist still add a restriction when the family is on Free? | `B218` |
| Bekzod | What happens with the rest of the free days when a family pays early? | `B219` |
| Bekzod | May PostgreSQL write shorter errors (`log_error_verbosity=terse`)? Its own log can hold emails and phone numbers. The database restarts for a moment with the next deploy | nothing |
| Bekzod | After the next deploy: may we check once, reading only, whether the current plans on the live server respect every restriction? | nothing |
| Bekzod | "The therapist fixed this level": build the button or remove it? | `B184` |
| Bekzod | The Telegram bot and the Google client, their keys on the server (`deploy/README.md`, "Telegram login" and "Google login") | the two buttons on /login (`B168`, `B231`) |
| Bekzod | Cloudy's voice: which one, and a look at his 40 lines (`docs/cloudy-voice.md`) | `B244` |
| Bekzod | ElevenLabs' written yes to a product for children: its use policy asks for one. The message is ready in `docs/cloudy-voice.md` | `B244`; it also covers the recordings of `B171` |
| Bekzod | The colour of the Telegram button (`Q23`); notifications on the phone (`Q24`) | nothing; push notifications |
| Bekzod | A dragon picture (`Q16`); the look for the jury demo (`Q17`); who renews the domain name (`Q21`) | nothing; nothing; the live site in Oct 2027 |
| The team | Registers the YATT, asks Google whether it counts as an organization, gets the D-U-N-S number (`Q26`) | `B215` |
| The team | An Eskiz.uz account (it needs the YATT or a company) | `B121`, `A13.2` |
| Founders | Four answers: the limited plan, speech delay, Free's share, the monthly re-check (`Q14`) | `FA1`, `FA4`, `FA6`, `IQ9` |
| Founders | The words of "What I can do / What I cannot do" | `B97` |
| Founders | The physiotherapist's name, phone number and videos per week (`Q3`) | `C5`, `C8` |
| Founders | The onboarding assessment document (`G5`) | `B16`, then `B19` |
| Founders | The final consent texts (`G6`) | `B57`, `F5` |
| Founders | Checked places (`G2`), the Home Kit's price and contents (`G3`), partner clinics (`G4`) | real data in place of the test data |
| Founders | One new kind of game a week, or one per area? (`Q15`) What happens after the free days? (`Q19`) | nothing |
| Azim | Tests and buys Higgsfield | `C1`, then `C3`, `C4` |
| Azim | A second keeper of the health key, a password manager and a second computer | `A2.6`, then `A8.6` |
| Azim | A test server | `A0.7` |
| Azim | Exercises without the kit: smaller plans now, or wait for the household exercises? | `FA8` |
| CanChild, owners of MACS / Mini-MACS | Permission to show picture versions (`Q13`) | `IQ7` |
| Parents | Voice recordings for the speech-to-text test | `V5`, then `A9.7`, `B32` |

---

## 1. How we work

### Doing a task

1. **Pick your next task.** Take the first open task of "Now" (top of this file); when that list is empty, "Next".
   After that: in section 5, the first task under your name in the earliest milestone, the server list before the
   website list. Check that everything on its **Needs** line is ticked (finished tasks are in `docs/tasks-done.md`).
2. **Work on `main`.** Pull first.
3. **Do only that task.** If you find other work, write it down as a new task in this file instead of doing it.
4. **Tick the box** of your task (`- [ ]` becomes `- [x]`) in the same commit, and move the whole task to
   `docs/tasks-done.md`, under the same heading. Take its number out of "Now" or "Next".
5. **Check the Done when line**, and run the tests. Fix anything red before pushing.
6. **Commit and push to `main`.** The commit message starts with the task number, for example
   `feat: A0.1 project skeleton`.
7. **Stuck?** Add a line `  - BLOCKED: <why>` under the task and push it.

### Rules

1. **One person changes the database at a time** (now Bekzod). This keeps the database history in one line.
2. **Never edit a database change that is already pushed.** Add a new one.
3. **Write the shape of each new server address** (what goes in, what comes out) in its commit message.
4. **Keys and passwords never go into git or chat.** This repository is public. Each account has one owner (section 7).
5. **New task?** Add it to this file with the next free number (look in `docs/tasks-done.md` too), an owner, a
   "Done when" line and a "Needs" line.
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
conversation when it gets long. It skips tasks that wait for a person (keys, people, content, decisions) and stops when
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
| Mobile app (Bekzod, 21 Dec 2026) | An Android app in `apps/app/`: a Capacitor shell that opens the website flexikeys.org (B213). The server is ready for it (B180). This replaces "Starts after launch (Q9). React Native + Expo, not Flutter" |
| Old data | Not moved. The new database starts empty |
| Sign-in (Azim and Bekzod, 28 Nov 2026) | Email + a 6-digit code for every role (B124; the emails go through Zoho CPaaS, B158); an admin also enters the code of the authenticator app. Only parents sign themselves up. "Log in with Telegram" (B168) and "Continue with Google" (B231) are built but switched off until their keys are on the server. This replaces "Phone number + SMS code for every role" (Q6): the phone sign-in stays in the code for older accounts and is off in production while the SMS is simulated (B121) |
| Payments (Bekzod, 22 Dec 2026) | By hand: the parent writes to the team's Telegram @flexikeys and pays, an admin records the payment (B114). One price: 299,000 so'm for 3 months (Q18). The first 14 days of Pro are free (B216); a family that signed up in the 30 days before the deploy of 22 Dec 2026 keeps the 30 free days it was promised. Inside the Android app there is no price and no payment link (Q25, B214). This replaces "Simulated until after the pilot (Q8)". Payments inside the site by Telegram, Payme and Click stay for later |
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
| The questions can be skipped (Bekzod, 30 Dec 2026, B260) | A quiet line under the quick start: "Skip the questions". The parent gives the child's name, date of birth, boy or girl, and languages, and gets four weeks of games for that age. No health consent is asked and no exercise is given, because nobody knows yet which are safe (rule 2). The home page keeps inviting the parent to answer. The health consent stays required for the health questions and for exercises |
| The winter holidays (Bekzod, 31 Dec 2026, B262) | From 15 December to 14 January, by the date of the device, Cloudy wears a red hat and light snow falls behind the landing page, the sign-in and the parent's pages. No snow on the child's screens and no hat inside a game. The app's icon stays as it is: an icon changes only with a new version of the app |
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

**Bekzod does the code** (since 25 Oct 2026): the website, the server, the database and the Android app. **Azim** keeps
the tasks that need a key, a purchase, a person or a founders' answer. The names on the tasks from before 25 Oct 2026
were not changed: where such a task is code, it is Bekzod's now.

**How the project was handed over.** From 15 to 25 Oct 2026 Azim did every task alone (the "solo phase"). The handover
started on 25 Oct 2026; Bekzod started with `A4.7` and `A4.8` (the AI plan for every family, and plans that never wait
for a therapist). The plan for the handover also said: write down here which tasks are Bekzod's, bring back pull requests
with one review, and turn the review rule back on for `main` on GitHub. Today the work still goes straight to `main`
(section 1).

---

## 5. Tasks

Only the open tasks are here. The finished ones, and the headings where everything is finished, are in
`docs/tasks-done.md`. "Now" and "Next" at the top of this file say what comes first; for everything else:

Milestones are done in order. Inside a milestone, each developer works down their own list from the top.

### M1 — Real plan

*After this: a parent signs in, answers the questions and gets a real 4-week plan from the server.*

**Server — in this order**

- [ ] **Azim** — `A2.6` Write down where the encryption key lives and how it is backed up
  - Done when: a restore test on another computer reads old health answers
  - Needs: A2.5
  - BLOCKED: docs/health-key.md and `app.cli check-health-key` are ready and rehearsed on one Mac. Waiting for: the
    production host (Q4), the second key keeper and password manager, and a second computer for the real restore test

**Website and content — in this order**

- [ ] **Azim** — `C1` Connect Higgsfield and test it on 3 exercises
  - Done when: we know the longest clip, the price per clip, and whether the same person stays the same across clips
  - Needs: T7
  - BLOCKED: waits for Azim to test Higgsfield and buy it (HIGGSFIELD_API_KEY in apps/api/.env)
- [ ] **Azim** — `A0.7` A test server on the internet with made-up data only, updated automatically from `main`
  - Done when: the server answers at a test address after a merge
  - Needs: A0.2, T7
  - BLOCKED: needs a Contabo server bought by Azim (Q4), and its login kept outside git

### M2 — Daily use

*After this: a parent opens today's task, watches the video and marks it done.*

**Server — in this order**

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
- [ ] **Azim** — `A5.6` Server: reminder at the parent's preferred time of day
  - Done when: a reminder job runs at the right time in tests
  - Needs: A5.2, the mobile app (Q5: no reminders on the website)
- [ ] **Azim** — `C4` Make the first batch of videos: the exercises that first plans use most
  - Done when: the videos are uploaded and waiting for review
  - Needs: C2, C3, A3.3
- [ ] **Azim** — `C5` The physiotherapist reviews the first batch
  - Done when: approved videos appear in real plans
  - Needs: C4, V3, A3.4, Q3
- [ ] **Azim** — `B12` Video player on the Today screen; keep the next 7 days of videos for offline use on Wi-Fi
  - Done when: today's videos play with the internet off
  - Needs: C5, A5.7

### M3 — Child play

*After this: the child does the play check and gets the right games.*

**Server — in this order**

- [ ] **Azim** — `V4` Make all fixed audio in Uzbek, Russian and English: letters, words, game instructions
  - Done when: a list maps every item to its file; a test fails if one is missing
  - Needs: V2

**Website and content — in this order**

- [ ] **Azim** — `B16` Play check, stage 2 — four placement games (seeing, memory, letters, thinking); after 2 mistakes the right answer shimmers, after 4 the others fade
  - Done when: the whole play check takes under 10 minutes; a parent can stop and retry within 3 days
  - Needs: B15, G5
- [ ] **Azim** — `C8` The physiotherapist checks the skill model's first guesses: which intake answers start each of the six areas, and how hard each world level is (`apps/web/src/lib/skill.ts`, `AREA_QUESTIONS` and `difficulty`), and how a therapist's GMFCS level maps to the parent's walking answer P12 (`apps/api/app/modules/therapists/form.py`, `GMFCS_TO_P12`)
  - Done when: the physiotherapist agreed or the numbers are changed, and the tests still pass
  - Needs: B17, Q3
- [ ] **Azim** — `B19` Connect the play check, tries, skill levels and game choice to the server
  - Done when: a child finishes the play check in the browser and the next day gets games picked by the server
  - Needs: A6.4, A6.7, B16, B18

### M4 — Therapist, helper, Free and Pro

*After this: a parent invites a therapist and a second adult; Free and Pro work, with the first 14 days of Pro free.*

**Website and content — in this order**

- [ ] **Azim** — `A8.6` Movement and feedback clips encrypted at rest in storage (spec §15 "encrypted storage"), for example MinIO server-side encryption with a key kept like the health key
  - Done when: a clip file read straight from the storage disk is not watchable
  - Needs: A8.3, A2.6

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

**Website and content — in this order**

- [ ] **Azim** — `A9.7` Server: speak a question and hear the answer
  - Done when: it works in 4 languages
  - Needs: A9.2, V5, V2
- [ ] **Azim** — `B32` Assistant voice: a microphone button and a "read aloud" button
  - Done when: it works in 4 languages in the browser
  - Needs: A9.7
- [ ] **Bekzod** — `A4.7` The AI builds every family's plan (Azim, 2026-10-25): `AI_PLAN=true` with `RESEARCH_PATH`
  becomes the normal setting, and the AI decides only from Azim's research papers and data set (A9.8). The rules
  still remove everything forbidden first (rule 2), and the rules plan is used only when the AI fails or does not
  answer. No step waits for a therapist (section 3, "Therapists approve videos only")
  - Done when: a new family's plan is the AI's choice, with a research source for each item; a test proves the
    rules plan comes only when the AI fails
  - Needs: G7 (may health data go to an AI company abroad), E2 (the model)

### M7 — Launch

*After this: real families use it.*

**Server — in this order**

- [ ] **Azim** — `A13.2` Connect a real SMS provider (Eskiz.uz, Q6)
  - Done when: a real phone receives a real code
  - Needs: Q6, Azim's go-ahead and the Eskiz key in apps/api/.env (not yet: demo only for now)
- [ ] **Azim** — `A13.4` Put the server live
  - Done when: the server answers at the real address
  - Needs: A13.3, A13.2, F1
- [ ] **Azim** — `A13.5` Nightly encrypted backups, and one practice restore
  - Done when: a restore has been done once and the steps are written down
  - Needs: A13.4
- [ ] **Azim** — `A13.6` Error alerts and uptime checks
  - Done when: an alert arrives when the server is stopped on purpose
  - Needs: A13.4
- [ ] **Azim** — `F3` Security check before launch
  - Done when: no serious finding is open
  - Needs: A13.4
- [ ] **Azim** — `F4` Load test: many children playing at once
  - Done when: the server stays fast at the pilot's expected size
  - Needs: A13.4

**Website and content — in this order**

- [ ] **Azim** — `B57` Privacy and terms pages: they still describe schools, teachers, emails and Payme/Click payments. Rewrite them for the new product with the final consent texts and the lawyer's answers
  - Done when: they match the consents the app asks for and say where the data is stored
  - Needs: G6, G7
- [ ] **Azim** — `B44` Native-speaker check of the Uzbek Latin and Russian text
  - Done when: a named person has signed off each language
  - Needs: —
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

### M8 — New parent questionnaire (Azim's priority, 2026-10-22)

*After this: a parent answers the CEO's 16 Oct questionnaire, and the plan, games and assistant still work from it.*
Source: `FlexiKeys Parent Intake Questionnaire.pdf` (174 parent questions, L1–L9 for the therapist, display rules
R1–R19, red flags). Same IDs as the CTO package (`dataset/cto/`, checked: all 183 match). Keep the question numbers:
the database fields never shift.

- [ ] **Azim** — `IQ7` Pictures for C10 (GMFCS), D1 (MACS/Mini-MACS), G2 (CFCS), C13, CP2 and the body maps
  - Done when: each picture question shows drawings approved by the physio
  - Needs: Q13 (permissions), drawings from the physio and a designer
- [ ] **Azim** — `IQ9` Section K baseline videos: the 11 video tasks with the recording rules, only the tasks the child
  can do (from C and D), saved as movement clips with the movement-video consent; task 11 (tapping targets) is
  recorded by the app
  - Done when: a parent films the tasks the questions say the child can do, and the therapist sees them
  - Needs: the physio's rule for which task shows after which C and D answers; Q14 (what the monthly re-check asks)

### M9 — Founders' answers of 22 Oct (Azim, 2026-10-22)

- [ ] **Azim** — `FA1` Speech delay in the questionnaire's diagnosis list (B1), with its own plan rule
  - Done when: a parent can pick it and the plan follows the founders' rule for it
  - Needs: Q14 (which plan a child with only speech delay gets)
- [ ] **Azim** — `FA4` 12-week plan in 3 steps of 4 weeks, a short re-check with a video every month that builds the next step
  - Done when: a plan shows 3 steps; the monthly re-check opens the next step
  - Needs: Q14 (Free's share of the 12 weeks; what the re-check asks)
- [ ] **Azim** — `FA6` Who can start: delay or not sure gets the limited plan (not only when one side is weaker)
  - Done when: each launch group gets its plan: CP and DCD full; delay or not sure limited; autism games and My Voice; Down syndrome an AI plan with its restrictions (A4.8, not through the therapist)
  - Needs: Q14 (what the limited plan is)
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

- [ ] **Bekzod** — `B71` Child mode's top bar is wider than a 390 px phone: Back, the name, My Voice, full screen and Pause do not fit, so Pause is cut off at the right edge (found during B66, 1 Nov 2026)
  - Done when: at 360 and 390 px wide every top-bar button is fully visible and still at least the profile's target size
  - Needs: —

### Questionnaire review 2 (5 Nov 2026)

*Bekzod filled in the whole questionnaire again as a parent (English UI) on the build with the 1 Nov fixes. Every point
has a decision; the source is "FlexiKeys — parent questionnaire review 2" (5 Nov 2026). Order: B72 to B76.*

- [ ] **Bekzod** — `B77` An open old round with CP1 can finish
  - Done when: the server's `upgrade` also maps `CP1` to `CP1_types`, as the website does, and a test finishes an open old round that only has `CP1`
  - Needs: —
  - Note (6 Nov 2026): found during B76, left alone under "only that task"
- [ ] **Bekzod** — `B78` The roadmap safety test has its own time limit
  - Done when: "never selects a conflicting video — every safety combination" in `roadmap.test.ts` passes on a busy machine
  - Needs: —
  - Note (6 Nov 2026): 2.3 s on an idle machine, over the 5 s default when the computer is busy (failed 4 of 4 runs under load, and once beside the server tests). It is a time limit, never a wrong answer. Not caused by B75: the test uses none of the new goals

### Localize MVP and games for parents (13 Nov 2026)

*The founders' "Localize MVP" task: the part a local parent meets first (home page, sign-up, add a child, the first
questionnaire section, the assistant) fits their language and habits. Found by reading the code on 13 Nov 2026; the
questions only the founders can answer are in "Tasks for Founders" (13 Nov 2026). B96 is Bekzod's request of the same
day. Order: B90 to B96.*

- [ ] **Bekzod** — `B97` A "What I can do / What I cannot do" box in the assistant
  - Done when: a parent sees both lists before the first question, in en, ru, uz
  - Needs: the founders' approval of the wording ("Tasks for Founders", F5)
- [ ] **Bekzod** — `B98` The weekly report's summary still describes the old product: "Strongest area right now: Letters. Good to practise together: Animals. Try naming these things…" (`ai.parent.*` in `parent/reports/page.tsx`; found during B94, 13 Nov 2026)
  - Done when: the summary on the Reports page is made from the plan and the skill levels (tasks done this week, the area that moved), in en, ru, uz, and the `ai.parent.*` texts are gone
  - Needs: —

### Update 4 (22 Nov 2026)

*Bekzod's spec `docs/update4-launch-ui-libraries-spec-2026-11-22.md`: ready for the parents' event (50+ parents with
a rehab center), the white-warm look and the UI libraries. Order: B111 to B120, one commit each.*

- [ ] **Bekzod** — `B122` The child's consent texts promise what the code does not do (found during B112, 22 Nov 2026)
  - Done when: `consent.core` no longer says "nickname, birth year" (the server keeps the name and the full date of birth), "When you turn something off, the related processing stops within 24 hours" says "at once" (`require_consent` stops it on the next request), "Anonymous statistics are removed within 30 days" matches `purge_files` (the next night), and the "AI help" consent either gets a server side (Q11) or is hidden in live mode; en, ru, uz
  - Needs: Q11 for the AI consent; the rest needs nothing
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
- [ ] **Bekzod** — `B125` `check-dns.sh` stops `deploy.sh` on one stale DNS answer (found during B124, 28 Nov 2026)
  - Done when: a name counts as WRONG only if it is wrong on two tries a few seconds apart (one public DNS node kept the old parking address for `@` and stopped two deploys, while every other answer was right), and `deploy.sh` after the first start can go on with a warning once the certificates exist
  - Needs: —

### Founders' test fixes (29 Nov 2026)

On 29 Nov the founders tried the site as a parent and could not test it (plan days do nothing, no videos, no games
after the touch check, an error on the child page). Spec: `FlexiKeys_Founder_Test_Fixes_29_Nov_for_Claude_Code.md`.

- [ ] **Bekzod** — `B132` An admin adds a physiotherapist (or other staff) account in the browser (found during B129, 29 Nov 2026)
  - Done when: Admin → Users has an "Add" form (email and role) that calls `POST /admin/users`; the new person can sign in; `docs/how-to-add-an-exercise-video.md` points to it
  - Needs: —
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

- [ ] **Bekzod** — `B141` Phone and speed check (spec 6)
  - Done when: Lighthouse mobile on the landing and plan pages: performance 85 or more, largest paint under 2.5 s (numbers before and after in the note); scrolling smooth with 4× CPU slowdown; end-to-end tests pass in both new schemes; screenshots in the note
  - Needs: B137–B140

### First exercise videos (30 Nov 2026)

The video team's first batch (26 Nov 2026): 18 videos in Russian and Uzbek, made for their own 102-exercise
"Activity Library" (IDs H01…G04, `video_map.csv`). The site keeps its 39 exercises for now (Bekzod, 30 Nov 2026); the
videos that fit one of them go in, the others wait until the library grows.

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

### Update 6: Bekzod's feedback on the games (2 Dec 2026)

From `FlexiKeys Update 6.docx` (Bekzod, 2 Dec 2026, 16 points with screenshots). Website only; no server change.

- [ ] **Bekzod** — `Q22` Picture stories is listed under Attention; Bekzod asks whether it is a Memory game. Moving it changes which skill level its tries count for (and the server's content). Decide with the physiotherapist.
  - Needed for: nothing (it stays in Attention until answered)

### New look, clean backend and the 11 Dec leftovers (15 Dec 2026)

The spec is `docs/agents/task-file.md`; where the work stands is in `docs/agents/PROGRESS.md`. Order: B169, B173, B174,
B175, B170, B171. B172 (the games' look) is part of B173.

- [ ] **Bekzod** — `B173` New look for the whole site: calm but fun (Duolingo/Lumosity feel), built on branch redesign, shown on localhost, merged only after Bekzod's yes (15 Dec 2026)
  - Done when: every page in the new look in uz/ru/en, phone + tablet + desktop; product rules and accessibility tests green; Lighthouse not worse than the baseline; Bekzod said yes on localhost
  - Needs: B169
  - Note (22 Dec 2026): when `main` comes into `redesign`, its two layouts must stop importing `next/font/google` (B212 has a test for it)
- [ ] **Bekzod** — `B184` Nothing writes the table `fixed_level` ("the therapist fixed this level"), but plans read it: build the therapist's button or remove the table's use (found 17 Dec 2026)
  - Done when: Bekzod decided which, and it is done
  - Needs: B174
- [ ] **Bekzod** — `B187` The privacy page and the delete dialogs do not say that Home Kit orders stay after the account is deleted, with the phone, address and encrypted allergy answer (kept for accounting, spec §19). Change the text, or clear these fields when the account is deleted (found 17 Dec 2026)
  - Done when: Bekzod decided which; the texts in uz, ru and en and the server say and do the same
  - Needs: —
  - Note (17 Dec 2026): Bekzod chose to clear. The server does it every night for orders that are delivered or cancelled and whose family is deleted. Open: the privacy page does not name Home Kit orders at all (`apps/web/src/messages/launch.ts`); add it when the website may change again
- [ ] **Bekzod** — `B196` Visit reminders: if one SMS fails, the families before it get theirs again 5 minutes later, because the marks are saved only at the end. No effect while `BY_SMS` is off (found 20 Dec 2026)
  - Done when: each reminder is marked as soon as it is sent, with a test; before `BY_SMS` is turned on
  - Needs: —
- [ ] **Bekzod** — `B197` The answers to the daily questions never reach the next round of questions: all 8 in `daily.json` update P18-P31, and the questionnaire of 16 Oct 2026 (the default) has none of these ids. The spec asks for small updates between the 3-month rounds, and the text of PUT /daily in openapi.json promises them. The tests do not see it, because they use p41 (found 21 Dec 2026)
  - Done when: each daily question updates a question of the new questionnaire, or the promise is gone; a test with the new questionnaire
  - Needs: Bekzod (and the physiotherapist for which question updates which)
- [ ] **Bekzod** — `B198` Product rule 2: "Not sure" counts like "No" for C12 (the child lost a skill), DS2 (heart) and E3 (pain), and "Not sure" to B6 (seizures) only takes out hard exercises. TASKS.md (IQ3) wants the cautious choice. The website shows "Not sure" on all of them and has the same rule (`intake/bridge.py`, `questionnaireBridge.ts`, the shared example cases) (found 21 Dec 2026)
  - Done when: the physiotherapist decided for each of the four, and the server, the website and the example cases do the same; a test for each
  - Needs: the physiotherapist
- [ ] **Bekzod** — `B213` The Android app, `apps/app/`: a Capacitor shell that opens flexikeys.org (app ID `org.flexikeys.app`), with our icon and start screen, a "no internet" page in uz, ru and en, the update window (`GET /app/config`), the microphone, card photos, saving the child's data file, the back button, and outside links in the phone's browser (Bekzod's yes, 21 Dec 2026)
  - Done when: a test build installs and all of this works on an Android phone; the website part is live
  - Needs: B180
  - Note (22 Dec 2026): built; all of it works on an emulated phone (Android 15), and the store-type build opens flexikeys.org. Left: the website part goes live (`/app`, the update window), then a try on a real phone: filming an exercise and sending it, a card photo, a game with sound, and "Log in with Telegram" before it is switched on
- [ ] **Bekzod** — `B217` On a small phone Cloudy's offer of the tour covers the "Play" button of the day page until the parent answers it (found 22 Dec 2026, journey 11)
  - Done when: at 360 × 800 the offer never covers a button of the day page, with a test
  - Needs: — (or as part of B173)
- [ ] **Bekzod** — `B218` From day 15 of a family on Free its therapist still sees the child in the list, but the page shows an empty form and saving says "This is part of Pro" (`therapists/service.py`). The saved answers still protect the child (found 22 Dec 2026)
  - Done when: the page says clearly why it is closed; Bekzod decided whether a therapist may still add a restriction on Free; a test
  - Needs: Bekzod
- [ ] **Bekzod** — `B219` Small things about Free and Pro left from B214 and B216: paying during the free days loses the rest of them (the admin's form suggests today + 3 months); two texts no longer fit ("Try Pro when you're ready", "The free week of the plan is over"); the terms and the privacy page name Payme and Click and contradict each other; a parent who also helps another family sees that child as Free (found 22 Dec 2026)
  - Done when: each is fixed or decided, texts in uz, ru and en
  - Needs: Bekzod (what happens with the rest of the free days); the texts of the terms before B215
- [ ] **Bekzod** — `B226` Speed games: an item that the child leaves alone counts as a wrong answer for the skill level (`skillSpeed.tsx`, planned so in B87). The child sees nothing of it. Product rule 5 says that a missed tap is not a wrong answer. Is an item left alone in a Speed game a missed tap? (found 23 Dec 2026)
  - Done when: Bekzod and the physiotherapist decided; the website, the server and a test do the same
  - Needs: Bekzod, the physiotherapist
- [ ] **Bekzod** — `B215` Everything Google Play asks for: the signed release build (key kept outside git), the store texts and pictures in uz, ru and en, the health apps form, the data safety form, the target audience form, and "not a medical device, ask your doctor" in the app and in the store text
  - Done when: the app is accepted in the internal test track of Google Play
  - Needs: B213, B214, Q26, B230
  - Note (23 Dec 2026): the texts in three languages and the answers for the forms are in `docs/google-play.md`. Left: the pictures (after B173 is live), the signed build, the reviewer's way in
- [ ] **Bekzod** — `B229` `/demo` draws its game a second time right after it loads (React error 418: the words made on the server are not the words in the browser). A very quick first touch can get lost. Old, also on the live site (found 23 Dec 2026)
  - Done when: `/demo` loads in uz, ru and en without the error; the two waits for it in `input.e2e.ts` are gone
  - Needs: —
- [ ] **Bekzod** — `B230` The privacy policy names the phone number but not the email address, which people sign in with since B124. And Google Play wants a web address that explains how to delete the account (found 23 Dec 2026)
  - Done when: `/privacy` names the email in uz, ru and en and has a part about deleting the account with its own link
  - Needs: —
- [ ] **Bekzod** — `B234` "Download the app": the Android app's file (APK) from the landing page and from "More", for Android only (Bekzod, 28 Dec 2026)
  - Done when: the button on flexikeys.org gives a release build signed with our own key, and it installs on a real phone
  - Needs: the signing key (the same one as for B215; it is made once and kept outside git)
  - Note (28 Dec 2026): the button, the signed-build settings (`build.gradle`, `apps/app/README.md`) and a test are done; the key is made (Bekzod has it, outside git) and the signed file 1.0.0 is in `apps/web/public/download/`; it installs and opens on an emulated phone. Left: the deploy, a try on a real phone
- [ ] **Bekzod** — `B175` Say who does the plan (parent: exercises; child: games) on the plan-ready screen (Part 3; was B169 Step 3)
  - Done when: see Part 3 "Done when (B175)"
  - Needs: B173
- [ ] **Bekzod** — `B170` Lag: what B173 did not already fix (Part 3)
  - Done when: see Part 3 "Done when (B170)"
  - Needs: B173
- [ ] **Bekzod** — `B171` Uzbek voice in the games: every fixed line recorded once, served from /audio/uz, device voice as fallback (Part 3)
  - Done when: in Uzbek every game's instruction, every picture word and the praise lines are heard on a phone with no Uzbek device voice; missing lines are listed by a test; no API key in git
  - Built 24 Dec 2026 on branch `islands`: all 802 lines recorded in ElevenLabs (voice "Mirzaev - Uzbek"), played by `src/lib/audio.ts`; `src/lib/voice.test.ts` lists a missing line. Left: a person listens to the lines, and a try on a phone
  - Needs: B174
- [ ] **Bekzod** — `B244` Cloudy's own voice: his 40 Uzbek lines recorded and played in the games (29 Dec 2026)
  - Done when: in Uzbek Cloudy greets, cheers and encourages with his own voice, never the same line twice in a row; his greeting is heard to its end (today it is cut off after 1.6 seconds); a test lists a line without a recording; tried on a real phone
  - Needs: the chosen voice, the lines read by Bekzod and ElevenLabs' written yes (`docs/cloudy-voice.md`; its part 5 says where each line belongs)
- [ ] **Bekzod** — `B252` A child's page of a therapist opens at its top (found 29 Dec 2026 while testing B250): it scrolls itself down to the assistant's chat at its end, because the chat rolls into view when it is drawn, not only when a message comes (`features/assistant/Chat.tsx`, the effect with `scrollIntoView`)
  - Done when: `/therapist/child/<id>` stays at its top when it opens, on a phone and on a computer; a new question and its answer still roll into view, there and on `/parent/assistant`
- [ ] **Bekzod** — `B253` A language chosen before the page is ready is not lost (found 29 Dec 2026 while testing B250): with the page's scripts 1.5 seconds late, as on a slow phone, the box jumps back to the old language and the page stays as it was (`LangSwitch` in `components/brand.tsx`). The test "language switcher moves to the same page in the other language" (`seo.e2e.ts`) presses that early too and failed once in 21 runs
  - Done when: a test holds the scripts back, chooses Russian on `/en/pricing` and lands on `/ru/pricing`; the same in the app, where the language is only a setting
- [ ] **Bekzod** — `B255` Every game fits a phone held sideways (found 29 Dec 2026 while testing B251): of the 468 steps of the 39 skill games 52, in 13 games, scroll at 844 × 390 and 95, in 14 games, at 667 × 375, as they did before B251. The most: `pipes` by up to 231 px, `puzzle` 84, `light_path` 57, `card_pairs` 37. Upright only a few of the hardest steps scroll (`bazaar` by 14 to 28 px at 360 × 800, the last step of `type` and of `pipes` at 390 × 844)
  - Done when: every step of every skill game fits 844 × 390, and `game-fit.e2e.ts` looks at that size too

---

## 6. Ask and collect

Only the open questions are here. The answered ones are in `docs/tasks-done.md`.

These are not programming. The named developer asks the right person and writes the answer **in this file**
(in section 3 for a decision). Do them early: each one unblocks the tasks on its "Needed for" line.

**Azim**

- [ ] **Azim** — `Q3` Ask the founders: who is the reviewing physiotherapist, and how many videos a week can they review?
  - Found; still needed: their name, phone number (for their account) and videos per week
  - For now (2026-10-19): a placeholder reviewer (the demo's +998 90 000 00 03 "Rustam Yusupov"); the real person replaces it later
  - Needed for: C5
- [ ] **Azim** — `Q11` Ask the founders and the lawyer (with G7): does the assistant need its own consent before a family's questions go to an AI company abroad? The spec's consents (§4) have none, so the server has none; the website's "AI help" switch only works in the demo
  - Needed for: F5
- [ ] **Azim** — `Q13` Ask CanChild (GMFCS, CFCS) and the MACS / Mini-MACS owners for permission to show picture versions in the app; ask the centre about GMFM, SATCo and the А–Р motor skills sheet (the questionnaire's own open items)
  - Needed for: IQ7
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
- [ ] **Azim** — `G6` Get the final consent texts in 4 languages. They must say that try records are kept on the server for 90 days
  - Needed for: F5
- [ ] **Azim** — `G7` Get the lawyer's answers: may children's health data be stored abroad, and may data be sent to AI and voice companies abroad? And: check that required health consent is allowed (section 3, 1 Nov 2026)
  - Needed for: A9.2, F5

**Bekzod**

- [ ] **Bekzod** — `Q15` Ask the founders: the spec allows one new kind of game a week. With 43 kinds a child needs about 10 months to see them all. Should it be one new kind a week **per area**?
  - Needed for: nothing (the current rule stays until they answer)
- [ ] **Bekzod** — `Q16` Dragon art for Cloudy: Bekzod supplies an original or licensed image file. Until then there is no dragon form
  - Needed for: nothing
- [ ] **Bekzod** — `Q17` Which colour scheme and style are the default for the jury demo? (Warm Hills + Soft until answered.)
  - Needed for: nothing (Warm Hills + Soft until answered)
- [ ] **Bekzod** — `Q19` What happens when the free days end and a family has not paid? (Until answered: the family is on Free, with a gentle reminder to the parent; the child keeps playing.)
  - Needed for: B114
- [ ] **Bekzod** — `Q20` Has a lawyer or award mentor checked the privacy policy and the database registration question?
  - Needed for: B112 (the `/privacy` page is a draft until answered)
- [ ] **Bekzod** — `Q21` flexikeys.org expires 25.10.2027 (ahost.uz) — auto-renew on? Who pays the renewal?
  - Needed for: keeping the live site up (deploy/README.md "Domain renewal")
- [ ] **Bekzod** — `Q24` Notifications on the phone (push): do we want them in the first Android app? They need a Firebase account (Google), a new table for the phones, and a decision what we send and when
  - Needed for: push notifications (not in B180; the app works without them)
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
