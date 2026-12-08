#!/bin/sh
# Admin edge functions on DEV refuse anyone who is not a signed-in admin. Creates and changes
# nothing. Run from the repo root:  sh supabase/tests/admin-functions.sh
set -eu
set -a; . ./.env.local; set +a
fail=0
check() { # label expected-status curl-args...
  label=$1; want=$2; shift 2
  got=$(curl -s -o /dev/null -w '%{http_code}' "$@")
  echo "$label: $got"
  [ "$got" = "$want" ] || fail=1
}
for fn in admin-create-user admin-reset-password; do
  url="$VITE_SUPABASE_URL/functions/v1/$fn"
  body='{"user_id":"00000000-0000-4000-a000-000000000001"}'
  check "$fn boots (preflight)" 204 -X OPTIONS -H 'Origin: http://localhost:5173' "$url"
  check "$fn no token" 401 -X POST -d "$body" "$url"
  check "$fn publishable key only" 401 -X POST -d "$body" \
    -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY" \
    -H "Authorization: Bearer $VITE_SUPABASE_PUBLISHABLE_KEY" "$url"
  check "$fn forged token" 401 -X POST -d "$body" \
    -H 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYWRtaW4ifQ.x' "$url"
done
[ $fail = 0 ] && echo "all checks passed" || { echo "FAIL"; exit 1; }
