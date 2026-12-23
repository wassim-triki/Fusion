#!/usr/bin/env bash
# Runs on the server: replaces Fusion's data with the copy that `laptop.ps1 -CopyTo` left in deploy/incoming (B-547).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
databases=(hris_identity hris_corehr hris_performance)
for database in "${databases[@]}"; do [ -s "incoming/$database.dump" ] || { echo "incoming/$database.dump is missing." >&2; exit 2; }; done

compose() { docker compose --env-file settings.env --env-file version.env "$@"; }
compose stop front shell gateway identity corehr performance assistant
compose up -d --wait db
for database in "${databases[@]}"; do
  echo "== $database"
  compose exec -T db psql -U fusion -d postgres -qc "DROP DATABASE IF EXISTS $database WITH (FORCE)" -c "CREATE DATABASE $database"
  compose exec -T db pg_restore -U fusion -d "$database" --no-owner --no-privileges --exit-on-error < "incoming/$database.dump"
done
for store in corehr:photo-store performance:evidence-store; do
  [ -d "incoming/${store#*:}" ] || continue
  compose run --rm --no-deps --user root -v "$PWD/incoming/${store#*:}:/from:ro" --entrypoint sh "${store%%:*}" \
    -c 'find /data -mindepth 1 -delete; cp -r /from/. /data/ && chown -R $APP_UID /data && find /data -type f | wc -l'
done
rm -r incoming # the databases hold every account
compose up -d --no-build --wait --wait-timeout 300
