#!/usr/bin/env bash
# Brain Battle (the CAU class game, apps/brain-battle) at https://battle.<FK_DOMAIN>, for a short time only.
# It never touches the website, the server (api) or the database: it adds one container and one Caddy site.
#   ./battle.sh up       DNS check, build and start the game, then turn on its Caddy site (HTTPS)
#   ./battle.sh down     copy the match results out, turn off the Caddy site, remove the container (results volume kept)
#   ./battle.sh status   the container, the Caddy site and the DNS answer
# Run on the server from the deploy/ folder. See README.md, "Brain Battle (temporary)".
#
# The Caddy site file (caddy-sites/battle.caddy) only exists while the game is on, and only after DNS points here:
# Caddy asks Let's Encrypt for a certificate as soon as a site is in its config, and repeated failures from wrong DNS
# block certificates for hours.
#
# FK_BATTLE_CHECK_IP (default 127.0.0.1): where the last HTTPS check of `up` connects. Only for a test on a computer
# where Caddy's ports are not on this machine's own address (Docker Desktop: the address of host.docker.internal).
set -euo pipefail
cd "$(dirname "$0")"

STEP="start"
trap 'echo >&2; echo "FAILED at step: $STEP. Nothing after it was done. Look at the error above." >&2' ERR
step() { STEP="$1"; echo; echo "== $1"; }

COMPOSE=(docker compose -f compose.prod.yml --env-file .env.prod --profile battle)
SITE="caddy-sites/battle.caddy"

usage() {
  echo "Usage: ./battle.sh up | down | status" >&2
  exit 1
}

load_settings() {
  if [ ! -f .env.prod ]; then
    echo "deploy/.env.prod is missing: the website is not set up on this computer yet (README.md, First start)." >&2
    exit 1
  fi
  set -a # the server's own settings (not in git), exported for docker compose, as deploy.sh does
  # shellcheck source=/dev/null
  . ./.env.prod
  set +a
  DOMAIN="${FK_DOMAIN:-flexikeys.org}"
  HOST="battle.$DOMAIN"
}

caddy_running() { [ -n "$("${COMPOSE[@]}" ps -q --status running caddy)" ]; }

# A few tries: right after Caddy was recreated, it needs a moment before it takes a reload.
reload_caddy() {
  for _ in 1 2 3 4 5; do
    if "${COMPOSE[@]}" exec -T caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile; then
      echo "   Caddy reloaded"
      return 0
    fi
    sleep 2
  done
  echo "Caddy did not take the new config. Its log: ${COMPOSE[*]} logs --tail 50 caddy" >&2
  false
}

