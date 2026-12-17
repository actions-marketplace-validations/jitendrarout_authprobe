#!/usr/bin/env bash
# Builds ./vampi (VAmPI + the roles lab) next to this script. Needs git and python3. Local use only.
set -euo pipefail
cd "$(dirname "$0")"
[ -d vampi ] || git clone --depth 1 https://github.com/erev0s/VAmPI.git vampi
cd vampi
cp ../roles_ext.py ../get_token.py ../dump_routes.py ../roles.json ../flows.json ../mint_refresh.py ../mint_code.py ../openapi-roles-lab.yml ../routes.txt .
python3 - <<'PY'
import re
p='app.py'; s=open(p).read()
if 'roles_ext' not in s:
    s=s.replace("port = int(os.getenv('port', 5000))","port = int(os.getenv('port', 5000))\n\nimport roles_ext  # noqa: E402,F401  (roles lab)")
    open(p,'w').write(s)
p='models/user_model.py'; s=open(p).read()
if 'lib1' not in s:
    s=s.replace('        User.register_user("admin", "pass1", "admin@mail.com", True)','        User.register_user("admin", "pass1", "admin@mail.com", True)\n        User.register_user("lib1", "pass1", "lib1@mail.com", False)\n        User.register_user("name3", "pass3", "mail3@mail.com", False)')
    open(p,'w').write(s)
PY
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q -r requirements.txt
# VAmPI pins SQLAlchemy 2.0.2, which does not import on Python 3.12+; 2.0.36 works with the rest of its pins.
.venv/bin/pip install -q "sqlalchemy>=2.0.36,<2.1"
echo "ready: run ../run-lab.sh to start it, then ../test-lab.sh"
