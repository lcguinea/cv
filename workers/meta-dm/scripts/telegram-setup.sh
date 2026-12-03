#!/usr/bin/env bash
# Telegram alerts for meta-dm: checks the bot token, finds Luis's chat id and (only with --save) stores both as
# Cloudflare secrets. Run it yourself, from workers/meta-dm:  bash scripts/telegram-setup.sh [--save]
#
# The token is typed hidden (read -s), never printed, never written to disk or shell history, and never put on a
# command line (curl gets the URL through stdin, so it does not show in `ps`). Output: the bot's @username and the
# last 3 digits of the chat id. Nothing is sent to Telegram except getMe and getUpdates (reads).
# --save runs `wrangler secret put` twice: an external change on Luis's Cloudflare account (needs his go-ahead; if the
# Worker does not exist yet, wrangler offers to create it).
set -euo pipefail
cd "$(dirname "$0")/.."

tg() { # tg <method>  → JSON on stdout; the URL (with the token) travels through stdin
  printf 'url = "https://api.telegram.org/bot%s/%s"\nsilent\nmax-time = 15\n' "$TOKEN" "$1" | curl --config -
}

read -r -s -p "Pega el token del bot (no se mostrará): " TOKEN; echo
[[ "$TOKEN" =~ ^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$ ]] || { echo "Formato de token no válido."; exit 1; }

BOT=$(tg getMe | python3 -c 'import json,sys; r=json.load(sys.stdin); print(r["result"]["username"] if r.get("ok") else "")' 2>/dev/null || true)
[ -n "$BOT" ] || { echo "Telegram no acepta ese token."; exit 1; }
echo "Bot: @$BOT"
echo "Abre Telegram, busca @$BOT y envíale /start. Esperando hasta 2 minutos…"

CHAT=""
for _ in $(seq 1 24); do
  CHAT=$(tg getUpdates | python3 -c '
import json, sys
r = json.load(sys.stdin)
ids = [u["message"]["chat"]["id"] for u in r.get("result", []) if u.get("message", {}).get("chat", {}).get("type") == "private"]
print(ids[-1] if ids else "")' 2>/dev/null || true)
  [ -n "$CHAT" ] && break
  sleep 5
done
[ -n "$CHAT" ] || { echo "No llegó ningún /start en un chat privado."; exit 1; }
echo "Chat encontrado: …${CHAT: -3}"

if [ "${1:-}" = "--save" ]; then
  printf '%s' "$TOKEN" | npx wrangler secret put TELEGRAM_BOT_TOKEN
  printf '%s' "$CHAT" | npx wrangler secret put TELEGRAM_CHAT_ID
  echo "Guardados en Cloudflare. Prueba: bash scripts/admin.sh test-alert"
else
  echo "Comprobado. No se ha guardado nada (usa --save cuando el Worker esté autorizado)."
fi
unset TOKEN CHAT
