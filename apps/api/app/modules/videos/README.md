# videos
The exercise library and one video per exercise and language. A physiotherapist approves every real video first.
- Addresses: /admin/videos (upload and register), /review/videos (the physiotherapist), /videos (families).
- The library comes from app/content/exercises.json; after each change: `uv run python -m app.cli load-exercises`.
- A video is uploaded straight to the file storage with a link from `upload-link`, then registered. A file that is already
  on the server: `uv run python -m app.cli add-video`.
- Each video can have a picture for its card, a JPEG beside the file (`poster_key`): the admin's upload makes it, or
  `uv run python -m app.cli add-poster`. Families get a link to it only for an approved video.
- Product rule 3: `models.servable()` is the one definition of "a family may see it"; plans, today and this module use it.
  Only the role physio decides, not even an admin. A new file always waits for review again.
- Every decision is kept: when, which file, the note for the video team, and who (until that account is deleted).
- Placeholder clips (`load-placeholder-videos`) are for test servers and count as approved there without a
  physiotherapist. Production refuses to load them and never shows one to a family.
