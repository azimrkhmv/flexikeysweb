# How to add an exercise video

Written 29 Nov 2026 (B129). For the team on the live site. No commands needed.

Every exercise in the library (`apps/web/src/content/backend/exercises.json`) already has a card on the parent's
**Mashqlar** (Exercises) page. Until a physiotherapist approves its video, the card says **"Waiting for physio check"**
and cannot be played. Product rule 3: no family sees a video before a physiotherapist approves it.

## What you need

- An **admin** account (email code, then the authenticator app code).
- A **physiotherapist** account (role "Video reviewer"). Only a physiotherapist can approve; an admin cannot. The
  admin pages have no button for adding one yet (task B132). Until then a developer adds it with the server address
  `POST /api/v1/admin/users` and `{"email": "<the physiotherapist's email>", "role": "physio"}`, signed in as an admin.
  The physiotherapist then signs in with their email code.
- The finished video file, one per exercise and language (uz, ru, en). MP4 works everywhere. Up to 500 MB.
  Uzbek in Cyrillic uses the Uzbek video.

## Steps

1. **Upload (admin).** Open **Admin → Content**, section **Exercise videos**, box **Add a generated video file**.
   Pick the exercise and the language, choose the file, press **Send to review**. "Saved." means the file is in
   storage. The table above now shows **Waiting for physio check** in that language's column.
   The upload link lasts 10 minutes; for a slow connection, press Send to review again.
2. **Check (physiotherapist).** Sign in as the physiotherapist: the **Video reviewer** page opens with the queue.
   Watch the video and check the tags shown with it (body area, goals, GMFCS levels, ages, tool, difficulty,
   conflicts). Then:
   - **Approve**: the video goes live. The card then shows **Approved by** with the physiotherapist's name and the
     date.
   - **Request changes** or **Reject**: a note for the video team is required. The video stays hidden.
   Every decision is kept (who, when, which file) and written to the audit log.
3. **See it (parent).** On **Mashqlar** the card now has a play button and says **Checked by a specialist**. The
   exercise can now go into plans:
   - **New plans** pick it up straight away, for children whose answers allow exercises (no doctor's hold, no
     conflict with the exercise's tags).
   - **Plans already made** keep their exercises until the child's next plan.
   A child under a doctor's hold never gets exercises. On Mashqlar that parent sees one line at the top saying so;
   they can still look at the cards.

## Many files at once (developer, on the server)

For a batch from the video team, a developer can skip the upload page: copy the files to the server, then for each
one run, in `deploy/`:

    docker compose -f compose.prod.yml --env-file .env.prod cp <file.mp4> api:/tmp/v.mp4
    docker compose -f compose.prod.yml --env-file .env.prod exec -T api python -m app.cli add-video <exercise> <uz|ru|en> /tmp/v.mp4 <seconds>

It does the same as step 1: the video waits for the physiotherapist's check (step 2).

## Replacing a video

Upload a new file for the same exercise and language. It replaces the old one and **waits for review again**, even
if the old one was approved. Until it is approved, families do not see that video.

## Test servers only

`uv run python -m app.cli load-placeholder-videos` (in `apps/api/`) adds a short approved placeholder clip for every
exercise that has no video, so plans have exercises before the real videos exist. It never replaces a real video and
is refused in production.

## If something goes wrong

| What you see | What to do |
|---|---|
| "File missing" after Send to review | The upload did not finish. Choose the file again and resend. |
| "Unknown exercise" | The exercise is not in the server's library. A developer runs `uv run python -m app.cli load-exercises`. |
| Approved, but the card still says "Waiting" | Reload the page. Check that the video was approved in the language the parent's site is set to. |
| The video does not play | The link lasts 15 minutes. Reload the page and press play again. |
