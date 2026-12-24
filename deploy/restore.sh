#!/usr/bin/env bash
# Replaces Fusion's data with the set that `laptop.ps1 -PutBack` left in deploy/incoming (B-547). Runs on the server, or on
# the laptop against its packaged Fusion. Everything done since the last time goes: companies, sign-ins and the test inbox.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
source common.sh
databases=(hris_identity hris_corehr hris_performance)
for file in "${databases[@]/%/.dump}" photos.tar evidence.tar; do [ -s "incoming/$file" ] || { echo "incoming/$file is missing." >&2; exit 2; }; done
[ -s passwords.sql ] || { echo 'Nobody could sign in: run laptop.ps1 -Owner first.' >&2; exit 2; }

compose stop front shell gateway identity corehr performance assistant mail
compose up -d --wait db
# Beside the current ones first, so a file that arrived broken changes nothing.
for database in "${databases[@]}"; do
  echo "== $database"
  sql -d postgres -c "DROP DATABASE IF EXISTS ${database}_new WITH (FORCE)" -c "CREATE DATABASE ${database}_new"
  compose exec -T db pg_restore -U fusion -d "${database}_new" --no-owner --no-privileges --exit-on-error < "incoming/$database.dump"
done
sql -d hris_identity_new < passwords.sql
for database in "${databases[@]}"; do
  sql -d postgres -c "DROP DATABASE IF EXISTS $database WITH (FORCE)" -c "ALTER DATABASE ${database}_new RENAME TO $database"
done
for store in corehr:photos performance:evidence; do
  compose run --rm --no-deps -T --user root --entrypoint sh "${store%%:*}" \
    -c 'find /data -mindepth 1 -delete; tar -xC /data --no-same-owner && chown -R $APP_UID /data' < "incoming/${store#*:}.tar"
done
empty_inbox() { compose stop mail; compose run --rm --no-deps -T --entrypoint sh mail -c 'rm -f /data/mailpit.db*'; compose up -d --no-build --wait mail; }
rm -r incoming
compose up -d --no-build --wait --wait-timeout 300
echo 'Fusion is back to its set. Everyone signs in again.'
# Fusion first sends what the set was still owed (goal reminders, 1:1 invites: about 80 emails in a minute and a half).
echo 'Its first emails go out now; the test inbox is emptied in two minutes.'
sleep 120
empty_inbox
echo 'The test inbox is empty.'
