#!/usr/bin/env bash
# Sætter dit eget Cloudflare-projektnavn og D1-database-id i wrangler.toml
# og beder git om at ignorere de lokale ændringer, så de aldrig bliver committet
# eller giver konflikter, når du henter opdateringer.
#
# Brug: ./scripts/setup-local.sh <pages-projektnavn> <d1-database-id>
# Eks.: ./scripts/setup-local.sh vin-app-jonas 1234abcd-....
set -euo pipefail

if [ $# -ne 2 ]; then
  echo "Brug: $0 <pages-projektnavn> <d1-database-id>" >&2
  exit 1
fi

NAME="$1"
DBID="$2"
cd "$(dirname "$0")/.."

sed -i.bak -E \
  -e "s/^name = \".*\"/name = \"${NAME}\"/" \
  -e "s/^database_id = \"[^\"]*\"/database_id = \"${DBID}\"/" \
  wrangler.toml
rm -f wrangler.toml.bak

git update-index --skip-worktree wrangler.toml
echo "wrangler.toml opdateret (name=${NAME}) og markeret som lokal."
echo "Fortryd med: git update-index --no-skip-worktree wrangler.toml"
