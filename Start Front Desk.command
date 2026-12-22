#!/bin/bash
# Double-click to start Robbie & Co. Front Desk, then it opens in your browser.
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.nvm/versions/node/$(ls $HOME/.nvm/versions/node 2>/dev/null | tail -1)/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "Node.js is not installed. Download the LTS version from https://nodejs.org, install it, then double-click this file again."
  open "https://nodejs.org"
  read -n 1 -s -r -p "Press any key to close."
  exit 1
fi
echo "Node $(node -v) found."
# Install the first time, and again whenever package.json changes.
if [ ! -d node_modules ] || [ package.json -nt node_modules/.package-lock.json ]; then
  echo "Installing (about a minute)..."
  npm install || { read -n 1 -s -r -p "Install failed. Press any key to close."; exit 1; }
fi
( sleep 7; open "http://localhost:3000/pitch" ) &
echo ""
echo "Robbie & Co. Front Desk is starting."
echo "  Pitch:       http://localhost:3000/pitch"
echo "  Front desk:  http://localhost:3000   (password: robbie-demo)"
echo "Keep this window open. Close it (or press Ctrl+C) to stop the server."
echo ""
npm run dev
