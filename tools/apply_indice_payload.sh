#!/usr/bin/env bash
# Apply a previously validated data payload to a clean trusted checkout.
set -euo pipefail
BASE=${1:?base required}
VALIDATED=${2:?validated payload directory required}
BRANCH=${3:?branch required}
case "$BASE" in
  br) TARGET=indice/data ;;
  us) TARGET=indice/data-us ;;
  uk) TARGET=indice/data-uk ;;
  *) echo "invalid base: $BASE" >&2; exit 2 ;;
esac
case "$BRANCH" in
  indice/dados-*) ;;
  *) echo "invalid publication branch name" >&2; exit 2 ;;
esac
# Require exact expected payload shape before touching the checkout.
case "$BASE" in
  br|us|uk) test -d "$VALIDATED/$TARGET" ;;
esac
# Never accept a dirty publisher checkout: otherwise unrelated changes could
# accidentally be included in the publication commit.
if [[ -n "$(git status --porcelain --untracked-files=all --ignored=matching)" ]]; then
  echo "publisher checkout is not clean (tracked, untracked, or ignored paths present)" >&2
  exit 3
fi
# Replace only the selected dataset; git rm removes stale tracked files.
git rm -r -f --ignore-unmatch -- "$TARGET"
mkdir -p "$(dirname "$TARGET")"
cp -a "$VALIDATED/$TARGET" "$TARGET"
# Derive the public snapshot only from the validated dataset and trusted code
# in this checkout. Never accept generated counters from the untrusted artifact.
node frontend/scripts/sync-indice-snapshot.mjs
git add -f -- frontend/src/generated/indice-snapshot.json
git add -A -f -- "$TARGET"
if git diff --cached --quiet; then
  echo "changed=false" >> "$GITHUB_OUTPUT"
  echo "No dataset changes; no branch or PR created."
  exit 0
fi
git checkout -b "$BRANCH"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git commit -m "chore(indice): publish validated $BASE dataset"
echo "changed=true" >> "$GITHUB_OUTPUT"
