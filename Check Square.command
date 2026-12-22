#!/bin/bash
# Double-click for a read-only report of customers, saved cards and payments in Square.
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.nvm/versions/node/$(ls $HOME/.nvm/versions/node 2>/dev/null | tail -1)/bin:$PATH"
node scripts/check-square.mjs
echo ""
read -n 1 -s -r -p "Press any key to close."
