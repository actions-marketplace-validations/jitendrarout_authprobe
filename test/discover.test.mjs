import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, cpSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { discoverEndpoints } from '../dist/discover/index.js';
import { normalizePath } from '../dist/discover/paths.js';
import { startFixture, sign } from '../fixtures/vulnerable-api.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const LANGS = join(here, '../fixtures/langs');
const SAMPLE = join(here, '../fixtures/sample-repo');
const CLI = join(here, '../dist/cli.js');
const BUNDLE = join(here, '../bundle/authprobe.mjs');
const keys = (d) => new Set(d.endpoints.map((e) => `${e.method} ${e.path}`));
const repo = (files) => { const d = mkdtempSync(join(tmpdir(), 'ap-repo-')); for (const [p, c] of Object.entries(files)) { mkdirSync(dirname(join(d, p)), { recursive: true }); writeFileSync(join(d, p), c); } return d; };
const cli = (args, opts = {}) => new Promise((resolve) => {
  const p = spawn(process.execPath, args, { cwd: opts.cwd, env: { ...process.env, ...(opts.env ?? {}) } });
  let stdout = '', stderr = ''; p.stdout.on('data', (d) => (stdout += d)); p.stderr.on('data', (d) => (stderr += d));
  p.on('close', (status) => resolve({ status, stdout, stderr }));
});

const EXPECTED = {
  express: ['GET /users/{id}', 'POST /orders', 'GET /items/{id}', 'PUT /items/{id}', 'DELETE /files/{id}', 'GET /hapi/ping', 'GET /pets', 'GET /pets/secret'],
  nestjs: ['GET /cats', 'GET /cats/{id}', 'POST /cats', 'DELETE /cats/{id}'],
  flask: ['GET /flask/hello', 'GET /flask/items', 'POST /flask/items', 'GET /flask/v2'],
  fastapi: ['GET /v1x/users/{user_id}', 'POST /v1x/users'],
  django: ['GET /articles/{year}', 'GET /legacy/{id}', 'GET /'],
  spring: ['GET /api/users/{id}', 'POST /api/users', 'GET /api/users/search', 'DELETE /api/users/{id}'],
  jaxrs: ['GET /jaxrs/list', 'POST /jaxrs/add'],
  ktor: ['GET /ktor/ping', 'POST /ktor/echo'],
  aspnet: ['GET /api/widgets', 'GET /api/widgets/{id}', 'POST /api/widgets', 'GET /minimal/ping'],
  go: ['GET /go/users/{id}', 'POST /go/chi', 'GET /go/legacy', 'POST /go/new', 'PUT /go/gorilla'],
  rails: ['GET /rails/ping', 'POST /rails/items', 'GET /photos', 'POST /photos', 'GET /photos/{id}', 'PUT /photos/{id}', 'PATCH /photos/{id}', 'DELETE /photos/{id}'],
  sinatra: ['GET /sinatra/hi'],
  laravel: ['GET /laravel/home', 'POST /laravel/save'],
  symfony: ['GET /sym/list', 'POST /sym/save', 'PUT /sym/save'],
  rust: ['GET /rust/ping', 'POST /rust/items', 'GET /axum/users', 'POST /axum/users'],
  misc: ['GET /phx/ping', 'GET /vapor/users/{id}', 'GET /crow/hello', 'POST /crow/post', 'GET /hl/hi', 'GET /play/ping', 'POST /play/items'],
  specs: ['GET /v1/pets', 'POST /v1/pets', 'GET /v1/pets/{petId}', 'GET /v1/health', 'GET /api/legacy', 'GET /pm/items/{id}'],
};

for (const [name, list] of Object.entries(EXPECTED)) {
  test(`discovers ${name} routes`, () => {
    const k = keys(discoverEndpoints({ root: LANGS }));
    for (const e of list) assert.ok(k.has(e), `missing ${e}`);
  });
}

test('does not report commented-out routes, HTTP-client calls, vendored code, test files or include() mounts', () => {
  const all = [...keys(discoverEndpoints({ root: LANGS }))].join('\n');
  for (const bad of ['commented', 'should-not-match', 'also-not-a-route', 'from-node-modules', 'from-tests', 'from-test-file', '/should/not/match']) assert.ok(!all.includes(bad), bad);
  assert.ok(!keys(discoverEndpoints({ root: LANGS })).has('GET /api'), 'django include() is a mount, not an endpoint');
});

