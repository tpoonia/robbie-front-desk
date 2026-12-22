#!/bin/bash
# Double-click to connect the Front Desk to Square's free test mode (sandbox, no real money).
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.nvm/versions/node/$(ls $HOME/.nvm/versions/node 2>/dev/null | tail -1)/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then echo "Node.js is not installed (https://nodejs.org)."; read -n 1 -s -r -p "Press any key to close."; exit 1; fi

clean() { local t; t="$(printf '%s' "$1" | tr -d '[:space:]')"; local h=$(( ${#t} / 2 )); if [ $(( ${#t} % 2 )) -eq 0 ] && [ ${#t} -gt 0 ] && [ "${t:0:$h}" = "${t:$h}" ]; then t="${t:0:$h}"; fi; printf '%s' "$t"; }
save() { touch .env.local && chmod 600 .env.local; grep -v "^$1=" .env.local > .env.local.tmp 2>/dev/null || true; { printf "%s=%s\n" "$1" "$2"; cat .env.local.tmp; } > .env.local; rm -f .env.local.tmp; }

echo ""
echo "=== Connect Robbie & Co. Front Desk to Square (TEST MODE) ==="
echo "Use the SANDBOX values from developer.squareup.com > your app > Credentials,"
echo "with the toggle at the top set to Sandbox. No real cards, no real money."
echo ""
read -r -p "1) Paste the Sandbox Application ID (starts with sandbox-sq0idb-): " APPID
APPID="$(clean "$APPID")"
if [[ "$APPID" != sandbox-* ]]; then
  echo ""; echo "That isn't a Sandbox Application ID. Switch the toggle at the top of the Developer Console to Sandbox and copy the ID again."
  read -n 1 -s -r -p "Press any key to close."; exit 1
fi
save NEXT_PUBLIC_SQUARE_APP_ID "$APPID"
echo ""
echo "2) Paste the Sandbox Access Token (click Show next to it first)."
echo "   (For your safety it won't show on screen as you paste.)"
read -r -s -p "Token: " TOKEN; echo ""
TOKEN="$(clean "$TOKEN")"
echo "Received a token of ${#TOKEN} characters."
if [ ${#TOKEN} -lt 30 ]; then
  echo "That looks too short for a Square token (they're about 64 characters). Copy it again and rerun."
  read -n 1 -s -r -p "Press any key to close."; exit 1
fi
save SQUARE_ACCESS_TOKEN "$TOKEN"; unset TOKEN
echo "✓ Saved privately on this Mac (in the hidden file .env.local)."
node scripts/setup-square.mjs
echo ""
read -n 1 -s -r -p "Press any key to close."
