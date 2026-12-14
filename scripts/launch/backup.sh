#!/bin/sh
# Database backup without Docker: "supabase db dump --dry-run" writes the pg_dump script and the
# local pg_dump 17 runs it. Usage: sh scripts/launch/backup.sh <dev | prod-ref>
# Output: backups/<name>-{schema,data}-YYYY-MM-DD.sql (personal data: move it somewhere private).
set -eu
umask 077

target=${1:?"usage: sh scripts/launch/backup.sh <dev | prod-ref>"}
if [ "$target" = dev ]; then remote="--remote"; name=dev; else remote="--remote=$target"; name=prod; fi

bin=${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}
[ -x "$bin/pg_dump" ] || { echo "pg_dump 17 is missing. Run once: brew install postgresql@17"; exit 1; }
PATH="$bin:$PATH"

# The generated script holds a database password: keep it in a temp file that is always removed.
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
mkdir -p backups

for part in schema data; do
  file="backups/$name-$part-$(date +%F).sql"
  if [ "$part" = data ]; then set -- --data-only --use-copy; else set --; fi
  npx supabase db dump "$remote" --dry-run "$@" > "$tmp"
  if ! bash "$tmp" > "$file" || [ ! -s "$file" ]; then
    rm -f "$file"
    echo "BACKUP FAILED ($part). Nothing usable was written."
    exit 1
  fi
  echo "OK  $file  ($(wc -l < "$file" | tr -d ' ') lines)"
done
