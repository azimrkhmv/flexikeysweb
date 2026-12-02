#!/usr/bin/env bash
# Is the domain pointing at this server yet? (Update 4 task 1; README.md "DNS at ahost.uz".)
# Asks two public resolvers (Cloudflare 1.1.1.1 and Google 8.8.8.8) about FK_DOMAIN, www., api. and files. and checks:
#   - exactly one IPv4 address (A record), and it is FK_SERVER_IP (two = an old parking record is still there);
#   - no IPv6 address (AAAA record): the server has no IPv6, and a leftover AAAA makes Let's Encrypt fail.
# deploy.sh runs it first: Caddy asks Let's Encrypt for certificates on start, and repeated failures from wrong DNS
# hit Let's Encrypt's limits and block certificates for hours.
# Exit 0 only when all four names are OK. demo. (the Vercel demo) only gives a warning.
#   ./check-dns.sh                          # reads deploy/.env.prod
#   FK_ENV_FILE=/path/other.env ./check-dns.sh
#   FK_DNS_HOSTS=battle ./check-dns.sh      # other names only (battle.sh); then demo. is not looked at
set -euo pipefail
cd "$(dirname "$0")"

ENV_FILE="${FK_ENV_FILE:-.env.prod}"
[ -f "$ENV_FILE" ] || { echo "$ENV_FILE is missing (cp .env.prod.example .env.prod)" >&2; exit 1; }
# Only the two values this script needs, without running the whole file.
read_value() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1 | tr -d '\r"'"'"; }
DOMAIN="$(read_value FK_DOMAIN)"
IP="$(read_value FK_SERVER_IP)"
DOMAIN="${DOMAIN:-flexikeys.org}"
[ -n "$IP" ] || { echo "FK_SERVER_IP is empty in $ENV_FILE: put the server's IPv4 address there" >&2; exit 1; }

if ! command -v dig >/dev/null; then
  echo "dig is missing. Install it: sudo apt -y install dnsutils" >&2
  exit 1
fi

RESOLVERS=(1.1.1.1 8.8.8.8)
# The answers of type $1 for name $2 from resolver $3; a CNAME on the way is followed by dig, its line dropped here.
ask() { dig +short +time=3 +tries=2 "@$3" "$2" "$1" | grep -E "$4" | sort -u || true; }

HOSTS="${FK_DNS_HOSTS:-@ www api files}"

failed=0
# shellcheck disable=SC2086 # a list of names, split on spaces on purpose
for host in $HOSTS; do
  if [ "$host" = "@" ]; then name="$DOMAIN"; label="@"; else name="$host.$DOMAIN"; label="$host"; fi
  problems=()
  for r in "${RESOLVERS[@]}"; do
    a="$(ask A "$name" "$r" '^[0-9.]+$')"
    aaaa="$(ask AAAA "$name" "$r" ':')"
    count=$(printf '%s' "$a" | grep -c . || true)
    if [ "$count" -eq 0 ]; then
      problems+=("no A record. At ahost.uz add: A  $label  $IP")
    elif [ "$count" -gt 1 ]; then
      problems+=("$count A records ($(echo "$a" | paste -sd ' ' -)): keep only $IP, delete the others at ahost.uz")
    elif [ "$a" != "$IP" ]; then
      problems+=("A record is $a, should be $IP. At ahost.uz change it to: A  $label  $IP")
    fi
    if [ -n "$aaaa" ]; then
      problems+=("AAAA record $(echo "$aaaa" | paste -sd ' ' -): delete every AAAA record for $label at ahost.uz")
    fi
  done
  if [ ${#problems[@]} -eq 0 ]; then
    printf '%-24s OK (%s)\n' "$name" "$IP"
  else
    failed=1
    # The same problem seen by both resolvers is printed once.
    printf '%-24s WRONG: %s\n' "$name" "$(printf '%s\n' "${problems[@]}" | sort -u | paste -sd '|' - | sed 's/|/ + /g')"
  fi
done

if [ -z "${FK_DNS_HOSTS:-}" ]; then
  demo="demo.$DOMAIN"
  cname="$(dig +short +time=3 +tries=2 @1.1.1.1 "$demo" CNAME || true)"
  if [ -n "$cname" ]; then
    printf '%-24s OK (CNAME %s)\n' "$demo" "$cname"
  else
    printf '%-24s warning: no CNAME yet (only the Vercel demo needs it; add it from Vercel -> Settings -> Domains)\n' "$demo"
  fi
fi

if [ "$failed" -ne 0 ]; then
  echo
  echo "DNS is not ready: fix the lines marked WRONG at ahost.uz, wait 5-30 minutes, run ./check-dns.sh again." >&2
  echo "Do NOT run deploy.sh before every line says OK (Let's Encrypt blocks certificates after repeated failures)." >&2
  exit 1
fi
echo "DNS is ready for $DOMAIN."
