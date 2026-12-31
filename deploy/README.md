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

In this order: DNS (below) → `check-dns.sh` passes → the code on the server → `.env.prod` → `deploy.sh` → a check on
a phone.

1. **DNS at ahost.uz** (next section). Four A records to the server's IP address: `@` (flexikeys.org), `www`, `api`,
   `files`. Caddy can only get certificates after this.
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
   health answers in any backup can never be read again. `FK_SERVER_IP` is the server's address; `SMTP_PASSWORD` is
   the Zoho app password (section "Email (Zoho)").
   Then wait for DNS: `./check-dns.sh` until all four lines say OK (`sudo apt -y install dnsutils` if it asks).
5. **Start.** `./deploy.sh` (it runs `check-dns.sh` first and stops if DNS is not ready). The first build takes 10–15 minutes. It prints `== <step>` for each step and, at the
   end, the server's health check. Then open `https://flexikeys.org` in a browser: Caddy gets the certificates on the
   first visit (a few seconds).
6. **The first admin account** and the content:
   ```bash
   fk exec api python -m app.cli create-admin you@example.com   # your own email; it prints a key
   ```
   Put the printed key into an authenticator app (Google Authenticator, Aegis): admins sign in with the email code and
   then the authenticator code. Lost phone: `fk exec api python -m app.cli reset-second-step you@example.com`.
   Then load the exercise library, the daily questions and the Home Kit boxes:
   ```bash
   fk exec api python -m app.cli load-exercises
   fk exec api python -m app.cli load-daily-questions
   fk exec api python -m app.cli load-kits
   ```
7. **Nightly backups** (below): set `BACKUP_TARGET`, then add the cron line.

8. **Check on a phone:** open `https://flexikeys.org` on a phone (mobile data, not the office Wi-Fi), sign up with a
   real email, get the code by email, add a child, upload a photo on My Voice, play one game.

## DNS at ahost.uz

Done once, in the browser, after the server is ready and before the first `deploy.sh`. `SERVER_IP` below means the
server's IPv4 address (the same as `FK_SERVER_IP`).

1. **Check who answers for the domain:** `dig +short NS flexikeys.org`.
   - `rdns1.ahost.uz`, `rdns2.ahost.uz`, `rdns3.ahost.uz` → the records are edited at ahost.uz (step 2). This was the
     case on 28 Nov 2026.
   - Anything else (for example Cloudflare or Vercel, set up earlier by someone) → edit the records **there** instead;
     changes at ahost.uz would do nothing. Do not change the name servers unless there is no other way.
2. **Open the DNS editor:** `https://clients.ahost.uz` → Domains (Домены) → `flexikeys.org` → **Управление**
   (Manage) → the DNS page (usually «Управление DNS» / DNS Management). No DNS editor there: ask ahost.uz support to
   add the records in the table below.
3. **Remove old records first:** the parking-page **A** record for `@` (on 28 Nov 2026 it was `185.196.212.52`), any
   **AAAA** record for `@` or `www`, and the old `www` **CNAME** (it pointed to `flexikeys.org`). One name must have
   exactly one A record.
4. **Add:**

   | Type | Name (host) | Value | TTL |
   |---|---|---|---|
   | A | `@` (or empty) | `SERVER_IP` | 300 (or the lowest allowed) |
   | A | `www` | `SERVER_IP` | 300 |
   | A | `api` | `SERVER_IP` | 300 |
   | A | `files` | `SERVER_IP` | 300 |
   | CNAME | `demo` | the target Vercel shows after adding `demo.flexikeys.org` in the Vercel project → Settings → Domains | 300 |

   Some panels want the full name (`api.flexikeys.org`) instead of `api`. If a saved record shows as
   `api.flexikeys.org.flexikeys.org`, delete it and enter only `api`.
5. **Leave the MX and TXT records alone.** They are the team's email (Zoho: `mx.zoho.eu`, `v=spf1 include:zohomail.eu`,
   `zoho-verification`). Deleting them stops the email.