test('test directories are scanned only with --include-tests', () => {
  const k = keys(discoverEndpoints({ root: LANGS, includeTests: true }));
  assert.ok(k.has('GET /from-tests') && k.has('GET /from-test-file'));
});

test('code routes that are the tail of a documented path are tagged, not merged away', () => {
  const d = discoverEndpoints({ root: LANGS });
  const by = (m, p) => d.endpoints.find((e) => e.method === m && e.path === p);
  assert.equal(by('GET', '/pets').relativeTo, '/v1/pets');
  assert.equal(by('GET', '/items/{id}').relativeTo, '/pm/items/{id}');
  assert.ok(by('GET', '/pm/items/{id}'), 'the unrelated documented endpoint must still exist');
  assert.equal(by('GET', '/pets/secret').relativeTo, undefined, 'a genuinely undocumented route stays untagged');
});

test('mount-prefix hints are reported and --prefix is applied to code routes only', () => {
  const d = discoverEndpoints({ root: LANGS, prefix: '/api' });
  assert.ok(d.hints.some((h) => /NestJS global prefix "api"/.test(h)));
  assert.ok(d.hints.some((h) => /Spring context/.test(h)));
  const k = keys(d);
  assert.ok(k.has('GET /api/users/{id}') && k.has('GET /api/cats') && k.has('GET /v1/pets'), 'spec paths are not re-prefixed');
});

test('custom rules add a language; unknown frameworks need --heuristic', () => {
  const r = repo({
    'svc/main.zig': 'server.on("GET", "/zig/ping");\nserver.on("POST", "/zig/save");\n',
    'authprobe.rules.json': JSON.stringify({ rules: [{ framework: 'zig', extensions: ['zig'], pattern: 'on\\("(?<method>[A-Z]+)",\\s*"(?<path>/[^"]*)"' }] }),
    'game/server.lua': 'server:post("/lua/thing", fn)\nfs.get("/etc/passwd")\nlocal f = fs.get("/tmp/x.json")\n',
  });
  const d = discoverEndpoints({ root: r });
  assert.ok(keys(d).has('GET /zig/ping') && keys(d).has('POST /zig/save'));
  assert.ok(!keys(d).has('POST /lua/thing') && d.lowConfidenceCandidates === 1, 'heuristic candidates are counted, not tested, by default');
  const h = discoverEndpoints({ root: r, heuristic: true });
  assert.ok(keys(h).has('POST /lua/thing'));
  assert.ok(![...keys(h)].some((x) => /etc\/passwd|x\.json/.test(x)), 'filesystem-looking strings are ignored');
});

test('a pasted copy of the tool never scans itself; .gitignore is honoured', () => {
  const r = repo({
    'tools/authprobe/package.json': '{"name":"authprobe"}', 'tools/authprobe/x.js': "app.get('/self-route', h)",
    'tools/other/authprobe.mjs': "app.get('/bundle-folder-route', h)",
    '.gitignore': 'generated\n', 'generated/routes.js': "app.get('/generated', h)", 'src/app.js': "app.get('/real', h)",
  });
  assert.deepEqual([...keys(discoverEndpoints({ root: r }))], ['GET /real']);
});

test('spec server prefix is not applied twice when --base-url already ends with it', () => {
  const r = repo({ 'openapi.yaml': 'openapi: 3.0.0\ninfo: {title: t, version: "1"}\nservers: [{url: /v1}]\npaths:\n  /a: {get: {}}\n' });
  assert.ok(keys(discoverEndpoints({ root: r })).has('GET /v1/a'));
  assert.ok(keys(discoverEndpoints({ root: r, baseUrlPath: '/v1' })).has('GET /a'));
});

test('unparseable spec produces a warning instead of crashing', () => {
  const r = repo({ 'openapi.json': '{"openapi": "3.0.0", "paths": ' });
  const d = discoverEndpoints({ root: r });
  assert.ok(d.warnings.some((w) => /could not parse openapi\.json/.test(w)));
});

