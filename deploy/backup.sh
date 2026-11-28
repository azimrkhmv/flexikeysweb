#!/usr/bin/env bash
# Nightly backup (B111, Update 4 task 1). Run on the server from cron at 03:15:
#   15 3 * * *  /home/deploy/flexikeysweb/deploy/backup.sh >> /home/deploy/backups/backup.log 2>&1
#
# On this server: only the database, ~/backups/<date>/db.sql.gz (pg_dump, gzip) and commit.txt, kept 14 days.
# The MinIO files go ONLY to BACKUP_TARGET (user@host:/path, rsync over SSH): 14 full copies of the files would fill
# the 40 GB disk. rsync sends only what changed since last night.
# BACKUP_TARGET empty: the database dump is still made, then a warning and exit code 1, so the cron log shows it.
set -euo pipefail
cd "$(dirname "$0")"
[ -f .env.prod ] || { echo "deploy/.env.prod is missing" >&2; exit 1; }
set -a # the server's own settings (not in git), exported for docker compose
# shellcheck source=/dev/null
. ./.env.prod
set +a

export BACKUP_ROOT="${BACKUP_ROOT:-$HOME/backups}"
COMPOSE=(docker compose -f compose.prod.yml --env-file .env.prod)
DAY="$(date +%Y-%m-%d)"
DIR="$BACKUP_ROOT/$DAY"
mkdir -p "$DIR"
chmod 700 "$BACKUP_ROOT"

echo "== $(date -Is) database -> $DIR/db.sql.gz"
"${COMPOSE[@]}" exec -T postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --clean --if-exists \
  | gzip -9 > "$DIR/db.sql.gz.part"
mv "$DIR/db.sql.gz.part" "$DIR/db.sql.gz"
git -C .. rev-parse HEAD > "$DIR/commit.txt" # the code that matches this database
ls -lh "$DIR"

echo "== keep 14 days of database dumps"
find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d -name '20??-??-??' -mtime +13 -print -exec rm -rf {} +

if [ -z "${BACKUP_TARGET:-}" ]; then
  echo >&2
  echo "WARNING: BACKUP_TARGET is empty in deploy/.env.prod." >&2
  echo "WARNING: the database dump is on THIS server only, and the MinIO files (photos, voice, videos) are NOT" >&2
  echo "WARNING: backed up at all. Set BACKUP_TARGET=user@host:/path (README.md, Backups)." >&2
  exit 1
fi

# rsync runs in a small helper container (compose.prod.yml, backup-copy) that reads the MinIO volume and this
# user's SSH key (~/.ssh/id_ed25519 and known_hosts) read-only.
SSH="ssh -i /ssh/${BACKUP_SSH_KEY:-id_ed25519} -o UserKnownHostsFile=/ssh/known_hosts -o BatchMode=yes"
echo "== database dumps -> $BACKUP_TARGET/db/"
"${COMPOSE[@]}" run --rm --no-deps backup-copy rsync -a --delete -e "$SSH" /backups/ "$BACKUP_TARGET/db/"
echo "== MinIO files -> $BACKUP_TARGET/minio/ (only what changed)"
"${COMPOSE[@]}" run --rm --no-deps backup-copy rsync -a --delete -e "$SSH" \
  --exclude=/.root_user --exclude=/.root_password /minio/ "$BACKUP_TARGET/minio/" # MinIO's password stays here
echo "== $(date -Is) done"
