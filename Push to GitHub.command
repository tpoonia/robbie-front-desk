#!/bin/bash
# Double-click to upload this project to github.com/tpoonia/robbie-front-desk (private).
# Your .env.local (Monday and Square keys) and .data are never uploaded: git ignores them.
cd "$(dirname "$0")"
REPO="https://github.com/tpoonia/robbie-front-desk.git"
set -e
echo ""
echo "=== Push Robbie & Co. Front Desk to GitHub ==="
if [ -f robbie.bundle ]; then
  echo "1) Bringing this folder's git history up to date (all 38 changes)..."
  git fetch -q robbie.bundle main
  git reset -q --hard FETCH_HEAD
  rm -f robbie.bundle .final-sums.txt
fi
echo "2) Checking no private settings would be uploaded..."
if git ls-files | grep -qE '^\.env\.local$|^\.data/'; then echo "✗ A private file is tracked. Stop and tell Claude."; read -n 1 -s -r -p "Press any key."; exit 1; fi
echo "   ✓ .env.local and .data stay on this Mac"
git remote remove origin 2>/dev/null || true
git remote add origin "$REPO"
git branch -M main
echo "3) Uploading. If a GitHub sign-in window or prompt appears, sign in as tpoonia."
echo "   (If Terminal asks for a password, paste a GitHub token, not your password: see the steps Claude gave you.)"
set +e
git push -u origin main
if [ $? -eq 0 ]; then
  echo ""; echo "✓ Done. Your code is at https://github.com/tpoonia/robbie-front-desk"
else
  echo ""; echo "✗ The upload didn't go through. Copy the lines above and send them to Claude."
fi
echo ""
read -n 1 -s -r -p "Press any key to close."
