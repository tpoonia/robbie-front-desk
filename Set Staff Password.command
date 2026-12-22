#!/bin/bash
# Double-click to set the Front Desk staff password on this Mac (replaces the demo password).
cd "$(dirname "$0")"
save() { touch .env.local && chmod 600 .env.local; grep -v "^$1=" .env.local > .env.local.tmp 2>/dev/null || true; { printf "%s=%s\n" "$1" "$2"; cat .env.local.tmp; } > .env.local; rm -f .env.local.tmp; }

echo ""
echo "=== Set the Robbie & Co. Front Desk staff password ==="
echo "At least 10 characters. It won't show on screen as you type."
echo ""
while true; do
  read -r -s -p "New password: " P1; echo ""
  if [ ${#P1} -lt 10 ]; then echo "Too short: use at least 10 characters."; continue; fi
  if [ "$P1" = "robbie-demo" ]; then echo "Pick something other than the demo password."; continue; fi
  read -r -s -p "Type it again: " P2; echo ""
  if [ "$P1" != "$P2" ]; then echo "Those didn't match. Try again."; continue; fi
  break
done
save STAFF_PASSWORD "$P1"; unset P1 P2
# A new random session secret signs everyone out of the old demo sessions.
save SESSION_SECRET "$(openssl rand -hex 32)"
echo ""
echo "✓ Saved privately on this Mac. Everyone signed in before is now signed out."
echo "  Restart the Front Desk (close its Terminal window, then double-click Start Front Desk)."
echo "  The login page will stop showing the demo password."
echo ""
read -n 1 -s -r -p "Press any key to close."
