import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHmac } from 'node:crypto';
import { run, endpointsFromList } from '../dist/index.js';
import { scanLeaks, describeLeaks } from '../dist/leaks.js';
import { pathVariants, versionVariants } from '../dist/deep.js';
import { sign, SECRET } from '../fixtures/vulnerable-api.mjs';

const now = Math.floor(Date.now() / 1000);
const tok = () => sign({ sub: 'alice', scope: 'read', exp: now + 600 });
const base = { rateLimitPerSec: 0, timeoutMs: 3000, includeMutating: false };
const cats = (body, headers = {}) => new Set(scanLeaks(headers, body).map((h) => h.category));

// ---------- leak detector: realistic error bodies ----------
test('leaks: Java/Hibernate/PostgreSQL error reveals packages, table and SQL', () => {
  const body = 'org.springframework.dao.InvalidDataAccessResourceUsageException: could not extract ResultSet; SQL [select u1_0.id from app_users u1_0 where u1_0.email=?]; nested exception is org.hibernate.exception.SQLGrammarException: PSQLException: ERROR: relation "app_users" does not exist at com.acme.billing.repo.UserRepository.find(UserRepository.java:42)';
  const c = cats(body);
  for (const k of ['db-schema', 'sql', 'internal-package', 'stack-trace']) assert.ok(c.has(k), `missing ${k}`);
  const text = describeLeaks(scanLeaks({}, body));
  assert.match(text, /app_users/); assert.match(text, /com\.acme\.billing\.repo\.UserRepository/);
});
test('leaks: MySQL, SQLite, SQL Server, Mongo, constraint names', () => {
  assert.match(describeLeaks(scanLeaks({}, "Table 'shop.orders' doesn't exist")), /shop\.orders/);
  assert.ok(cats('no such table: customers').has('db-schema'));
  assert.ok(cats("Invalid object name 'dbo.Accounts'.").has('db-schema'));
  assert.ok(cats('E11000 duplicate key error collection: prod.users index: email_1').has('db-schema'));
  assert.match(describeLeaks(scanLeaks({}, 'duplicate key value violates unique constraint "uq_users_email"')), /uq_users_email/);
  assert.ok(cats("Unknown column 'ssn_hash' in 'field list'").has('db-schema'));
});
test('leaks: Python traceback, Node stack, PHP, .NET', () => {
  assert.ok(cats('Traceback (most recent call last):\n  File "/srv/app/views.py", line 10, in get').has('stack-trace'));
  assert.ok(cats('Error: boom\n    at Layer.handle [as handle_request] (/app/node_modules/express/lib/router/layer.js:95:5)').has('stack-trace'));
  assert.ok(cats('Fatal error: Uncaught PDOException in /var/www/html/app/Db.php on line 33').has('stack-trace'));
  assert.ok(cats('System.Data.SqlClient.SqlException (0x80131904): Login failed').has('internal-package'));
  assert.ok(cats('Illuminate\\Database\\QueryException at App\\Http\\Controllers\\ItemController').has('internal-package'));
});
test('leaks: connection strings and secrets are found and masked', () => {
  const hits = scanLeaks({}, 'jdbc:postgresql://db.internal:5432/app?user=app&password=hunter2xx ; mongodb://admin:Sup3rS3cret@10.1.2.3:27017/prod ; AKIAIOSFODNN7EXAMPLE ; password=correcthorse');
  const ev = hits.map((h) => h.evidence).join(' | ');
  assert.ok(hits.some((h) => h.category === 'connection-string') && hits.some((h) => h.category === 'secret'));
  assert.ok(!/hunter2xx|Sup3rS3cret|AKIAIOSFODNN7EXAMPLE|correcthorse/.test(ev), `secret leaked into evidence: ${ev}`);
  assert.ok(hits.some((h) => h.category === 'internal-host'));
});
test('leaks: internal hosts, cloud ids, PII, debug pages, banners', () => {
  const c = cats('upstream http://10.20.30.40:8080 and billing.svc.cluster.local; arn:aws:iam::123456789012:role/app; s3://acme-prod-exports/x; user jane.doe@acme.com; SSN 123-45-6789; Werkzeug Debugger');
  for (const k of ['internal-host', 'cloud-resource', 'pii', 'debug-page']) assert.ok(c.has(k), `missing ${k}`);
  assert.ok(cats('', { server: 'nginx/1.18.0', 'x-powered-by': 'Express 4.17' }).has('version'));
});
test('leaks: clean responses and look-alikes are not flagged', () => {
  for (const b of ['{"error":"unauthorized"}', '{"error":"invalid_token","error_description":"The access token expired"}', '{"message":"Not Found"}', '{"detail":"Not authenticated"}', '{"status":401,"title":"Unauthorized","type":"https://www.rfc-editor.org/rfc/rfc9110#section-15.5.2"}', 'secret: required', '{"password":"required"}']) {
    assert.deepEqual(scanLeaks({}, b).map((h) => h.label), [], `false positive on ${b}`);
  }
  assert.equal(scanLeaks({}, 'Not found: http://127.0.0.1:8080/x', { ignoreHosts: ['127.0.0.1'] }).length, 0);
});