6. **Wait and check:** on the server, `./check-dns.sh` until all four lines say OK. Usually 5–30 minutes, sometimes a
   few hours. Only then run `./deploy.sh` for the first time.
7. **After it works,** raise the TTL to 3600 (fewer lookups; nothing else changes).

## Email (Zoho CPaaS)

People sign in with their email and a 6-digit code sent there (B124). The codes go from `no-reply@flexikeys.org`
through Zoho CPaaS (ex-ZeptoMail, EU region) and its HTTP API (`MAIL_PROVIDER=zeptomail`, B158). With `ENV=prod` the
server refuses the simulated email (it would show codes on screen to anyone). Helper and therapist invites go the same
way.

1. **Copy the token from Zoho.** `https://cpaas.zoho.eu` → Mail Agents → `flexikeys` → SMTP/API → API tab → copy the
   "Send Mail token". It is a long password that lets anyone send email as FlexiKeys. **Never paste it in a chat, a
   GitHub issue or a commit.** If it leaks, delete it on the same Zoho page and make a new one.
2. **Put it on the server:** `nano ~/flexikeysweb/deploy/.env.prod` and set these lines (the token after the `=`, no
   quotes, no spaces; **delete the `Zoho-enczapikey ` that Zoho's copy button puts in front**: `deploy.sh` reads
   this file as a shell script and the space stops it):
   ```
   MAIL_PROVIDER=zeptomail
   ZEPTOMAIL_TOKEN=<paste here>
   MAIL_FROM="FlexiKeys <no-reply@flexikeys.org>"
   MAIL_REPLY_TO=info@flexikeys.org
   ```
   Save with Ctrl+O, Enter, then Ctrl+X.
3. **Restart:** `cd ~/flexikeysweb/deploy && ./deploy.sh`. If the api does not start, `fk logs api | tail -40`;
   "needs ZEPTOMAIL_TOKEN" means the line is missing or misspelled.
4. **Test:** on `https://flexikeys.org`, sign up with your own Gmail and also a Mail.ru or Yandex address (many parents
   use them), once in each language. The code arrives in a few seconds from `FlexiKeys <no-reply@flexikeys.org>`. The
   first time, check Spam and press "Not spam". Nothing arrives: `fk logs api | grep -i mail` shows Zoho's reason (for
   example 401 = wrong token, or a limit while the account is still in review).
