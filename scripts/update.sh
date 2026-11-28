#!/usr/bin/env bash
# Henter seneste version og bevarer dit eget projektnavn og database-id i wrangler.toml.
# Brug: ./scripts/update.sh            (henter fra 'upstream' hvis den findes, ellers 'origin')
set -euo pipefail
cd "$(dirname "$0")/.."

NAME=$(sed -nE 's/^name = "(.*)"/\1/p' wrangler.toml)
DBID=$(sed -nE 's/^database_id = "([^"]*)".*/\1/p' wrangler.toml)
REMOTE=$(git remote | grep -qx upstream && echo upstream || echo origin)

git update-index --no-skip-worktree wrangler.toml
git checkout -- wrangler.toml
git pull "$REMOTE" main
./scripts/setup-local.sh "$NAME" "$DBID"
npm install --silent
echo "Opdateret fra $REMOTE. Kør 'npm run deploy' for at lægge den nye version ud."
