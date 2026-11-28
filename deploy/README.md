# FlexiKeys production server

One Linux server in Tashkent runs everything with Docker Compose (`compose.prod.yml`): Caddy (HTTPS), the website
(live mode), the server (`apps/api`) and its background worker, PostgreSQL, Redis and MinIO (file storage). Real
children's data stays on this server, in Uzbekistan. The Vercel demo (`demo.flexikeys.org`) is separate: mock mode,
no server, see `apps/web/DEPLOY-VERCEL.md`. Nothing here changes it.

| Address | Goes to |
|---|---|
| `https://flexikeys.org` | the website; `/api/v1` on it goes to the server (the website's own calls, so sign-in cookies stay on one site) |
| `https://www.flexikeys.org` | a redirect to `https://flexikeys.org` |
| `https://api.flexikeys.org` | the server (mobile app later, load test, `/healthz`) |
| `https://files.flexikeys.org` | MinIO, for signed upload and download links (up to 500 MB per upload) |

Only Caddy publishes ports (80 and 443). Docker opens a published port to the internet past the server's firewall,
so never add a `ports:` line to another service. To look into the database, use `docker compose exec` (below).

The server: ServerPlus, Ubuntu 24.04, 2 CPUs, 4 GB RAM + 2 GB swap, 40 GB disk, user `deploy`, firewall 22/80/443.
Every service keeps at most 30 MB of logs, and `deploy.sh` removes old images, because the disk is small.

## A short name for the long command

Every command below starts with `docker compose -f compose.prod.yml --env-file .env.prod`. Add a short name once:

```bash
echo "alias fk='docker compose -f ~/flexikeysweb/deploy/compose.prod.yml --env-file ~/flexikeysweb/deploy/.env.prod'" >> ~/.bashrc
source ~/.bashrc
```

Then `fk ps`, `fk logs api` and so on work from any folder.

## First start

You need: the DNS records below pointing at the server, and the server's deploy key added to the GitHub repository.

1. **DNS.** Four A records to the server's IP address: `@` (flexikeys.org), `www`, `api`, `files`. Check from the
   server: `getent hosts flexikeys.org api.flexikeys.org` must print the server's own address. Caddy can only get
   certificates after this.
2. **A key for GitHub** (once): `ssh-keygen -t ed25519 -C deploy@flexikeys -f ~/.ssh/github_flexikeys -N ""`, then
   add `~/.ssh/github_flexikeys.pub` in GitHub → the repository → Settings → Deploy keys (read only), and tell SSH to
   use it:
   ```bash
   printf 'Host github.com\n  IdentityFile ~/.ssh/github_flexikeys\n' >> ~/.ssh/config
   ```
3. **Clone.** `<owner>` is the GitHub account or organization that holds the repository (planned: `flexikeys`):
   ```bash
   cd ~ && git clone git@github.com:<owner>/flexikeysweb.git && cd flexikeysweb/deploy
   ```
4. **Settings.**
   ```bash
   cp .env.prod.example .env.prod && chmod 600 .env.prod
   nano .env.prod
   ```
   Fill every empty value. Each secret line says how to make it (`openssl rand -hex 32`). `HEALTH_KEYS` is different:
   make it as `docs/health-key.md` says and keep a copy **outside** the server (a password manager). Without it the
   health answers in any backup can never be read again.
5. **Start.** `./deploy.sh`. The first build takes 10–15 minutes. It prints `== <step>` for each step and, at the
   end, the server's health check. Then open `https://flexikeys.org` in a browser: Caddy gets the certificates on the
   first visit (a few seconds).
6. **The first admin account** and the content:
   ```bash
   fk exec api python -m app.cli create-admin +998901234567   # your own number; it prints a key
   ```
   Put the printed key into an authenticator app (Google Authenticator, Aegis): admins sign in with the SMS code and
   then the authenticator code. Lost phone: `fk exec api python -m app.cli reset-second-step +998…`.
   Then load the exercise library, the daily questions and the Home Kit boxes:
   ```bash
   fk exec api python -m app.cli load-exercises
   fk exec api python -m app.cli load-daily-questions
   fk exec api python -m app.cli load-kits
   ```
7. **Nightly backups** (below): set `BACKUP_TARGET`, then add the cron line.

**Before real families: a real SMS provider (B121).** With `ENV=prod` the server refuses the simulated SMS (it would
show sign-in codes on screen to anyone), so the server does not start in production until Eskiz is connected.
`ENV=dev` starts it, but then anyone can sign in as any phone number: use it only for a test with no real families.

## Ship an update

```bash
cd ~/flexikeysweb/deploy && ./deploy.sh
```

It pulls `main`, builds the server and then the website (one after the other: 4 GB of RAM), runs the database
changes once (`alembic upgrade head`), makes sure the bucket exists and is private, starts everything, prints the
health check and removes old images. It stops at the first error and prints `FAILED at step: …`; the old containers
keep running until the new ones start.

## Roll back to the previous commit

```bash
cd ~/flexikeysweb
git log --oneline -5                 # the commit before the bad one
git checkout <commit>                # the code only; the database stays as it is
cd deploy && FK_SKIP_PULL=1 ./deploy.sh
git checkout main                    # afterwards, so the next ./deploy.sh pulls again
```

Database changes are never undone automatically. If the bad update had a migration, restore last night's backup
(below) or ask the developer for a downgrade; never edit a pushed migration.

## Logs, disk and memory

```bash
fk ps                          # what runs, and the health of api and postgres
fk logs -f --tail 200 api      # also: web, worker, caddy, postgres, minio, redis
fk exec postgres psql -U flexikeys flexikeys
df -h /                        # disk: act when "Use%" is over 80 %
docker system df               # how much of it Docker uses
free -h                        # memory: "available" should stay over 500 MB
docker stats --no-stream       # memory per service
```

Disk nearly full: `docker image prune -af` (old images), `docker builder prune -f` (build cache), and check
`~/backups` (database dumps only, 14 days).

## Backups

`backup.sh` runs every night at 03:15. Add it with `crontab -e`:

```
15 3 * * *  /home/deploy/flexikeysweb/deploy/backup.sh >> /home/deploy/backups/backup.log 2>&1
```

What it does:
- **The database**: `~/backups/<date>/db.sql.gz` (and `commit.txt`, the code that matches it) on this server, 14 days.
- **The files** (photos, voice notes, videos in MinIO): only to `BACKUP_TARGET`, never kept on this server (14 copies
  would fill the disk). rsync sends only what changed since the night before. The database dumps are copied there too.
- **`BACKUP_TARGET` empty**: the database dump is still made, then a WARNING that the files are not backed up, and the
  script ends with an error, so `backup.log` shows it every night until it is set.

Setting up `BACKUP_TARGET` (a second machine you can reach with SSH, with enough disk for all the files):
```bash
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""         # if the deploy user has no key yet
ssh-copy-id backup@backup-host                          # once; the backup machine's user and address
ssh backup@backup-host 'mkdir -p /srv/flexikeys-backup'  # also saves its address in ~/.ssh/known_hosts
# in .env.prod:  BACKUP_TARGET=backup@backup-host:/srv/flexikeys-backup
./backup.sh                                             # try it by hand once
```
The second machine needs `rsync` installed. The backups hold health answers encrypted with `HEALTH_KEYS`; keep that
key apart from the backups.

## Restore a backup

**Test it** (once a month): `./restore.sh 2026-11-28` loads that day's database dump into a **fresh** database
(`flexikeys_restore_2026_11_28`) and prints the migration and the number of accounts and children. The live database
is not touched. Remove the copy afterwards with the command it prints.

**Use it for real** (the live database or files are lost):
```bash
cd ~/flexikeysweb/deploy
fk stop api worker web
gunzip -c ~/backups/<date>/db.sql.gz | fk exec -T postgres psql -U flexikeys flexikeys
# the files, from BACKUP_TARGET back into the MinIO volume (MinIO stopped while it runs):
fk stop minio
fk run --rm --no-deps -v flexikeys_minio:/minio-rw backup-copy rsync -a --chown=1001:0 \
  -e "ssh -i /ssh/id_ed25519 -o UserKnownHostsFile=/ssh/known_hosts" "<BACKUP_TARGET>/minio/" /minio-rw/
fk start minio                       # 1001 = the user MinIO runs as; without --chown it cannot read the files
git -C .. checkout "$(cat ~/backups/<date>/commit.txt)" && FK_SKIP_PULL=1 ./deploy.sh   # or stay on main if it has no new migration
```
If this server itself is gone, the database dumps are also at `<BACKUP_TARGET>/db/`.

## Test the whole thing on your own computer

Make a throw-away `.env.prod` from the example with `FK_DOMAIN=localhost`, `FK_ACME_EMAIL=test@example.com`,
`SITE_URL=https://localhost`, `API_PUBLIC_URL=https://api.localhost`, `CORS_ORIGINS=https://localhost`,
`S3_PUBLIC_ENDPOINT=https://files.localhost`, `FK_STORAGE_ORIGIN=https://files.localhost`, `ENV=dev` and random
secrets, then `FK_SKIP_PULL=1 ./deploy.sh`. Caddy makes its own certificates for `localhost`; the browser warns once
per address (open `https://files.localhost` once and accept, or uploads fail). Afterwards
`docker compose -f compose.prod.yml --env-file .env.prod down -v` and delete `.env.prod`.

On Windows there is no bash: run the scripts in a Linux container with the Docker CLI (`docker:cli` plus
`apk add bash git gzip coreutils findutils`, the Docker socket mounted, and the repository mounted at the same path
Docker Desktop uses: `/run/desktop/mnt/host/c/...`).

## Load test (B120)

`loadtest.mjs` signs up 50 parents at once. It needs a test sign-in that skips the SMS:

> **Warning.** `FK_LOADTEST_SECRET` turns on a sign-in without SMS for the numbers `+998 00 …` (no real phone has
> them). Set it only for the test, then **empty it and run `./deploy.sh` again**. While it is set, anyone who knows
> the secret can make accounts without a phone.

```bash
node loadtest.mjs                         # against https://localhost (the local stack)
node loadtest.mjs --production            # against https://flexikeys.org; refuses without --production
node loadtest-cleanup.mjs [--production]  # deletes every load-test account and its data
```
Both read `FK_LOADTEST_SECRET` from the environment (the same value as in `deploy/.env.prod`; the server only accepts
a value of 32 characters or more in production). Each parent signs up with a `+998 00 …` number, adds a child, gives
the health consent, answers the quick start, opens the plan and saves one game record. The numbers are kept in
`deploy/.loadtest-phones.json` (not in git), so `loadtest-cleanup.mjs` deletes exactly those accounts, even after a
crash halfway; each one deletes itself like a parent would (the family, the children and their data).

Result on the local stack (23 Nov 2026, Windows laptop, Docker with 8 CPUs): 50 parents, 0 errors, slowest step
"quick plan" p95 1.3 s. With one server process it was 2–4.4 s, so `compose.prod.yml` runs `API_WORKERS` processes
(4 by default, about 110 MB each).

After the test, check nothing is left:

```bash
docker compose -f compose.prod.yml --env-file .env.prod exec -T postgres sh -c \
  'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "select count(*) from users where phone like '"'"'+99800%'"'"'"'
```