test('normalizePath handles the parameter syntaxes of every framework', () => {
  const cases = {
    '/users/:id': '/users/{id}', '/a/:id?': '/a/{id}', '/x/<int:pk>/': '/x/{pk}', 'users/{id?}': '/users/{id}', '/{id:[0-9]+}': '/{id}',
    '^legacy/(?P<id>\\d+)/$': '/legacy/{id}', '/u/${a.b}/x': '/u/{b}/x', '/search?q=1': '/search', '/files/*': '/files/{wildcard}', '': '/', '//a//b/': '/a/b',
  };
  for (const [i, o] of Object.entries(cases)) assert.equal(normalizePath(i), o, i);
  assert.equal(normalizePath('/(a|b)/c'), null);
});

// ---- end-to-end: the pasted-folder workflow ------------------------------------------------
test('E2E: no spec flag; scans the repo, finds the undocumented endpoint and fails it', async () => {
  const { server, port } = await startFixture(0);
  try {
    const out = mkdtempSync(join(tmpdir(), 'ap-out-'));
    const tok = sign({ sub: 'alice', scope: 'read', exp: Math.floor(Date.now() / 1000) + 600 });
    const r = await cli([CLI, '--base-url', `http://127.0.0.1:${port}`, '--token-env', 'API_TOKEN', '--rate', '0', '--format', 'json,sarif,html', '--out', out, '--i-have-authorization'], { cwd: SAMPLE, env: { API_TOKEN: tok } });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    const rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    assert.deepEqual(rep.coverage.undocumented.map((u) => u.endpoint), ['GET /api/shadow']);
    assert.equal(rep.coverage.specs[0].file, 'api/openapi.yaml');
    assert.ok(rep.results.some((x) => x.endpoint === 'GET /api/shadow' && x.scenarioId === 'AUTH-001' && x.status === 'FAIL'));
    const sarif = JSON.parse(readFileSync(join(out, 'report.sarif'), 'utf8'));
    const loc = sarif.runs[0].results.find((x) => x.message.text.includes('/api/shadow')).locations[0].physicalLocation;
    assert.equal(loc.artifactLocation.uri, 'src/server.js');
    assert.ok(readFileSync(join(out, 'report.html'), 'utf8').includes('Undocumented endpoints'));
    const gate = await cli([CLI, '--base-url', `http://127.0.0.1:${port}`, '--token-env', 'API_TOKEN', '--rate', '0', '--scenarios', 'AUTH-004', '--fail-undocumented', '--out', out, '--i-have-authorization'], { cwd: SAMPLE, env: { API_TOKEN: tok } });
    assert.equal(gate.status, 1, '--fail-undocumented must fail even when every executed check passes');
    assert.match(gate.stderr, /undocumented/);
  } finally { server.close(); }
});

test('--list sends no requests and needs no base URL or authorization flag; empty repo exits 2', async () => {
  const l = await cli([CLI, '--list'], { cwd: SAMPLE });
  assert.equal(l.status, 0, l.stderr);
  assert.match(l.stdout, /GET\s+\/api\/shadow/);
  const empty = await cli([CLI, '--list'], { cwd: repo({ 'README.md': 'nothing here' }) });
  assert.equal(empty.status, 2);
  const none = await cli([CLI, '--base-url', 'http://127.0.0.1:1', '--no-discover', '--i-have-authorization'], { cwd: SAMPLE });
  assert.equal(none.status, 2);
});

test('BUNDLE: the single pasted file runs with no node_modules and matches the package version', async () => {
  const user = repo({ 'src/server.js': "app.get('/b/x', h);\n" });
  mkdirSync(join(user, 'tools/authprobe'), { recursive: true });
  cpSync(BUNDLE, join(user, 'tools/authprobe/authprobe.mjs'));
  const v = await cli([join(user, 'tools/authprobe/authprobe.mjs'), '--version']);
  assert.equal(v.stdout.trim(), JSON.parse(readFileSync(join(here, '../package.json'), 'utf8')).version);
  const l = await cli([join(user, 'tools/authprobe/authprobe.mjs'), '--list'], { cwd: user });
  assert.equal(l.status, 0, l.stderr);
  assert.match(l.stdout, /GET\s+\/b\/x/);
  assert.ok(!/authprobe\.mjs/.test(l.stdout), 'must not scan itself');
});
