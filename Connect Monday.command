#!/bin/bash
# Double-click to connect the Front Desk to your Monday.com account.
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.nvm/versions/node/$(ls $HOME/.nvm/versions/node 2>/dev/null | tail -1)/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then echo "Node.js is not installed (https://nodejs.org)."; read -n 1 -s -r -p "Press any key to close."; exit 1; fi

echo ""
echo "=== Connect Robbie & Co. Front Desk to Monday.com ==="
echo ""
if grep -qE '^MONDAY_API_TOKEN=.{20,}' .env.local 2>/dev/null; then
  read -r -p "A Monday.com token is already saved. Replace it? (y/n) " again
else
  again=y
fi
if [[ "$again" =~ ^[Yy] ]]; then
  echo "Paste your Monday.com API token below and press Return."
  echo "(For your safety it won't show on screen as you paste.)"
  read -r -s -p "Token: " TOKEN
  echo ""
  TOKEN="$(printf '%s' "$TOKEN" | tr -d '[:space:]')"
  # Pasted twice by accident (easy when nothing shows on screen)? Keep one copy.
  half=$(( ${#TOKEN} / 2 ))
  if [ $(( ${#TOKEN} % 2 )) -eq 0 ] && [ "${TOKEN:0:$half}" = "${TOKEN:$half}" ]; then TOKEN="${TOKEN:0:$half}"; echo "(It looked pasted twice, so one copy was kept.)"; fi
  echo "Received a token of ${#TOKEN} characters."
  if [ ${#TOKEN} -lt 20 ]; then
    echo ""
    echo "That doesn't look like a full token (it's usually a very long line of letters and numbers)."
    echo "Copy it again from Monday: profile picture > Developers > API token > Show."
    read -n 1 -s -r -p "Press any key to close."; exit 1
  fi
  touch .env.local && chmod 600 .env.local
  grep -v '^MONDAY_API_TOKEN=' .env.local > .env.local.tmp 2>/dev/null || true
  { printf "MONDAY_API_TOKEN=%s\n" "$TOKEN"; cat .env.local.tmp; } > .env.local
  rm -f .env.local.tmp
  unset TOKEN
  echo "✓ Token saved privately on this Mac (in the hidden file .env.local)."
fi
echo ""
read -r -p "Add 5 sample rentals to the board for the demo? (y/n) " yn
if [[ "$yn" =~ ^[Yy] ]]; then node scripts/setup-monday.mjs --samples; else node scripts/setup-monday.mjs; fi
echo ""
read -n 1 -s -r -p "Press any key to close."
