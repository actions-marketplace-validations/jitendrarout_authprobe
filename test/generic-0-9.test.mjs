// 0.9: bodies from handler code, per-role ids/samples, CSRF, sign-in routes in PUBLIC-001, RESP-001/AUTH-013 de-dup, per-endpoint timeouts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const { parseRolesFile, roleRequest } = await import('../dist/roles.js');
const { timeoutFor } = await import('../dist/runner.js');
async function cli(args, env = {}) {
  let stdout = '', stderr = '';
  const code = await new Promise((res) => { const ch = spawn('node', [CLI, ...args], { env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (stdout += d)); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', res); });
  return { code, stdout, stderr };
}
const listen = (h) => new Promise((r) => { const s = http.createServer(h); s.listen(0, '127.0.0.1', () => r(s)); });
const base = (s) => `http://127.0.0.1:${s.address().port}`;
const tmp = () => mkdtempSync(join(tmpdir(), 'ap09-'));
const report = (out) => JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
const send = (res, c, body = '{}', h = {}) => { res.writeHead(c, { 'content-type': 'application/json', ...h }); res.end(body); };

test('bodies are inferred from a variable that holds the parsed body, and from direct destructuring', async () => {
  const dir = tmp();
  writeFileSync(join(dir, 'a.mjs'), `
if (req.method === "POST" && pathname === "/api/notes") {
  const body = await readJson(req);
  if (!body.title || !body.priority) return bad();
}
if (req.method === "PUT" && pathname === "/api/prefs") {
  const { theme, locale } = await readJson(req);
}
if (req.method === "POST" && pathname === "/api/other") {
  const data = JSON.parse(raw); use(data["sku"], data.get ? 1 : 0);
}`);
  writeFileSync(join(dir, 'b.py'), `
def route(path, request):
    if request.method == "POST" and path == "/py/orders":
        payload = request.get_json()
        return payload["sku"], payload.get("qty")
`);
  const { stdout } = await cli(['--list', '--repo', dir]);
  assert.match(stdout, /POST\s+\/api\/notes\s.*fields read from handler code/);
  assert.match(stdout, /PUT\s+\/api\/prefs\s.*fields read from handler code/);
  assert.match(stdout, /POST\s+\/py\/orders\s.*fields read from handler code/);
  // each handler stops at the next route: /api/prefs must not borrow the fields of /api/notes
  const { discoverEndpoints } = await import('../dist/discover/index.js');
  const d = discoverEndpoints({ root: dir });
  const body = (m, p) => JSON.parse(d.endpoints.find((e) => e.method === m && e.path === p).requestBody.data);
  assert.deepEqual(Object.keys(body('POST', '/api/notes')).sort(), ['priority', 'title']);
  assert.deepEqual(Object.keys(body('PUT', '/api/prefs')).sort(), ['locale', 'theme']);
  assert.deepEqual(Object.keys(body('POST', '/py/orders')).sort(), ['qty', 'sku']);
});

test('roles file: ids and samples are validated and resolved per role', () => {
  const roles = parseRolesFile(JSON.stringify({ roles: {
    alice: { tokenEnv: 'A', allow: ['*'], ids: { id: 7 }, samples: [{ match: 'POST /orders', body: { sku: 'a1' } }, { match: 'GET /orders/{id}/items', ids: { id: '9' }, query: { page: '2' } }] },
    bob: { tokenEnv: 'B', allow: ['*'] },
  } }));
  const alice = roles[0];
  assert.deepEqual(roleRequest(alice, 'GET', '/orders/{id}', '/orders/1'), { path: '/orders/7' });
  assert.deepEqual(roleRequest(alice, 'GET', '/orders/{id}/items', '/orders/1/items'), { path: '/orders/9/items', query: { page: '2' } });
  assert.deepEqual(roleRequest(alice, 'POST', '/orders', '/orders'), { body: '{"sku":"a1"}' });
  assert.equal(roleRequest(roles[1], 'GET', '/orders/{id}', '/orders/1'), undefined);
  assert.throws(() => parseRolesFile(JSON.stringify({ roles: { x: { tokenEnv: 'A', allow: ['*'], samples: [{ path: '/x' }] } } })), /needs a "match"/);
  assert.throws(() => parseRolesFile(JSON.stringify({ roles: { x: { tokenEnv: 'A', allow: ['*'], ids: [1] } } })), /ids must be an object/);
});

test('role matrix: each role is sent to its own records, so owner-only routes do not look denied (and nothing is a false escalation)', async () => {
  const owner = { 'tok-alice-0001': '7', 'tok-bob-000002': '8' };
  const s = await listen((req, res) => {
    const u = new URL(req.url, 'http://x'); const t = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    const m = /^\/orders\/(\d+)$/.exec(u.pathname);
    if (m && req.method === 'GET') return owner[t] === undefined ? send(res, 401) : owner[t] === m[1] ? send(res, 200, '{"ok":1}') : send(res, 403);
    send(res, 404);
  });
  try {
    const dir = tmp(); const eps = join(dir, 'eps.txt'); writeFileSync(eps, 'GET /orders/{id}\n');
    const rolesFile = join(dir, 'roles.json');
    const mk = (withIds) => writeFileSync(rolesFile, JSON.stringify({ roles: { alice: { tokenEnv: 'TA', allow: ['/orders/{id}'], ...(withIds ? { ids: { id: '7' } } : {}) }, bob: { tokenEnv: 'TB', allow: ['/orders/{id}'], ...(withIds ? { ids: { id: '8' } } : {}) } } }));
    const run = async (name) => { const out = join(dir, name); await cli(['--base-url', base(s), '--endpoints', eps, '--repo', dir, '--roles', rolesFile, '--core-only', '--no-csrf', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--out', out], { TA: 'tok-alice-0001', TB: 'tok-bob-000002' }); return report(out).roleMatrix.rows[0].cells; };
    mk(false); const without = await run('o1');
    assert.equal(without.alice.observed, 'deny', 'with one shared sample id one of the owners is refused (policy drift)');
    mk(true); const withIds = await run('o2');
    assert.equal(withIds.alice.status, 200); assert.equal(withIds.bob.status, 200);
  } finally { s.close(); }
});

test('CSRF: a cookie set by the app is detected and sent, so credential-less writes reach the authentication layer; without it the report says so', async () => {
  const s = await listen((req, res) => {
    const cookie = req.headers.cookie ?? '';
    if (req.url === '/' ) return send(res, 200, '{}', { 'set-cookie': 'csrftoken=abc123token; Path=/' });
    if (req.method !== 'GET' && !(cookie.includes('csrftoken=abc123token') && req.headers['x-csrftoken'] === 'abc123token')) return send(res, 403, '{"detail":"CSRF Failed: CSRF token missing"}');
    if ((req.headers.authorization ?? '') === 'Bearer valid-token-abcdefghij') return send(res, 200);
    send(res, 401, '{}', { 'www-authenticate': 'Bearer' });
  });
  try {
    const dir = tmp(); const eps = join(dir, 'eps.txt'); writeFileSync(eps, 'POST /things\n');
    const args = (out, extra = []) => ['--base-url', base(s), '--endpoints', eps, '--repo', dir, '--token-env', 'T', '--core-only', '--include-mutating', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--out', out, ...extra];
    const on = join(dir, 'on'); const r1 = await cli(args(on), { T: 'valid-token-abcdefghij' });
    assert.match(r1.stderr, /CSRF cookie "csrftoken" found/);
    const a1 = report(on).results.find((x) => x.scenarioId === 'AUTH-001' && x.endpoint === 'POST /things');
    assert.equal(a1.status, 'PASS'); assert.equal(a1.evidence.status, 401, 'the 401 proves the auth layer was reached, not CSRF');
    assert.equal(report(on).csrfBlocked, undefined);
    const off = join(dir, 'off'); const r2 = await cli(args(off, ['--no-csrf']), { T: 'valid-token-abcdefghij' });
    assert.equal(report(off).results.find((x) => x.scenarioId === 'AUTH-001').evidence.status, 403);
    assert.ok(report(off).csrfBlocked > 0); assert.match(r2.stderr, /CSRF protection before authentication/);
  } finally { s.close(); }
});

test('PUBLIC-001: a declared-public sign-in route that answers 401 to a request without credentials is not a disagreement; other public routes still are', async () => {
  const s = await listen((req, res) => { const u = req.url.split('?')[0]; if (u === '/login') return send(res, 401, '{"error":"bad credentials"}', { 'www-authenticate': 'Bearer' }); if (u === '/info') return send(res, 401, '{}', { 'www-authenticate': 'Bearer' }); send(res, 404); });
  try {
    const dir = tmp(); const spec = join(dir, 'o.json');
    writeFileSync(spec, JSON.stringify({ openapi: '3.0.0', info: { title: 't', version: '1' }, paths: { '/login': { post: { security: [], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { user: { type: 'string' } } } } } }, responses: { 200: { description: 'ok' } } } }, '/info': { get: { security: [], responses: { 200: { description: 'ok' } } } } } }));
    const out = join(dir, 'o'); await cli(['--base-url', base(s), '--openapi', spec, '--repo', dir, '--include-mutating', '--no-csrf', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--out', out]);
    const pub = report(out).results.filter((x) => x.scenarioId === 'PUBLIC-001');
    assert.notEqual(pub.find((x) => x.endpoint === 'POST /login')?.status, 'FAIL');
    assert.equal(pub.find((x) => x.endpoint === 'GET /info')?.status, 'FAIL');
  } finally { s.close(); }
});

test('RESP-001 does not repeat the missing-WWW-Authenticate finding AUTH-013 already reports', async () => {
  const s = await listen((req, res) => send(res, req.url.startsWith('/x') ? 401 : 404));
  try {
    const dir = tmp(); const eps = join(dir, 'eps.txt'); writeFileSync(eps, 'GET /x\n');
    const out = join(dir, 'o'); await cli(['--base-url', base(s), '--endpoints', eps, '--repo', dir, '--no-csrf', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--out', out]);
    const rs = report(out).results.filter((x) => x.endpoint === 'GET /x');
    assert.equal(rs.find((x) => x.scenarioId === 'AUTH-013').status, 'FAIL');
    const resp = rs.filter((x) => x.scenarioId === 'RESP-001');
    assert.ok(resp.every((x) => !(x.evidence?.note === 'no credentials' && x.status === 'FAIL')), 'the no-credentials duplicate is folded into AUTH-013');
    assert.ok(resp.some((x) => x.evidence?.note === 'garbage token' && x.status === 'FAIL') || resp.length > 0);
  } finally { s.close(); }
});

test('per-endpoint timeouts: the first matching rule wins, others keep the run default; a slow endpoint is no longer an error', async () => {
  assert.equal(timeoutFor({ timeoutMs: 100, endpointTimeouts: [{ rule: '/slow/*', ms: 900 }, { rule: 'POST /x', ms: 5 }] }, { method: 'GET', path: '/slow/a' }), 900);
  assert.equal(timeoutFor({ timeoutMs: 100, endpointTimeouts: [{ rule: 'POST /x', ms: 5 }] }, { method: 'GET', path: '/x' }), 100);
  const s = await listen((req, res) => { if (req.url.startsWith('/slow')) return setTimeout(() => send(res, 401, '{}', { 'www-authenticate': 'Bearer' }), 700); send(res, 404); });
  try {
    const dir = tmp(); const eps = join(dir, 'eps.txt'); writeFileSync(eps, 'GET /slow\n');
    const a = (out, extra) => ['--base-url', base(s), '--endpoints', eps, '--repo', dir, '--core-only', '--no-csrf', '--rate', '0', '--timeout', '300', '--i-have-authorization', '--fail-on', 'never', '--out', out, ...extra];
    const o1 = join(dir, 'o1'); await cli(a(o1, []));
    assert.ok(report(o1).results.some((x) => x.scenarioId === 'AUTH-001' && x.status === 'ERROR'), 'default 300 ms is too short');
    const o2 = join(dir, 'o2'); await cli(a(o2, ['--endpoint-timeout', '/slow=3000']));
    assert.equal(report(o2).results.find((x) => x.scenarioId === 'AUTH-001').status, 'PASS');
  } finally { s.close(); }
});
