#!/usr/bin/env bash
# What only the owner may give this server (B-547, B-856), one line each on standard input: the platform administrator's
# password, the one all the demo's people share, and the Gemini and Groq keys (an empty key keeps the one it has).
# `laptop.ps1 -Owner` asks for them. Passwords are kept only as hashes, in passwords.sql, which restore.sh applies again.
#   bash owner.sh <the administrator's email>
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
source common.sh
umask 077
email=${1:-}
[[ $email =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+$ ]] || { echo "Give the platform administrator's email." >&2; exit 2; }
for name in administrator people gemini groq; do IFS= read -rs "${name?}" || true; printf -v "$name" '%s' "${!name%$'\r'}"; done
[ "$administrator" != "$people" ] || { echo 'The administrator and the people need different passwords.' >&2; exit 2; }

# Identity's own format (version 3: PBKDF2 with HMAC-SHA512, 100,000 rounds), under Identity's own rules.
hash=$(python3 -c '
import base64, hashlib, os, struct, sys
password = sys.stdin.buffer.readline().rstrip(b"\n")
text = password.decode()
if not 10 <= len(text) <= 128 or not any(c.isalpha() for c in text) or not any(c in "0123456789" for c in text):
    sys.exit("The password for the people needs at least 10 characters, a letter and a number.")
salt = os.urandom(16)
key = hashlib.pbkdf2_hmac("sha512", password, salt, 100000, 32)
print(base64.b64encode(b"\1" + struct.pack(">III", 2, 100000, len(salt)) + salt + key).decode())
' <<< "$people")

# Keys first: they need no database, and the services below start with them.
GEMINI=$gemini GROQ=$groq python3 - <<'END'
import os
lines = open("settings.env", encoding="utf-8").read().splitlines()
for name, value in (("GEMINI_API_KEY", os.environ["GEMINI"]), ("GROQ_API_KEY", os.environ["GROQ"])):
    if value:
        lines = [line for line in lines if not line.startswith(name + "=")] + [f"{name}={value}"]
with open("settings.env", "w", encoding="utf-8", newline="\n") as file:
    file.write("\n".join(lines) + "\n")
END

compose up -d --no-build --wait --wait-timeout 300
compose exec -T identity dotnet EY.HRPlatform.Identity.dll platform-admin "$email" <<< "$administrator" | tail -n 1

administrators="SELECT r.\"UserId\" FROM identity.\"AspNetUserRoles\" r JOIN identity.\"AspNetRoles\" n ON n.\"Id\" = r.\"RoleId\" WHERE n.\"Name\" = 'PlatformAdmin'"
own=$(sql -d hris_identity -c "SELECT \"PasswordHash\" FROM identity.\"AspNetUsers\" WHERE lower(\"Email\") = lower('$email') AND \"Id\" IN ($administrators)")
[ -n "$own" ] || { echo 'The administrator was not made.' >&2; exit 1; }
cat > passwords.sql <<END
UPDATE identity."AspNetUsers" SET "PasswordHash" = '$hash', "SecurityStamp" = gen_random_uuid()::text WHERE "Id" NOT IN ($administrators);
UPDATE identity."AspNetUsers" SET "PasswordHash" = '$own', "SecurityStamp" = gen_random_uuid()::text WHERE "Id" IN ($administrators);
DELETE FROM identity."RefreshTokens";
END
sql -d hris_identity < passwords.sql
echo 'Done: the administrator, the people and the AI keys are set.'
