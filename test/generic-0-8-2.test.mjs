// 0.8.2: generic correctness fixes (redaction, 429, cookie mode, fallback pages, reset routes, session-ending routes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const { redact, redactSecrets, secretForms } = await import('../dist/tokens.js');
async function cli(args, env = {}) {
  let stdout = '', stderr = '';
  const code = await new Promise((res) => { const ch = spawn('node', [CLI, ...args], { env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (stdout += d)); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', res); });
  return { code, stdout, stderr };
}
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', r));
const COMMON = ['--rate', '0', '--i-have-authorization', '--fail-on', 'never'];
const rep = (out) => JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));

test('redaction: a secret is removed in URL-encoded, JSON-escaped, base64 and per-segment forms', () => {
  const secret = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhK2JAYy5jb20ifQ.sig+nature/with=chars';
  for (const form of secretForms(secret)) assert.equal(redactSecrets(`x ${form} y`, [secret]), 'x [REDACTED] y', form);
  assert.equal(redactSecrets(`a ${encodeURIComponent(secret)} b`, [secret]).includes('sig%2Bnature'), false);
  assert.equal(redactSecrets(`payload ${secret.split('.')[1]} only`, [secret]).includes('eyJzdWIi'), false);
  assert.equal(redact('Authorization: Bearer abc.def.ghi', []), 'Authorization: Bearer [REDACTED]');
  assert.equal(redactSecrets('The Bearer scheme is documented', [secret]), 'The Bearer scheme is documented', 'descriptive text is left alone');
});

test('redaction: no report file holds a credential, even one that appears URL-encoded in a route', async () => {
  const TOKEN = 'tok+en/with=special&chars-1234567890';
  const s = http.createServer((req, res) => { res.writeHead(401, { 'content-type': 'application/json' }); res.end('{}'); });
  await listen(s);
  const dir = mkdtempSync(join(tmpdir(), 'ap-g1-'));
  writeFileSync(join(dir, 'eps.txt'), `GET /cb?token=${encodeURIComponent(TOKEN)}\nGET /raw?t=${TOKEN}\n`);
  try {
    const out = join(dir, 'out');
    await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--core-only', '--format', 'json,html,junit,sarif', '--out', out, ...COMMON], { T: TOKEN });
    for (const f of readdirSync(out)) {
      const text = readFileSync(join(out, f), 'utf8');
      for (const form of [TOKEN, encodeURIComponent(TOKEN), JSON.stringify(TOKEN).slice(1, -1)]) assert.ok(!text.includes(form), `${f} contains ${form}`);
    }
  } finally { s.close(); }
});

test('429: the limiter is waited out (Retry-After), and a route that stays limited is SKIP, not a failure', async () => {
  let n = 0;
  const s = http.createServer((req, res) => {
    const send = (c, h = {}) => { res.writeHead(c, { 'content-type': 'application/json', ...h }); res.end('{}'); };
    if (req.url.startsWith('/always')) return send(429, { 'retry-after': '0' });
    if (++n <= 2) return send(429, { 'retry-after': '0' });   // /sometimes: limited for the first two requests only
    send(401);
  });
  await listen(s);
  const dir = mkdtempSync(join(tmpdir(), 'ap-g2-'));
  writeFileSync(join(dir, 'eps.txt'), 'GET /sometimes\nGET /always\n');
  try {
    const out = join(dir, 'out');
    const r = await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--core-only', '--scenarios', 'AUTH-001,AUTH-004', '--out', out, ...COMMON]);
    const j = rep(out);
    const of = (ep, id) => j.results.filter((x) => x.endpoint === ep && x.scenarioId === id);
    assert.ok(of('GET /sometimes', 'AUTH-001').every((x) => x.status === 'PASS'), JSON.stringify(of('GET /sometimes', 'AUTH-001')));
    assert.ok(of('GET /always', 'AUTH-001').every((x) => x.status === 'SKIP' && /HTTP 429/.test(x.actual)), JSON.stringify(of('GET /always', 'AUTH-001')));
    assert.equal(j.results.filter((x) => x.status === 'FAIL').length, 0);
    assert.ok(j.rateLimited >= 1);
    assert.match(r.stderr, /still answered 429/);
  } finally { s.close(); }
});

test('AUTH-024 in session-cookie mode sends a duplicated session cookie: accepted is a finding, refused passes', async () => {
  for (const strict of [false, true]) {
    process.env.T = 'good';
    const s = http.createServer((req, res) => { const c = req.headers.cookie ?? ''; const dup = (c.match(/sid=/g) ?? []).length > 1; res.writeHead(/sid=good/.test(c) && !(strict && dup) ? 200 : 401, { 'content-type': 'application/json' }); res.end('{}'); });
    await listen(s);
    const dir = mkdtempSync(join(tmpdir(), 'ap-g3-'));
    writeFileSync(join(dir, 'eps.txt'), 'GET /me\n');
    try {
      const out = join(dir, 'out');
      await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--session-cookie', 'sid', '--core-only', '--scenarios', 'AUTH-024', '--out', out, ...COMMON]);
      const r24 = rep(out).results.filter((x) => x.scenarioId === 'AUTH-024');
      assert.ok(r24.length === 2, JSON.stringify(r24));
      assert.ok(r24.every((x) => x.status === (strict ? 'PASS' : 'FAIL')), JSON.stringify(r24));
    } finally { s.close(); }
  }
});

test('path variants: the application fallback page is not a bypass, a real bypass still is', async () => {
  const SHELL = '<!doctype html><html><body><div id="app"></div></body></html>';
  const s = http.createServer((req, res) => {
    const json = (c, b = '{}') => { res.writeHead(c, { 'content-type': 'application/json' }); res.end(b); };
    const authed = /^Bearer valid-token-/.test(req.headers.authorization ?? '');
    if (req.url === '/api/secure') return authed ? json(200, '{"data":[1,2,3]}') : json(401);
    if (req.url === '/api/leaky') return authed ? json(200, '{"data":[4,5,6]}') : json(401);
    if (req.url === '/api/leaky/') return json(200, '{"data":[4,5,6]}');             // real bypass: trailing slash skips the guard
    res.writeHead(200, { 'content-type': 'text/html' }); res.end(SHELL);              // every other path: the SPA shell
  });
  await listen(s);
  const dir = mkdtempSync(join(tmpdir(), 'ap-g4-'));
  writeFileSync(join(dir, 'eps.txt'), 'GET /api/secure\nGET /api/leaky\n');
  try {
    const out = join(dir, 'out');
    await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--scenarios', 'AUTH-010,PATH-001', '--out', out, ...COMMON], { T: 'valid-token-abcdefghij' });
    const j = rep(out);
    const bad = j.results.filter((x) => x.endpoint === 'GET /api/secure' && x.status === 'FAIL');
    assert.equal(bad.length, 0, JSON.stringify(bad));
    assert.ok(j.results.some((x) => x.endpoint === 'GET /api/secure' && x.status === 'SKIP' && /fallback page/.test(x.actual)), 'variants answered with the shell are SKIP');
    assert.ok(j.results.some((x) => x.endpoint === 'GET /api/leaky' && x.status === 'FAIL' && /trailing slash/.test(x.evidence?.note ?? '')), 'the real trailing-slash bypass is still found');
  } finally { s.close(); }
});

test('role matrix: restore/clear/reset-password routes are ordinary routes; a real database reset is skipped by name and probed with --include-reset', async () => {
  const s = http.createServer((req, res) => { res.writeHead(req.headers.authorization ? 200 : 401, { 'content-type': 'application/json' }); res.end('{}'); });
  await listen(s);
  const dir = mkdtempSync(join(tmpdir(), 'ap-g5-'));
  writeFileSync(join(dir, 'eps.txt'), 'POST /actions/restore/\nPOST /cache/clear\nPOST /auth/reset-password\nPOST /createdb\nGET /me\n');
  writeFileSync(join(dir, 'roles.json'), JSON.stringify({ roles: { admin: { tokenEnv: 'T', allow: ['*'] } } }));
  const base = ['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--roles', join(dir, 'roles.json'), '--include-mutating', '--core-only', '--scenarios', 'ROLE-001'];
  try {
    const a = join(dir, 'a');
    const r1 = await cli([...base, '--out', a, ...COMMON], { T: 'admin-token-abcdefghij' });
    const m = rep(a).roleMatrix;
    const rows = m.rows.map((x) => x.endpoint);
    for (const ep of ['POST /actions/restore/', 'POST /cache/clear', 'POST /auth/reset-password', 'GET /me']) assert.ok(rows.includes(ep), `${ep} is in the matrix: ${rows}`);
    assert.deepEqual(m.skipped.resetRoutes, ['POST /createdb']);
    assert.match(r1.stdout, /POST \/createdb; add --include-reset/);
    const b = join(dir, 'b');
    await cli([...base, '--include-reset', '--out', b, ...COMMON], { T: 'admin-token-abcdefghij' });
    const rows2 = rep(b).roleMatrix.rows.map((x) => x.endpoint);
    assert.equal(rows2[rows2.length - 1], 'POST /createdb', 'probed last');
  } finally { s.close(); }
});

test('session-ending routes run last and get a fresh token for every request (--token-cmd)', async () => {
  const revoked = new Set(); let logouts = 0;
  const s = http.createServer((req, res) => {
    const tok = (req.headers.authorization ?? '').replace(/^Bearer /i, '');
    const ok = /^tok-\d+$/.test(tok) && !revoked.has(tok);
    const send = (c) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end('{}'); };
    if (!ok) return send(401);
    if (req.url === '/session/logout') { revoked.add(tok); logouts++; return send(200); }
    send(200);
  });
  await listen(s);
  const dir = mkdtempSync(join(tmpdir(), 'ap-g6-'));
  writeFileSync(join(dir, 'eps.txt'), 'POST /session/logout\nGET /me\n');   // logout listed first on purpose
  writeFileSync(join(dir, 'mint.mjs'), `import fs from 'node:fs'; const f=${JSON.stringify(join(dir, 'count'))}; let n=0; try{n=Number(fs.readFileSync(f,'utf8'))}catch{} fs.writeFileSync(f,String(n+1)); console.log('tok-'+String(n+1).padStart(8,'0'));`);
  try {
    const out = join(dir, 'out');
    await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--token-cmd', `node ${join(dir, 'mint.mjs')}`, '--include-mutating', '--core-only', '--out', out, ...COMMON]);
    const j = rep(out);
    const me = j.results.filter((x) => x.endpoint === 'GET /me' && x.scenarioId === 'AUTH-021');
    assert.ok(me.every((x) => x.status !== 'FAIL'), 'GET /me keeps a working token because logout ran last');
    const lo = j.results.filter((x) => x.endpoint === 'POST /session/logout' && /valid token rejected/.test(x.actual));
    assert.equal(lo.length, 0, 'no "valid token rejected" on the logout route: ' + JSON.stringify(lo.slice(0, 2)));
    assert.ok(logouts >= 2, `logout was exercised repeatedly (${logouts}) with fresh tokens`);
    assert.ok(Number(readFileSync(join(dir, 'count'), 'utf8')) > 2, 'tokens were re-minted');
    assert.ok(j.preparation.some((x) => /ends or switches the session/.test(x.note) && /fresh token for every request/.test(x.note)));
    for (const f of readdirSync(out)) assert.ok(!/tok-\d{8}/.test(readFileSync(join(out, f), 'utf8')), `${f} holds a minted token`);
  } finally { s.close(); }
});

test('coverage separates routes that reached the auth layer from routes that only got 400/404 answers', async () => {
  const s = http.createServer((req, res) => { const c = /needs-body/i.test(req.url) ? 400 : 401; res.writeHead(c, { 'content-type': 'application/json' }); res.end('{}'); });
  await listen(s);
  const dir = mkdtempSync(join(tmpdir(), 'ap-g7-'));
  writeFileSync(join(dir, 'eps.txt'), 'GET /guarded\nGET /needs-body\n');
  try {
    const out = join(dir, 'out');
    const r = await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--core-only', '--out', out, ...COMMON]);
    const c = rep(out).coverage;
    assert.equal(c.authReached, 1);
    assert.deepEqual(c.authNotReached.map((x) => x.endpoint), ['GET /needs-body']);
    assert.match(r.stdout, /1 reached the authentication layer, 1 only got answers that say nothing about it/);
  } finally { s.close(); }
});
