#!/bin/bash
# Double-click to copy the settings Vercel needs to your clipboard, ready to paste into
# Vercel > Project > Settings > Environment Variables (it accepts a whole block at once).
# Nothing is shown on screen and nothing is sent anywhere.
cd "$(dirname "$0")"
if [ ! -f .env.local ]; then echo "No settings file yet. Run Connect Monday / Connect Square first."; read -n 1 -s -r -p "Press any key to close."; exit 1; fi
val() { grep -E "^$1=" .env.local | tail -1 | cut -d= -f2-; }
save() { grep -v "^$1=" .env.local > .env.local.tmp; { printf "%s=%s\n" "$1" "$2"; cat .env.local.tmp; } > .env.local; rm -f .env.local.tmp; chmod 600 .env.local; }

PW="$(val STAFF_PASSWORD)"
if [ -z "$PW" ] || [ "$PW" = "robbie-demo" ] || [ ${#PW} -lt 10 ]; then
  echo ""
  echo "First set a real staff password: double-click 'Set Staff Password', then run this again."
  echo "(The live site refuses the demo password.)"
  read -n 1 -s -r -p "Press any key to close."; exit 1
fi
[ -z "$(val SESSION_SECRET)" ] && save SESSION_SECRET "$(openssl rand -hex 32)"
[ -z "$(val CRON_SECRET)" ] && save CRON_SECRET "$(openssl rand -hex 24)"

OUT=""
add() { local v; v="$(val "$1")"; if [ -n "$v" ]; then OUT+="$1=$v"$'\n'; echo "  ✓ $1"; fi; }
echo ""
echo "Copying these settings (values hidden):"
for k in STAFF_PASSWORD SESSION_SECRET STAFF_TOTP_SECRET CRON_SECRET \
         MONDAY_API_TOKEN MONDAY_RENTALS_BOARD_ID \
         SQUARE_ACCESS_TOKEN SQUARE_LOCATION_ID NEXT_PUBLIC_SQUARE_APP_ID SQUARE_ENV \
         TWILIO_ACCOUNT_SID TWILIO_AUTH_TOKEN TWILIO_FROM PUBLIC_URL RESEND_API_KEY EMAIL_FROM ANTHROPIC_API_KEY ANTHROPIC_MODEL \
         LATE_FEE_PER_DAY LATE_FEE_CAP_DAYS SHOP_PHONE_NUMBER; do add "$k"; done
# The pitch site keeps the demo tools (date changer, pretend customer phone) while texts are pretend.
OUT+="ENABLE_DEMO_CLOCK=true"$'\n'; echo "  ✓ ENABLE_DEMO_CLOCK=true (demo tools on the live site, for the pitch)"
printf "%s" "$OUT" | pbcopy
unset OUT PW
echo ""
echo "✓ Copied to your clipboard. In Vercel: Settings > Environment Variables > click in the Key box"
echo "  and press Cmd+V. Vercel splits the block into separate settings. Then Save."
echo "  Clear your clipboard afterwards by copying any other text."
echo ""
read -n 1 -s -r -p "Press any key to close."
