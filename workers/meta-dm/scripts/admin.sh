#!/usr/bin/env bash
# Administrator actions on the deployed Worker. Run it yourself, from workers/meta-dm:
#   bash scripts/admin.sh erase --username <instagram_username>   # one person (the one who asked by DM)
#   bash scripts/admin.sh erase --sender-id <id>                   # one person, by the id Instagram gives them
#   bash scripts/admin.sh erase --all                              # everyone (all temporary records)
#   bash scripts/admin.sh test-alert                               # one test message to the Telegram chat
# Needs META_DM_URL (https://<worker>.workers.dev) and IG_USER_ID in the environment. ADMIN_TOKEN is typed hidden and
# sent through curl's stdin (not on the command line, not in shell history). Each call gets a fresh timestamp and a
# single-use nonce, so a copied request cannot be replayed. The answer contains counts only.
set -euo pipefail
: "${META_DM_URL:?export META_DM_URL=https://<worker>.workers.dev}"
: "${IG_USER_ID:?export IG_USER_ID=<Instagram professional account id>}"

ACTION=${1:-}; shift || true
case "$ACTION" in
  erase)
    case "${1:-}" in
      --username)  [[ "${2:-}" =~ ^[A-Za-z0-9._]{1,30}$ ]] || { echo "Usuario no válido"; exit 1; }; EXTRA="\"username\":\"$2\"" ;;
      --sender-id) [[ "${2:-}" =~ ^[0-9]{5,30}$ ]] || { echo "Id no válido"; exit 1; }; EXTRA="\"sender_id\":\"$2\"" ;;
      --all)       read -r -p "¿Borrar los registros temporales de TODAS las personas? Escribe BORRAR: " OK; [ "$OK" = "BORRAR" ] || exit 1; EXTRA="\"scope\":\"all\"" ;;
      *) echo "Uso: admin.sh erase --username U | --sender-id ID | --all"; exit 1 ;;
    esac
    PATH_PART=erase ;;
  test-alert) EXTRA=""; PATH_PART=test-alert ;;
  *) echo "Uso: admin.sh erase … | test-alert"; exit 1 ;;
esac

read -r -s -p "ADMIN_TOKEN (no se mostrará): " ADMIN; echo
TS=$(python3 -c 'import time; print(int(time.time() * 1000))')
NONCE=$(openssl rand -hex 16)
BODY="{\"account\":\"$IG_USER_ID\",\"ts\":$TS,\"nonce\":\"$NONCE\"${EXTRA:+,$EXTRA}}"
printf 'url = "%s/meta/admin/%s"\nrequest = "POST"\nheader = "Authorization: Bearer %s"\nheader = "Content-Type: application/json"\ndata = %s\nsilent\nmax-time = 30\nwrite-out = "\\nHTTP %%{http_code}\\n"\n' \
  "$META_DM_URL" "$PATH_PART" "$ADMIN" "$(python3 -c 'import json,sys; print(json.dumps(sys.argv[1]))' "$BODY")" | curl --config -
unset ADMIN
