#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is not set" >&2
  exit 1
fi

for file in $(ls -1 db/migrations/*.sql | sort); do
  echo "Applying $(basename "$file")"
  psql "$DATABASE_URL" -f "$file"
done
