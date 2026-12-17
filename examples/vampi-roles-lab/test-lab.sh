#!/usr/bin/env bash
# Runs authprobe against the lab (start it first with ./run-lab.sh). Set AUTHPROBE to the bundle if it is not at ../../../bundle/authprobe.mjs.
set -u
cd "$(dirname "$0")/vampi"
AP="${AUTHPROBE:-../../../bundle/authprobe.mjs}"
curl -s http://127.0.0.1:5099/createdb >/dev/null || { echo "lab is not running on 5099"; exit 2; }
COMMON=(--i-have-authorization --base-url http://127.0.0.1:5099 --repo . --exclude .venv --openapi openapi-roles-lab.yml --endpoints routes.txt --public '/openapi.json,/openapi.yaml,/ui/*,/static/*')
echo "== 1. role matrix only"
node "$AP" "${COMMON[@]}" --roles roles.json --scenarios ROLE-001 --out ../report-roles
curl -s http://127.0.0.1:5099/createdb >/dev/null
echo "== 2. full run with a token and the role matrix"
node "$AP" "${COMMON[@]}" --token-cmd "python3 get_token.py admin pass1" --roles roles.json --fail-on high --out ../report-full
curl -s http://127.0.0.1:5099/createdb >/dev/null
echo "== 3. every check family at once: sessions, enumeration, OAuth, flows, guards, hand-written router, CSRF"
OTHER=$(python3 get_token.py name2 pass2) node "$AP" "${COMMON[@]}" --public '/openapi.json,/openapi.yaml,/ui/*,/static/*,/oauth/token' \
  --token-cmd "python3 get_token.py admin pass1" --other-user-token-env OTHER --roles roles.json --flows flows.json \
  --logout "POST /auth/logout" --login-url /users/v1/login --login-user name1 \
  --refresh-token-cmd "python3 mint_refresh.py" --refresh-url /oauth/token \
  --oauth-authorize-url /oauth/authorize --oauth-client-id lab --oauth-redirect-uri http://localhost:9/cb --oauth-use-token \
  --oauth-token-url /oauth/token --oauth-code-cmd "python3 mint_code.py" --fail-on high --out ../report-everything --export-review-packet
echo "Open ../report-everything/report.html"
