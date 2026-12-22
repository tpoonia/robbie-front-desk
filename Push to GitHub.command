#!/bin/bash
# Double-click: checks your GitHub token, then uploads the project. The token is typed hidden and never saved.
cd "$(dirname "$0")"
OWNER=tpoonia; REPO=robbie-front-desk
pause(){ echo ""; read -n 1 -s -r -p "Press any key to close."; exit "$1"; }
echo ""; echo "=== Push to GitHub ==="
rm -f robbie.bundle .final-sums.txt
if git ls-files | grep -qE '^\.env\.local$|^\.data/'; then echo "✗ A private file is tracked. Tell Claude."; pause 1; fi
echo "Paste your GitHub token (starts with ghp_ or github_pat_). Nothing shows as you paste; press Enter."
read -s -r T; echo ""
T="$(printf '%s' "$T" | tr -d '[:space:]')"
[ -z "$T" ] && { echo "✗ No token pasted."; pause 1; }
echo "Checking the token..."
U=$(curl -s -H "Authorization: Bearer $T" https://api.github.com/user)
LOGIN=$(printf '%s' "$U" | grep -o '"login": *"[^"]*"' | head -1 | sed 's/.*"\([^"]*\)"$/\1/')
[ -z "$LOGIN" ] && { echo "✗ GitHub doesn't accept this token (wrong, expired or copied incompletely). Make a new one."; pause 1; }
echo "  ✓ Token belongs to: $LOGIN"
[ "$LOGIN" != "$OWNER" ] && echo "  ⚠ That's not $OWNER — sign in to github.com as $OWNER and make the token there."
R=$(curl -s -H "Authorization: Bearer $T" https://api.github.com/repos/$OWNER/$REPO)
if ! printf '%s' "$R" | grep -q '"full_name"'; then
  echo "✗ This token can't see $OWNER/$REPO."
  echo "  Classic token: tick the 'repo' box. Fine-grained: pick this repository under 'Only select repositories'."; pause 1; fi
PUSH=$(printf '%s' "$R" | grep -o '"push": *[a-z]*' | head -1 | sed 's/.*: *//')
if [ "$PUSH" != "true" ]; then
  echo "✗ The token can see the repo but can't write to it."
  echo "  Classic token: tick 'repo'. Fine-grained: Permissions → Contents → Read and write."; pause 1; fi
case "$T" in
  github_pat_*) echo "  ⚠ This is a FINE-GRAINED token (github_pat_). These usually come out read-only."
     echo "    If the upload below is denied: make a CLASSIC token instead (ghp_), see Claude's steps.";;
  ghp_*) SC=$(curl -sI -H "Authorization: Bearer $T" https://api.github.com/user | tr -d '\r' | grep -i '^x-oauth-scopes:' | cut -d: -f2-)
     echo "  Classic token, permissions:${SC:- none}"
     if ! printf '%s' "$SC" | grep -qE '(^|[ ,])repo(,|$)'; then echo "✗ The 'repo' box isn't ticked on this token. Make a new one with 'repo' ticked."; pause 1; fi;;
esac
echo "  ✓ Your account can write to $OWNER/$REPO"
git remote remove origin 2>/dev/null; git remote add origin "https://github.com/$OWNER/$REPO.git"
git branch -M main
echo "Uploading..."
AUTH=$(printf '%s:%s' "$LOGIN" "$T" | base64 | tr -d '\n')
if git -c credential.helper= -c "http.https://github.com/.extraheader=AUTHORIZATION: basic $AUTH" push -u origin main; then
  echo ""; echo "✓ Done! https://github.com/$OWNER/$REPO"; pause 0
else
  echo ""; echo "✗ Upload failed. Copy the lines above (they don't contain the token) and send them to Claude."; pause 1
fi
