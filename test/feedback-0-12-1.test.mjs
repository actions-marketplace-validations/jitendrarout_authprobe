// 0.12.1: fixes from real-application feedback (cookie/CSRF in lifecycle checks, ENUM-001/002, leak noise, role matrix, run tag)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const { scanLeaks, setKnownHosts } = await import('../dist/leaks.js');
const { observedAccess } = await import('../dist/roles.js');
function cli(args, env = {}) { return new Promise((res) => { let stdout = '', stderr = ''; const ch = spawn('node', [CLI, ...args], { env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (stdout += d)); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', (code) => res({ code, stdout, stderr })); }); }
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s)));
const COMMON = ['--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--no-discover'];
const rep = (out) => JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
const tmp = () => mkdtempSync(join(tmpdir(), 'ap1201-'));

test('leaks: digits inside UUIDs, hex ids and decimals are not card numbers; a lone real card is low confidence', () => {
  const noisy = JSON.stringify({ trace_id: '4111-1111-1111-1111-aaaa-1234567890ab', id: '4532015112830366a', metric: 'http_seconds 4111111111111111.5', span: '0123456789abcdef4111111111111111' });
  assert.equal(scanLeaks({}, noisy).filter((h) => h.category === 'pii').length, 0, 'identifier noise');
  const one = scanLeaks({}, 'card on file: 4111 1111 1111 1111').filter((h) => h.category === 'pii');
  assert.equal(one.length, 1); assert.equal(one[0].severity, 'low');
  const two = scanLeaks({}, 'cards 4111 1111 1111 1111 and 5500 0000 0000 0004').filter((h) => h.category === 'pii');
  assert.ok(two.length === 2 && two.every((h) => h.severity === 'high'));
  assert.equal(scanLeaks({}, 'ref 4111111111111112').filter((h) => h.category === 'pii').length, 0, 'fails Luhn');
});

test('leaks: the token issuer host is not an internal-host leak once it is a known host', () => {
  const doc = '{"issuer":"https://dev.healthpro.local/realms/x"}';
  assert.ok(scanLeaks({}, doc).some((h) => h.category === 'internal-host'));
  setKnownHosts(['dev.healthpro.local']);
  try { assert.ok(!scanLeaks({}, doc).some((h) => h.category === 'internal-host')); } finally { setKnownHosts([]); }
});

test('role access: redirects to sign-in refuse, other redirects need --allow-redirects, extra deny statuses are opt-in', () => {
  assert.equal(observedAccess(302, { location: '/login?next=/x' }), 'deny');
  assert.equal(observedAccess(302, { location: '/orders/7' }), 'unclear');
  assert.equal(observedAccess(302, { location: '/orders/7', allowRedirects: true }), 'allow');
  assert.equal(observedAccess(404), 'unclear');
  assert.equal(observedAccess(404, { denyStatus: [404] }), 'deny');
});

test('lifecycle checks (flows) send the session cookie and CSRF token like the main pass', async () => {
  let sawCookie = '', sawCsrf = '', runHeader = '';
  const s = http.createServer((req, res) => {
    let raw = ''; req.on('data', (d) => (raw += d)); req.on('end', () => {
      if (req.url === '/') { res.writeHead(200, { 'set-cookie': 'csrftoken=abc123xyz; Path=/' }); return res.end('ok'); }
      sawCookie = req.headers.cookie ?? ''; sawCsrf = String(req.headers['x-csrftoken'] ?? ''); runHeader = String(req.headers['x-authprobe-run'] ?? '');
      const authed = /sid=good-token/.test(sawCookie);
      if (req.method === 'POST' && !(sawCsrf === 'abc123xyz')) { res.writeHead(403); return res.end('CSRF check failed'); }
      res.writeHead(authed ? 201 : 401, { 'content-type': 'application/json' }); res.end(authed ? '{"id":"r-7"}' : '{}');
    });
  });
  await listen(s);
  try {
    const dir = tmp(); writeFileSync(join(dir, 'eps.txt'), 'GET /me\nPOST /items\n');
    writeFileSync(join(dir, 'flows.json'), JSON.stringify({ flows: [{ name: 'create works when logged in', steps: [{ as: 'main', request: 'POST /items', body: { a: 1 }, expect: '2xx' }] }] }));
    const out = join(dir, 'o');
    const r = await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--session-cookie', 'sid', '--flows', join(dir, 'flows.json'), '--include-mutating', '--scenarios', 'FLOW-001', '--out', out, ...COMMON], { T: 'good-token' });
    const f = rep(out).results.filter((x) => x.scenarioId === 'FLOW-001');
    assert.ok(f.length && f.every((x) => x.status === 'PASS'), JSON.stringify(f) + r.stderr);
    assert.match(sawCookie, /sid=good-token/); assert.equal(sawCsrf, 'abc123xyz'); assert.match(runHeader, /^ap-[0-9a-f]{8}$/);
  } finally { s.close(); }
});

test('ENUM-002: both attempts stopped by CSRF are inconclusive; an unknown user answered much faster is a finding; the fake user keeps the e-mail domain', async () => {
  const seen = [];
  const mk = (mode) => http.createServer((req, res) => {
    let raw = ''; req.on('data', (d) => (raw += d)); req.on('end', () => {
      if (mode === 'csrf') { res.writeHead(403, { 'content-type': 'text/plain' }); return res.end('CSRF token missing'); }
      let u = ''; try { u = JSON.parse(raw).email ?? ''; } catch { /* */ } seen.push(u);
      if (!/@corp\.example$/.test(u)) { res.writeHead(422); return res.end('{"detail":"invalid email"}'); }
      const known = u === 'alice@corp.example';
      setTimeout(() => { res.writeHead(401, { 'content-type': 'application/json' }); res.end('{"error":"invalid credentials"}'); }, known ? 120 : 2);
    });
  });
  for (const mode of ['csrf', 'timing']) {
    const s = await listen(mk(mode));
    try {
      const dir = tmp(); writeFileSync(join(dir, 'eps.txt'), 'GET /me\n'); const out = join(dir, 'o');
      await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--login-url', '/login', '--login-user', 'alice@corp.example', '--login-fields', 'email,password', '--no-csrf', '--scenarios', 'ENUM-002', '--out', out, ...COMMON], { T: 'x-token-abcdefghij' });
      const r = rep(out).results.filter((x) => x.scenarioId === 'ENUM-002');
      assert.equal(r.length, 1, JSON.stringify(r));
      if (mode === 'csrf') { assert.equal(r[0].status, 'SKIP'); assert.match(r[0].actual, /inconclusive/); }
      else { assert.equal(r[0].status, 'FAIL'); assert.match(r[0].actual, /median time differs/); assert.ok(seen.some((x) => /^authprobe-nouser-[0-9a-f]+@corp\.example$/.test(x)), seen.join(',')); }
    } finally { s.close(); }
  }
});

test('ENUM-001 uses a concrete id from --owned-resources', async () => {
  const s = http.createServer((req, res) => {
    const who = (req.headers.authorization ?? '').includes('other') ? 'other' : 'main';
    const real = req.url === '/records/4821';
    res.writeHead(real ? (who === 'main' ? 200 : 403) : 404, { 'content-type': 'application/json' }); res.end('{}');
  });
  await listen(s);
  try {
    const dir = tmp(); writeFileSync(join(dir, 'eps.txt'), 'GET /me\n'); writeFileSync(join(dir, 'owned.txt'), 'GET /records/4821\n'); const out = join(dir, 'o');
    await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--owned-resources', join(dir, 'owned.txt'), '--token-env', 'T', '--other-user-token-env', 'O', '--scenarios', 'ENUM-001', '--out', out, ...COMMON], { T: 'main-token-abcdefg', O: 'other-token-abcdefg' });
    const r = rep(out).results.filter((x) => x.scenarioId === 'ENUM-001');
    assert.ok(r.length === 1 && r[0].status === 'FAIL' && /records\/4821/.test(r[0].endpoint), JSON.stringify(r));
  } finally { s.close(); }
});

test('an already expired token stops the run with a clear message', async () => {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const tok = `${b64({ alg: 'HS256' })}.${b64({ sub: 'u', exp: Math.floor(Date.now() / 1000) - 600 })}.sig`;
  const dir = tmp(); writeFileSync(join(dir, 'eps.txt'), 'GET /me\n');
  const r = await cli(['--base-url', 'http://127.0.0.1:9', '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--out', join(dir, 'o'), ...COMMON], { T: tok });
  assert.equal(r.code, 2); assert.match(r.stderr, /the main token expired \d+ minute/);
});

test('role matrix: --deny-status 404 counts a 404 that matches the made-up-id answer, and a 401 without WWW-Authenticate is not a refusal', async () => {
  const s = http.createServer((req, res) => {
    const t = (req.headers.authorization ?? '').replace('Bearer ', '');
    const j = (c, b, h = {}) => { res.writeHead(c, { 'content-type': 'application/json', ...h }); res.end(JSON.stringify(b)); };
    if (!t) return j(401, { error: 'auth' }, { 'www-authenticate': 'Bearer' });
    if (req.url.startsWith('/admin/orders/')) return t === 'admin-token' ? j(200, { ok: 1 }) : j(404, { error: 'not found' });
    if (req.url === '/mfa/verify') return j(401, { error: 'wrong code' });   // bad input, no WWW-Authenticate
    j(200, { ok: 1 });
  });
  await listen(s);
  try {
    const dir = tmp(); writeFileSync(join(dir, 'eps.txt'), 'GET /me\nGET /admin/orders/{id}\nPOST /mfa/verify\n');
    writeFileSync(join(dir, 'roles.json'), JSON.stringify({ roles: { admin: { tokenEnv: 'A', allow: ['*'] }, member: { tokenEnv: 'M', allow: ['GET /me', 'POST /mfa/verify'], deny: ['/admin/*'] } } }));
    const go = async (extra) => { const out = join(dir, 'o' + extra.length); await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'A', '--roles', join(dir, 'roles.json'), '--include-mutating', '--scenarios', 'AUTH-001,ROLE-001', '--out', out, ...COMMON, ...extra], { A: 'admin-token', M: 'member-token' }); return rep(out).roleMatrix; };
    const plain = await go([]); const row = (m, k) => m.rows.find((x) => x.endpoint === k);
    assert.equal(row(plain, 'GET /admin/orders/{id}').cells.member.observed, 'unclear');
    const with404 = await go(['--deny-status', '404']);
    assert.equal(row(with404, 'GET /admin/orders/{id}').cells.member.observed, 'deny');
    assert.equal(row(with404, 'POST /mfa/verify').cells.member.observed, 'unclear', 'a 401 without WWW-Authenticate is the route rejecting input, not a refusal');
    assert.equal(row(with404, 'POST /mfa/verify').cells.admin.observed, 'unclear');
  } finally { s.close(); }
});

