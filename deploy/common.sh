# What the server's scripts share. `compose` runs the version update.sh put here, or the laptop's own images.
settings=(--env-file settings.env)
[ ! -e version.env ] || settings+=(--env-file version.env)
compose() { docker compose "${settings[@]}" "$@"; }
sql() { compose exec -T db psql -U fusion -v ON_ERROR_STOP=1 -qAt "$@"; }
