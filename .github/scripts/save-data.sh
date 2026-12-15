#!/usr/bin/env bash
set -euo pipefail
cd _intel
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git add data/context.json
for dir in published state; do
  if [[ -d $dir ]]; then git add -- "$dir"; fi
done
git diff --cached --quiet && exit 0
git commit -m "Record $1"
for attempt in 1 2 3; do
  git push origin HEAD:intel-data && exit 0
  if [[ $attempt == 3 ]]; then exit 1; fi
  git pull --rebase origin intel-data
done