// ---------- variant generators ----------
test('deep: path and version variants', () => {
  const v = Object.fromEntries(pathVariants('/api/items/5'));
  assert.equal(v['trailing slash'], '/api/items/5/'); assert.equal(v['double slash prefix'], '//api/items/5');
  assert.equal(v['dot segment'], '/api/items/./5'); assert.ok(v['matrix-style bypass (..;/)']); assert.ok(v['case-flipped segment'].includes('/API/') || v['case-flipped segment'].includes('/ITEMS/'));
  const ver = versionVariants('/api/v2/orders').map(([, p]) => p);
  assert.ok(ver.includes('/api/v1/orders') && ver.includes('/api/v3/orders') && ver.includes('/api/orders') && ver.includes('/api/internal/orders'));
  assert.deepEqual(versionVariants('/api/orders'), []);
});

// ---------- end to end: a leaky, bypassable gateway vs a hardened one ----------
const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const parse = (t) => { const p = t.split('.'); if (p.length !== 3) return null; try { return { h: JSON.parse(Buffer.from(p[0], 'base64url')), pl: JSON.parse(Buffer.from(p[1], 'base64url')), p }; } catch { return null; } };
const strictOk = (t) => { const x = parse(t); if (!x || x.h.alg !== 'HS256') return false; const e = b64u(createHmac('sha256', SECRET).update(`${x.p[0]}.${x.p[1]}`).digest()); return e === x.p[2] && !(x.pl.exp && x.pl.exp < Date.now() / 1000); };
const lenientOk = (t) => { const x = parse(t); if (!x) return false; if (String(x.h.alg).toLowerCase() === 'none') return true; return strictOk(t); };
const json = (res, code, obj, extra = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...extra }); res.end(JSON.stringify(obj)); };

function vulnerableGateway(req, res) {
  const u = req.url.split('?')[0]; const a = req.headers.authorization;
  if (u.startsWith('/api/v0/')) return json(res, 200, { ok: true, legacy: true });
  let authed = u.endsWith('/') || req.headers['x-forwarded-for'] === '127.0.0.1' || !!req.headers['x-http-method-override'];
  const t = a?.startsWith('Bearer ') ? a.slice(7) : req.headers['x-auth-token'];
  if (t && lenientOk(t)) authed = true;
  if (!authed) return json(res, 401, { error: 'org.hibernate.exception.SQLGrammarException: PSQLException: relation "app_users" does not exist; datasource jdbc:postgresql://db.internal:5432/app?user=app&password=hunter2xx' });
  return json(res, 200, { ok: true });
}
function hardenedGateway(req, res) {
  const a = req.headers.authorization;
  if (req.url.split('?')[0] !== '/api/v2/data' || req.method !== 'GET') return json(res, 404, { error: 'not_found' });
  if (!a?.startsWith('Bearer ') || !strictOk(a.slice(7))) return json(res, 401, { error: 'unauthorized' }, { 'www-authenticate': 'Bearer' });
  return json(res, 200, { ok: true }, { 'cache-control': 'no-store' });
}
async function withGateway(handler, fn) {
  const server = http.createServer((req, res) => { res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('x-frame-options', 'DENY'); res.setHeader('content-security-policy', "default-src 'none'"); handler(req, res); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try { return await fn(`http://127.0.0.1:${server.address().port}`); } finally { server.close(); }
}
const DEEP_IDS = ['PATH-001', 'VER-001', 'METH-001', 'SPOOF-001', 'CHAN-001', 'JWTX-001', 'RESP-001', 'CACHE-001', 'LEAK-002'];
const failed = (r) => new Set(r.results.filter((x) => x.status === 'FAIL').map((x) => x.scenarioId));

test('deep: a bypassable, leaky gateway is caught by every deep scenario', async () => {
  await withGateway(vulnerableGateway, async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('GET /api/v2/data'), credentials: { valid: tok() }, modules: ['deep'] });
    const f = failed(r);
    for (const id of ['PATH-001', 'VER-001', 'METH-001', 'SPOOF-001', 'CHAN-001', 'JWTX-001', 'RESP-001', 'LEAK-002']) assert.ok(f.has(id), `${id} should fail; failed: ${[...f].join(',')}`);
    const l = r.leaks.map((x) => x.category);
    for (const k of ['db-schema', 'connection-string', 'internal-package']) assert.ok(l.includes(k), `leak category ${k} missing: ${l}`);
    assert.ok(!JSON.stringify(r).includes('hunter2xx'), 'password must be masked everywhere in the report');
    const lk = r.results.find((x) => x.scenarioId === 'LEAK-002' && x.status === 'FAIL');
    assert.equal(lk.severity, 'critical');
  });
});