battle_up() {
  step "settings (.env.prod)"
  load_settings
  echo "   battle at https://$HOST"
  command -v curl >/dev/null || { echo "curl is missing. Install it: sudo apt -y install curl" >&2; exit 1; }
  if ! caddy_running; then
    echo "Caddy is not running. Start the website first (./deploy.sh), then run ./battle.sh up again." >&2
    exit 1
  fi

  step "DNS: battle.$DOMAIN points at this server (check-dns.sh)"
  if [ "$DOMAIN" = "localhost" ]; then
    echo "   skipped: FK_DOMAIN=localhost"
  elif ! FK_DNS_HOSTS=battle ./check-dns.sh; then
    echo >&2
    echo "DNS for $HOST is not ready. At ahost.uz -> DNS for $DOMAIN add one record:" >&2
    echo "   type: A    name: battle    value: ${FK_SERVER_IP:-<FK_SERVER_IP>}    (no AAAA record for battle)" >&2
    echo "Then wait 5-30 minutes and run ./battle.sh up again. Nothing was started." >&2
    exit 1
  fi

  step "build and start the game (container battle)"
  "${COMPOSE[@]}" up -d --build battle
  echo "   waiting for it to answer inside Docker (up to 60 s)"
  ok=0
  for _ in $(seq 1 30); do
    games="$("${COMPOSE[@]}" exec -T caddy wget -qO- http://battle:8080/api/games 2>/dev/null || true)"
    if [[ "$games" == '[{"id":'* ]]; then
      ok=1
      break
    fi
    sleep 2
  done
  if [ "$ok" -ne 1 ]; then
    echo "The game did not answer at http://battle:8080 within 60 s. Its log: ${COMPOSE[*]} logs battle" >&2
    false
  fi
  echo "   OK: /api/games answers"

  step "turn on the Caddy site $SITE"
  cp battle.caddy.template "$SITE"
  if ! "${COMPOSE[@]}" exec -T caddy test -d /etc/caddy/sites; then
    echo "   Caddy does not have the caddy-sites folder yet: it is recreated once now."
    echo "   The website may blink for about 2 seconds."
  fi
  # --no-deps: never recreate the website or the server here, even if their settings changed since the last deploy.
  "${COMPOSE[@]}" up -d --no-deps caddy
  reload_caddy

  step "HTTPS check: https://$HOST/api/games (up to 90 s; the first certificate takes a few seconds)"
  check_ip="${FK_BATTLE_CHECK_IP:-127.0.0.1}"
  curl_opts=(-sS -o /dev/null -w '%{http_code}' --max-time 10 --resolve "$HOST:443:$check_ip")
  # localhost: Caddy's own local certificate, which curl does not know. A real domain: the certificate is checked.
  if [ "$DOMAIN" = "localhost" ]; then curl_opts+=(-k); fi
  code=""
  for _ in $(seq 1 18); do
    code="$(curl "${curl_opts[@]}" "https://$HOST/api/games" 2>/dev/null || true)"
    [ "$code" = "200" ] && break
    sleep 5
  done
  if [ "$code" != "200" ]; then
    echo "https://$HOST/api/games did not answer 200 within 90 s (last answer: ${code:-none})." >&2
    echo "Caddy's log: ${COMPOSE[*]} logs --tail 50 caddy" >&2
    false
  fi
  echo "   OK: 200"

  echo
  echo "Brain Battle is on."
  echo "Big screen: https://$HOST/host.html"
  echo "Players: https://$HOST"
}

battle_down() {
  step "settings (.env.prod)"
  load_settings

  step "copy the match results out of the container"
  if [ -n "$("${COMPOSE[@]}" ps -a -q battle)" ]; then
    dest="battle-results-$(date +%Y-%m-%d-%H%M%S)"
    "${COMPOSE[@]}" cp battle:/app/results "./$dest"
    echo "   saved in deploy/$dest: $(find "$dest" -type f | wc -l) file(s)"
  else
    echo "   no battle container: nothing to copy"
  fi

  step "turn off the Caddy site $SITE"
  rm -f "$SITE"
  if caddy_running; then
    reload_caddy
  else
    echo "   Caddy is not running: no reload needed"
  fi

  step "stop and remove the battle container (the results volume battle_results stays)"
  "${COMPOSE[@]}" stop battle
  "${COMPOSE[@]}" rm -f battle

  echo
  echo "Brain Battle is off. The website was not changed."
  echo "Now delete the A record \`battle\` at ahost.uz."
}

battle_status() {
  load_settings
  state="$("${COMPOSE[@]}" ps -a --format '{{.State}} ({{.Status}})' battle)"
  echo "container battle:  ${state:-not created}"
  if [ -f "$SITE" ]; then
    echo "Caddy site:        on ($SITE exists)"
  else
    echo "Caddy site:        off (no $SITE)"
  fi
  if [ "$DOMAIN" = "localhost" ]; then
    echo "DNS $HOST:  none needed (FK_DOMAIN=localhost)"
  elif command -v dig >/dev/null; then
    for r in 1.1.1.1 8.8.8.8; do
      a="$(dig +short +time=3 +tries=2 "@$r" "$HOST" A | paste -sd ' ' - || true)"
      aaaa="$(dig +short +time=3 +tries=2 "@$r" "$HOST" AAAA | paste -sd ' ' - || true)"
      echo "DNS at $r:  A ${a:-none}, AAAA ${aaaa:-none} (should be A ${FK_SERVER_IP:-<FK_SERVER_IP>}, AAAA none)"
    done
  else
    echo "DNS:               dig is missing (sudo apt -y install dnsutils)"
  fi
}

[ $# -eq 1 ] || usage
case "$1" in
  up) battle_up ;;
  down) battle_down ;;
  status) battle_status ;;
  *) usage ;;
esac
