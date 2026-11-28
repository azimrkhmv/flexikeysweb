#!/usr/bin/env bash
# Restore one day's database backup into a FRESH database, to test that the backup works (B111, Update 4 task 1).
# The live database is never touched: the copy goes into a new database named flexikeys_restore_<date> in the same
# PostgreSQL, and the script refuses any other name.
#   ./restore.sh 2026-11-28
# The MinIO files are not on this server (backup.sh sends them to BACKUP_TARGET only); README.md says how to bring
# them back. Using a restored copy for real (after a disaster) is a manual step on purpose: README.md, Restore.
set -euo pipefail
cd "$(dirname "$0")"
[ -f .env.prod ] || { echo "deploy/.env.prod is missing" >&2; exit 1; }
set -a # the server's own settings (not in git), exported for docker compose
# shellcheck source=/dev/null
. ./.env.prod
set +a

DAY="${1:?usage: ./restore.sh <YYYY-MM-DD>}"
[[ "$DAY" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || { echo "the date must look like 2026-11-28" >&2; exit 1; }
DIR="${BACKUP_ROOT:-$HOME/backups}/$DAY"
[ -f "$DIR/db.sql.gz" ] || { echo "no backup at $DIR/db.sql.gz" >&2; exit 1; }
COMPOSE=(docker compose -f compose.prod.yml --env-file .env.prod)
NAME="flexikeys_restore_${DAY//-/_}"
[ "$NAME" != "$POSTGRES_DB" ] || { echo "refusing: $NAME is the live database" >&2; exit 1; }
PSQL=("${COMPOSE[@]}" exec -T postgres psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER")

echo "== fresh database $NAME"
"${PSQL[@]}" -d postgres -c "DROP DATABASE IF EXISTS $NAME" -c "CREATE DATABASE $NAME"
echo "== load $DIR/db.sql.gz"
gunzip -c "$DIR/db.sql.gz" | "${PSQL[@]}" -q -d "$NAME" >/dev/null 2> >(grep -v 'does not exist, skipping' >&2)
echo "== check"
"${PSQL[@]}" -d "$NAME" -c "SELECT version_num AS migration FROM alembic_version" \
  -c "SELECT count(*) AS accounts FROM users" -c "SELECT count(*) AS children FROM children"
echo "Done. The live database $POSTGRES_DB was not touched."
echo "Remove the copy when finished: docker compose -f compose.prod.yml --env-file .env.prod exec postgres dropdb -U $POSTGRES_USER $NAME"