test('review packet lists why checks were skipped and the records the run created', async () => {
  const s = http.createServer((req, res) => {
    req.resume(); req.on('end', () => {
      const ok = (req.headers.authorization ?? '') === 'Bearer valid-token-abcdefghij';
      if (req.method === 'POST' && ok) { res.writeHead(201, { 'content-type': 'application/json', location: '/items/55' }); return res.end('{"id":"55"}'); }
      res.writeHead(ok ? 200 : 401, { 'content-type': 'application/json' }); res.end('{}');
    });
  });
  await listen(s);
  try {
    const dir = tmp(); writeFileSync(join(dir, 'eps.txt'), 'GET /me\nPOST /items\n'); const out = join(dir, 'o');
    const r = await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--include-mutating', '--export-review-packet', '--out', out, ...COMMON], { T: 'valid-token-abcdefghij' });
    const md = readFileSync(join(out, 'review-packet.md'), 'utf8');
    assert.match(md, /Why checks were skipped/); assert.match(md, /Records this run created/); assert.match(md, /POST \/items -> HTTP 201, id 55/);
    assert.match(r.stderr, /skipped \(not a pass\)/); assert.match(r.stderr, /created \d+ record/);
    assert.ok(rep(out).created.length >= 1 && /^ap-/.test(rep(out).runId));
  } finally { s.close(); }
});
