import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const run = (d) => spawnSync('node', [CLI, '--list', '--repo', fileURLToPath(new URL(`../fixtures/real/${d}`, import.meta.url))], { encoding: 'utf8' }).stdout.split('\n').map((l) => l.replace(/\s+/g, ' '));
const has = (out, s) => assert.ok(out.some((l) => l.startsWith(s)), `missing: ${s}\n${out.join('\n')}`);
const lacks = (out, s) => assert.ok(!out.some((l) => l.includes(s)), `unexpected: ${s}`);

test('laravel: group, match, resource only/except, prefix+middleware, api prefix', () => {
  const o = run('laravel');
  has(o, 'POST /api/users/login'); has(o, 'PUT /api/user'); has(o, 'PATCH /api/user');
  has(o, 'GET /api/articles'); has(o, 'DELETE /api/articles/{article}'); lacks(o, '/articles/create');
  has(o, 'GET /api/articles/{article}/comments'); has(o, 'DELETE /api/articles/{article}/comments/{comment}'); lacks(o, 'POST /api/articles/{article}/comments');
  assert.ok(o.some((l) => l.startsWith('GET /api/admin/widgets') && /auth/.test(l)));
});
test('go: gin groups, nested groups, function-param groups, middleware', () => {
  const o = run('go');
  has(o, 'GET /v1/users'); has(o, 'GET /v1/orders/{id}');
  assert.ok(o.some((l) => l.startsWith('POST /v1/users/add') && /auth/.test(l)));
});
test('csharp: controllers tokens, roles, minimal api groups, razor pages', () => {
  const o = run('cs');
  has(o, 'GET /api/things/{id}'); has(o, 'GET /api/things/ping');
  assert.ok(o.some((l) => l.startsWith('DELETE /api/things/{id}') && /privileged/.test(l)));
  assert.ok(o.some((l) => l.startsWith('GET /min/hello') && /public/.test(l)));
  has(o, 'POST /min/make'); has(o, 'GET /status');
});
test('java: package named "testing" is scanned and REST client interfaces are skipped', () => {
  const o = run('java');
  has(o, 'GET /t/one/{id}'); lacks(o, '/remote/skip');
});
test('python: pydantic settings constant resolves include_router prefix', () => { has(run('py'), 'GET /api/v1/pets/{pet_id}'); });
test('express: chained Router().get mounted under /api', () => { has(run('express'), 'GET /api/ping'); });

test('cli: --header-env requires NAME=ENVVAR and a set variable', () => {
  const base = ['--repo', fileURLToPath(new URL('../fixtures/real/py', import.meta.url)), '--base-url', 'http://127.0.0.1:9', '--i-have-authorization'];
  const a = spawnSync('node', [CLI, ...base, '--header-env', 'x-api-key'], { encoding: 'utf8' });
  assert.equal(a.status, 2); assert.match(a.stderr, /expected NAME=ENVVAR/);
  const b = spawnSync('node', [CLI, ...base, '--header-env', 'x-api-key=NOPE_UNSET_VAR'], { encoding: 'utf8', env: { ...process.env, NOPE_UNSET_VAR: '' } });
  assert.equal(b.status, 2); assert.match(b.stderr, /not set/);
});
test('cli: --token-cmd honours quotes and rejects an unterminated one', () => {
  const base = ['--repo', fileURLToPath(new URL('../fixtures/real/py', import.meta.url)), '--base-url', 'http://127.0.0.1:9', '--i-have-authorization'];
  const r = spawnSync('node', [CLI, ...base, '--token-cmd', "node -e 'process.stdout.write(\"x"], { encoding: 'utf8' });
  assert.equal(r.status, 2); assert.match(r.stderr, /unterminated quote/);
});
