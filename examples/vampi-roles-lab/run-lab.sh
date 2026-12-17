#!/usr/bin/env bash
# Starts the lab on http://127.0.0.1:5099 with one-hour tokens, in the foreground. Stop with Ctrl+C.
cd "$(dirname "$0")/vampi"
cat > .run.py <<'PY'
import runpy, sys, flask
orig = flask.Flask.run
flask.Flask.run = lambda self, host=None, port=None, debug=None, **o: orig(self, host='127.0.0.1', port=port, debug=False, use_reloader=False, load_dotenv=False)
runpy.run_path('app.py', run_name='__main__')
PY
rm -f database/database.db
port=5099 tokentimetolive=3600 exec .venv/bin/python .run.py
