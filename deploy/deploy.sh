#!/usr/bin/env bash
# Update the production server to the latest main (B111, Update 4 task 1): pull, build, database changes once, start,
# health check, remove old images. Run on the server from the deploy/ folder: ./deploy.sh
# It stops at the first error and says which step failed; the old containers keep running until the new ones start.
set -euo pipefail
cd "$(dirname "$0")"

STEP="start"
trap 'echo >&2; echo "FAILED at step: $STEP. Nothing after it was done. Look at the error above." >&2' ERR
step() { STEP="$1"; echo; echo "== $1"; }

COMPOSE=(docker compose -f compose.prod.yml --env-file .env.prod)
if [ ! -f .env.prod ]; then
  echo "deploy/.env.prod is missing. Make it first: cp .env.prod.example .env.prod && chmod 600 .env.prod" >&2
  echo "then fill in every empty value (README.md, First start)." >&2
  exit 1
fi
set -a # the server's own settings (not in git), exported for docker compose
# shellcheck source=/dev/null
. ./.env.prod
set +a
missing=()
for name in FK_DOMAIN FK_ACME_EMAIL POSTGRES_PASSWORD S3_SECRET_KEY JWT_SECRET HEALTH_KEYS S3_PUBLIC_ENDPOINT \
  FK_STORAGE_ORIGIN; do
  [ -n "${!name:-}" ] || missing+=("$name")
done
if [ ${#missing[@]} -gt 0 ]; then
  echo "deploy/.env.prod has empty values: ${missing[*]}. Fill them in first (README.md, First start)." >&2
  exit 1
fi

# DNS first: Caddy asks Let's Encrypt for certificates on start, and wrong DNS makes it fail again and again until
# Let's Encrypt blocks the domain for hours. A test on your own computer (localhost) needs no DNS.
step "DNS points at this server (check-dns.sh)"
if [ "$FK_DOMAIN" = "localhost" ]; then
  echo "   skipped: FK_DOMAIN=localhost"
else
  ./check-dns.sh
fi

step "git pull"
if [ "${FK_SKIP_PULL:-}" = "1" ]; then echo "   skipped (FK_SKIP_PULL=1)"; else git pull --ff-only; fi
echo "   now at $(git log --oneline -1)"

# One after the other, not in parallel: the server has 4 GB of RAM and the website build alone needs about 2 GB.
step "build the server (api)"
"${COMPOSE[@]}" build api
step "build the website (web)"
"${COMPOSE[@]}" build web

step "start the database, Redis and file storage"
"${COMPOSE[@]}" up -d --wait postgres redis minio

step "database changes (alembic upgrade head)"
"${COMPOSE[@]}" run --rm --no-deps api alembic upgrade head

step "file storage: bucket ${S3_BUCKET} exists and is private"
"${COMPOSE[@]}" run --rm --no-deps minio-setup

step "start everything"
"${COMPOSE[@]}" up -d --remove-orphans --wait

step "health check"
"${COMPOSE[@]}" exec -T api python -c \
  "import urllib.request; print(urllib.request.urlopen('http://localhost:8000/healthz').read().decode())"

step "remove old images (the disk is 40 GB)"
docker image prune -f

echo
echo "Done. From outside: curl https://api.${FK_DOMAIN:-flexikeys.org}/healthz"
