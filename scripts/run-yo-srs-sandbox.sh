#!/usr/bin/env bash
set -euo pipefail

repo_root="$(pwd)"
sandbox="$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/yo-srs.XXXXXX")"
chmod 700 "$sandbox"
cleanup() {
  supabase stop --workdir "$sandbox" --no-backup >/dev/null 2>&1 || true
  rm -rf -- "$sandbox"
}
trap cleanup EXIT

# Keep generated local keys outside the checkout and out of CI logs.
supabase init --workdir "$sandbox" >"$sandbox/init.log" 2>&1
if ! supabase start --workdir "$sandbox" \
  --exclude realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor \
  >"$sandbox/start.log" 2>&1; then
  echo 'Disposable Supabase services failed to start.'
  grep -Ei 'failed to pull|toomanyrequests|connection refused|unhealthy|not found|manifest unknown|no space left' "$sandbox/start.log" | tail -n 5 || true
  exit 1
fi
supabase status --workdir "$sandbox" -o json >"$sandbox/status.json"
for sql in \
  tests/yo/srsSandboxProfiles.sql \
  supabase/migrations/20261124155352_yo_srs_server_state.sql \
  supabase/migrations/20261124200500_yo_daily_loop.sql \
  docs/yo/srs-active-owner.sql; do
  echo "Applying $sql to disposable database"
  supabase db query --workdir "$sandbox" --file "$repo_root/$sql" >/dev/null
done
supabase db query --workdir "$sandbox" "NOTIFY pgrst, 'reload schema';" >/dev/null
YO_SRS_SANDBOX_STATUS="$sandbox/status.json" node --import tsx tests/yo/yopratiqoSrsAuthenticated.test.ts
