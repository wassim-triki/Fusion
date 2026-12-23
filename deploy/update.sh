#!/usr/bin/env bash
# Runs on the server: moves it to one version of Fusion, a commit of main that GitHub has checked and packaged (B-547).
#   bash /srv/fusion/deploy/update.sh <commit>      by hand; an earlier commit goes back to it
# GitHub's key can do nothing else. Its line in the server's ~/.ssh/authorized_keys:
#   restrict,command="bash /srv/fusion/deploy/update.sh" ssh-ed25519 ...
# Expects the repository cloned at /srv/fusion and deploy/settings.env, the server's own passwords and keys, beside this.
set -euo pipefail

# A function, so bash holds all of it before the checkout below replaces this file.
update() {
  local version=${SSH_ORIGINAL_COMMAND:-${1:-}}
  [[ $version =~ ^[0-9a-f]{40}$ ]] || { echo 'Give the full commit to move to.' >&2; exit 2; }
  cd "$(dirname "${BASH_SOURCE[0]}")"

  # GitHub shows any fork's commits under our address, so only what is on our main counts.
  # Without GitHub, what is already here still allows going back.
  git fetch --quiet origin main || echo 'GitHub does not answer; using what is already here.'
  git merge-base --is-ancestor "$version" origin/main || { echo "$version is not on main." >&2; exit 2; }
  local previous
  previous=$(sed -n 's/^VERSION=//p' version.env 2>/dev/null || true)
  echo "Now running: ${previous:-nothing yet}"
  git checkout --quiet --detach "$version"

  export VERSION=$version IMAGES=ghcr.io/wassim-triki/fusion
  compose() { docker compose --env-file settings.env "$@"; }

  # The slow part first, while the current version keeps answering.
  compose pull --quiet --policy missing

  # The new version may change the databases as it starts, so copy them just before.
  compose up -d --wait db
  local backup
  backup=backups/$(date -u +%Y%m%d-%H%M%S)-${version:0:7}
  (umask 077 && mkdir -p "$backup")
  for database in hris_identity hris_corehr hris_performance; do
    compose exec -T db pg_dump -U fusion -Fc "$database" > "$backup/$database.dump"
  done
  ls -1d backups/*/ | head -n -5 | xargs -r rm -r

  # --wait: fails here if a part doesn't come up healthy.
  compose up -d --no-build --remove-orphans --wait --wait-timeout 300
  printf 'VERSION=%s\nIMAGES=%s\n' "$VERSION" "$IMAGES" > version.env
  # The version before this one stays, so going back needs no download.
  docker images --format '{{.Repository}}:{{.Tag}}' | { grep "^$IMAGES/" || true; } \
    | { grep -vE ":($version|${previous:-$version})$" || true; } | xargs -r docker rmi > /dev/null
  echo "Fusion is on $version. Databases before it: deploy/$backup"
}

update "$@"
exit
