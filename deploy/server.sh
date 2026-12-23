#!/usr/bin/env bash
# Prepares a new Ubuntu server for Fusion (B-547). Once, on the server:
#   sudo bash server.sh <domain>
# Then: the search model in /srv/models, the AI keys in settings.env, and update.sh <commit>.
set -euo pipefail
domain=${1:?Give the domain, like fusion.example}
owner=${SUDO_USER:?Run it with sudo}

apt-get update -q
apt-get install -yq docker.io docker-compose-v2 git unattended-upgrades
usermod -aG docker "$owner"
install -d -o "$owner" -g "$owner" /srv/fusion /srv/models
[ -d /srv/fusion/.git ] || sudo -u "$owner" git clone --quiet --branch main https://github.com/wassim-triki/Fusion.git /srv/fusion

# This server's own passwords and keys: made here, and they never leave. Kept if they exist, because the database's
# password belongs to the database.
settings=/srv/fusion/deploy/settings.env
if [ ! -e "$settings" ]; then
  key=$(openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 2> /dev/null)
  secret() { openssl rand -hex 32; }
  install -m 600 -o "$owner" -g "$owner" /dev/null "$settings"
  cat > "$settings" <<END
SCHEME=https
FUSION_HOST=$domain
MODEL_DIR=/srv/models
MAIL_LOGIN=fusion:$(openssl rand -hex 12)
DB_PASSWORD=$(secret)
INTERNAL_KEY=$(secret)
COREHR_UNSUBSCRIBE_KEY=$(secret)
PERFORMANCE_UNSUBSCRIBE_KEY=$(secret)
JWT_PRIVATE_KEY=$(openssl pkcs8 -topk8 -nocrypt -outform DER <<< "$key" | base64 -w0)
JWT_PUBLIC_KEY=$(openssl pkey -pubout -outform DER <<< "$key" | base64 -w0)
GEMINI_API_KEY=
GROQ_API_KEY=
END
fi
echo "Ready. Sign in again so Docker works without sudo."