test('deep: a hardened gateway passes every deep scenario that applies', async () => {
  await withGateway(hardenedGateway, async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('GET /api/v2/data'), credentials: { valid: tok() }, modules: ['deep'] });
    const f = failed(r);
    for (const id of DEEP_IDS) assert.ok(!f.has(id), `${id} must not fail on a hardened gateway (${r.results.filter((x) => x.scenarioId === id && x.status === 'FAIL').map((x) => x.actual).join(' | ')})`);
    assert.ok(r.results.filter((x) => x.scenarioId === 'LEAK-002').every((x) => x.status === 'PASS'));
    assert.equal(r.leaks, undefined);
  });
});

test('deep: scenarios are off unless the deep module is requested; LEAK-002 is always on', async () => {
  await withGateway(hardenedGateway, async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('GET /api/v2/data'), credentials: { valid: tok() } });
    assert.ok(!r.scenarios.some((s) => s.id === 'PATH-001'));
    assert.ok(r.scenarios.some((s) => s.id === 'LEAK-002'));
  });
});

test('deep: bypass variants are skipped on an endpoint that is already open', async () => {
  await withGateway((req, res) => json(res, 200, { ok: true }), async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('GET /api/open'), credentials: { valid: tok() }, modules: ['deep'] });
    assert.ok(r.results.filter((x) => x.scenarioId === 'SPOOF-001').every((x) => x.status === 'SKIP'));
    assert.ok(failed(r).has('AUTH-001'));
  });
});

test('deep: token kinds (ID, refresh, other-env, revoked) must be rejected', async () => {
  await withGateway((req, res) => (req.headers.authorization === 'Bearer idtoken' ? json(res, 200, {}) : json(res, 401, {}, { 'www-authenticate': 'Bearer' })), async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('GET /api/x'), credentials: { valid: tok(), idToken: 'idtoken', refreshToken: 'rt' }, modules: ['deep'], scenarios: ['TOKTYPE-001'] });
    const rows = r.results.filter((x) => x.scenarioId === 'TOKTYPE-001');
    assert.equal(rows.filter((x) => x.status === 'FAIL').length, 1); assert.match(rows.find((x) => x.status === 'FAIL').actual, /ID token/);
    assert.equal(rows.filter((x) => x.status === 'PASS').length, 1);
  });
});

test('deep: public endpoints that return secrets or disagree with their declaration are flagged', async () => {
  await withGateway((req, res) => (req.url.startsWith('/pub/leaky') ? json(res, 200, { api_key: 'live_abcdef123456' }) : json(res, 401, {})), async (url) => {
    const eps = endpointsFromList('GET /pub/leaky\nGET /pub/gone').map((e) => ({ ...e, public: true }));
    const r = await run({ ...base, baseUrl: url, endpoints: eps, credentials: { valid: tok() }, modules: ['deep'], scenarios: ['PUBLIC-001'] });
    const rows = r.results.filter((x) => x.scenarioId === 'PUBLIC-001' && x.status === 'FAIL');
    assert.equal(rows.length, 2);
    assert.ok(rows.some((x) => /exposes/.test(x.actual)) && rows.some((x) => /documented as public/.test(x.actual)));
    assert.ok(!JSON.stringify(rows).includes('live_abcdef123456'));
  });
});
