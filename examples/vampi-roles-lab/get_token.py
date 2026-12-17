#!/usr/bin/env python3
"""Print a fresh VAmPI token: get_token.py <username> <password> [base_url]"""
import json, sys, urllib.request
user, pw = sys.argv[1], sys.argv[2]
base = sys.argv[3] if len(sys.argv) > 3 else 'http://127.0.0.1:5099'
req = urllib.request.Request(base + '/users/v1/login', json.dumps({'username': user, 'password': pw}).encode(), {'content-type': 'application/json'})
print(json.load(urllib.request.urlopen(req, timeout=10))['auth_token'])