5. **Zoho review.** New CPaaS accounts may send only a few emails, or only to the team's own addresses, until Zoho
   approves them. If codes fail with a limit error, finish the review form on the Zoho CPaaS account page ("one-time
   sign-in codes for a children's therapy app, about 50–100 a day, no marketing").
6. **The first week:** the Zoho dashboard shows delivered and bounced. Bounces above about 5% mean people mistype
   emails or a provider blocks us.
7. If sending fails, the person sees "We could not send the email. Please try again in a few minutes" and no code.
   Deleting the token in Zoho stops the server's sending at once.

**Fallback (SMTP).** The old way still works: `MAIL_PROVIDER=smtp` with the `info@flexikeys.org` Zoho Mail mailbox
(`SMTP_USER=info@flexikeys.org`, `SMTP_PASSWORD=<a Zoho app password>`, host `smtppro.zoho.eu`, port 465, and
`MAIL_FROM="FlexiKeys <info@flexikeys.org>"`). The Zoho Mail plan must include SMTP.

## Telegram login

"Log in with Telegram" (B168) is a button on `/login` and `/signup`, under Google's; the email code stays below it. It is
Telegram's OpenID Connect login (a plain redirect to `oauth.telegram.org` and back, no Telegram script on our pages).
While `TELEGRAM_PROVIDER=off` (the default) there is no button.

1. **Make the bot.** In Telegram, open @BotFather → `/newbot` → name **FlexiKeys**, username for example
   `FlexiKeysBot`. Set the FlexiKeys logo as its photo (`/setuserpic`): parents see the bot's name and photo in the
   confirm box.
2. **Allow our addresses.** @BotFather → the bot → **Login Widget** → Allowed URLs: `https://flexikeys.org` and
   `https://flexikeys.org/api/v1/auth/telegram/callback` (a test server: its two addresses too).
3. **Leave the signing algorithm on RS256** (Login Widget → Advanced). ES256 also works; EdDSA and ES256K would
   drop the name and the phone.
4. **Put the keys on the server.** BotFather shows the **Client ID** and **Client Secret**. They go only into
   `nano ~/flexikeysweb/deploy/.env.prod`, never into a chat, a GitHub issue or a commit:
   ```
   TELEGRAM_PROVIDER=oidc
   TELEGRAM_CLIENT_ID=<the Client ID>
   TELEGRAM_CLIENT_SECRET=<the Client Secret>
   TELEGRAM_REDIRECT_URI=https://flexikeys.org/api/v1/auth/telegram/callback
   TELEGRAM_BOT_TOKEN=<the bot token from /newbot; not used yet, the Mini App will need it>
   ```
   Then `cd ~/flexikeysweb/deploy && ./deploy.sh`. "needs TELEGRAM_CLIENT_ID" in `fk logs api` means a line is
   missing. If the secret leaks: BotFather → Login Widget → make a new secret, put it here, `./deploy.sh`.
5. **Test on a phone:** sign up with Telegram in a fresh browser; sign out; sign in again; on another device, sign in
   with an email account and press Account → "Link Telegram"; open the flexikeys.org link from a Telegram chat
   (Telegram's own browser) and log in there too. Problems: `fk logs api | grep -i telegram` (no tokens are logged).

How it decides the account: a Telegram already linked → that account; else an old phone account with the phone
Telegram verified → Telegram is added to it; else the person chooses "I'm new" (a new account, the name from
Telegram) or "I already have an account with email" (the email code once, then Telegram is added to that account).

## Google login

"Continue with Google" (B231) is the first button on `/login` and `/signup`. It is a plain redirect to Google
and back, no Google script on our pages. While `GOOGLE_PROVIDER=off` (the default) there is no button.

1. **Make the project.** Open https://console.cloud.google.com/auth with the team's Google account → new project
   **FlexiKeys** → **Get started**: app name FlexiKeys, support email, audience **External**.
2. **Branding:** home page `https://flexikeys.org`, privacy policy `https://flexikeys.org/privacy`, terms
   `https://flexikeys.org/terms`, authorized domain `flexikeys.org`. We only ask for the email and the name, so Google
   does not need to review the app's access. A logo is optional and makes Google check the brand first.
3. **Clients → Create client → Web application.** Authorized redirect URI, exactly:
   `https://flexikeys.org/api/v1/auth/google/callback`. Copy the Client ID and the Client Secret at once: Google shows
   the secret only when it is made.
4. **Audience → Publish app.** In "Testing" only the listed test users can sign in.
5. **Put the keys on the server.** Only into `nano ~/flexikeysweb/deploy/.env.prod`, never into a chat or a commit:
   ```
   GOOGLE_PROVIDER=oidc
   GOOGLE_CLIENT_ID=<the Client ID>
   GOOGLE_CLIENT_SECRET=<the Client Secret>
   GOOGLE_REDIRECT_URI=https://flexikeys.org/api/v1/auth/google/callback
   ```
   Then `cd ~/flexikeysweb/deploy && ./deploy.sh`. Problems: `fk logs api | grep -i google` (no tokens are logged).

How it decides the account: the email. The same address opens the same account by Google and by the emailed code. Only
Gmail and Google Workspace addresses are accepted, because Google is in charge of those; anyone else is asked to use
the emailed code. In the Android app (1.1.0 and newer) Google's page opens in a browser tab and comes back to the app
(`B232`): the same client and the same redirect address, nothing to add in the console. Older apps hide the button.

## SMS (Eskiz)

Later, once the team can open an Eskiz account (it needs a YATT or a company). Until then `SMS_PROVIDER=fake`, and in
production the phone sign-in is switched off (`phone_sign_in_off`): everyone signs in by email.
With `SMS_PROVIDER=eskiz` the phone sign-in comes back, with the code by SMS through Eskiz.uz.

1. Make an account at `https://my.eskiz.uz` with the team's email, and top up the balance.
2. Eskiz only delivers texts it has approved. In the cabinet, send these texts for moderation (templates), `XXXXXX`
   being the code and `{url}` the link:
   - `FlexiKeys: XXXXXX` (the sign-in code; the server sends exactly this)
   - the three therapist invites in `apps/api/app/modules/therapists/service.py` (`INVITE_SMS`, uz / ru / en)
   Until a template is approved, Eskiz only sends its own test text, and real codes do not arrive.
3. Optional: ask Eskiz for the sender name `FlexiKeys` (needs company documents). Until then `ESKIZ_FROM=4546`.
4. In `.env.prod`: `SMS_PROVIDER=eskiz`, `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`, then `./deploy.sh`.
5. If Eskiz fails (no balance, a text not approved, Eskiz down), the parent sees "We could not send the SMS. Please try
   again in a few minutes" and the reason is in `fk logs api | grep -i sms`.

## Domain renewal

`flexikeys.org` is registered at ahost.uz and **expires on 25.10.2027** (renewal about 218,200 UZS). If it expires,
the website, the API and file uploads all stop at once. Turn on **auto-renew** in the ahost.uz client area, or put a
reminder in the calendar for **1 Oct 2027**, and agree who pays.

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

## Brain Battle (temporary)

Brain Battle (`apps/brain-battle`) is a live class quiz game in C++, made for the CAU presentation. It runs at
`https://battle.flexikeys.org` for one class only. It is its own container (`battle`, profile `battle`, no ports) and
its own Caddy site. The website, the server and the database are not touched, and `./deploy.sh` never starts it.

1. **DNS at ahost.uz:** add one record: type **A**, name **`battle`**, value `SERVER_IP` (as `FK_SERVER_IP`). No AAAA.
2. **Turn it on:** `./battle.sh up`. It checks the DNS first and stops if it is not ready (then run it again in a few
   minutes). Caddy only asks Let's Encrypt for a certificate after the check passes. The first time, Caddy is
   recreated once and the website may blink for about 2 seconds. At the end it prints the two addresses:
   - Big screen: `https://battle.flexikeys.org/host.html` → ⚡ Quick match → Create game.
   - Players: `https://battle.flexikeys.org`.
3. **Look:** `./battle.sh status` shows the container, whether the Caddy site is on, and the DNS answer.
4. **After the class:** `./battle.sh down`. It copies the match results (CSV) to `deploy/battle-results-<date>/` (not
   in git), turns off the Caddy site and removes the container. Then delete the `battle` A record at ahost.uz.

To remove it from the code as well, revert its pull request. The leftover results volume goes with
`docker volume rm flexikeys_battle_results`, and the image with `docker image rm flexikeys-battle`.

## Test the whole thing on your own computer

Make a throw-away `.env.prod` from the example with `FK_DOMAIN=localhost`, `FK_ACME_EMAIL=test@example.com`,
`SITE_URL=https://localhost`, `API_PUBLIC_URL=https://api.localhost`, `CORS_ORIGINS=https://localhost`,
`S3_PUBLIC_ENDPOINT=https://files.localhost`, `FK_STORAGE_ORIGIN=https://files.localhost`, `ENV=dev`,
`SMS_PROVIDER=fake` (the code shows on screen) and random secrets, then `FK_SKIP_PULL=1 ./deploy.sh` (it skips the
DNS check for `localhost`). Caddy makes its own certificates for `localhost`; the browser warns once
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
