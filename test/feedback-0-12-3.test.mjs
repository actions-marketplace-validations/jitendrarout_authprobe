// 0.12.3: fixes from a run against a Django-style application (session idle timeout, CSRF fields in sign-in pages, redirects to /login/)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const { run } = await import('../dist/runner.js');
const { endpointsFromList } = await import('../dist/openapi.js');
const { maskVolatile, shape } = await import('../dist/lifecycle.js');
const { isSignInRedirect } = await import('../dist/roles.js');
function cli(args, env = {}) { return new Promise((res) => { let stdout = '', stderr = ''; const ch = spawn('node', [CLI, ...args], { env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (stdout += d)); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', (code) => res({ code, stdout, stderr })); }); }
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s)));
const COMMON = ['--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--no-discover'];
const rep = (out) => JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
const tmp = () => mkdtempSync(join(tmpdir(), 'ap1203-'));
// A token command: asks the test server for a new session and prints it.
const issuer = (dir) => { const f = join(dir, 'issue.mjs'); writeFileSync(f, "const [port, role] = process.argv.slice(2); const r = await fetch(`http://127.0.0.1:${port}/issue?role=${role}`); process.stdout.write(await r.text());\n"); return f; };

/**
 * A Django-style app: sessions end after `idle` ms without use, an unauthenticated request is redirected to /login/,
 * logout ends the session and redirects to /login/. GET /slow is slow for anonymous requests, so the main pass
 * takes longer than the idle timeout before the role matrix and the flows run.
 */
// idle is generous because each tokenCmd starts a node process, which can take several hundred ms on a CI runner.
function djangoish({ idle = 2500 } = {}) {
  const sessions = new Map();
  return http.createServer((req, res) => {
    let raw = ''; req.on('data', (d) => (raw += d)); req.on('end', () => {
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/issue') { const t = `${u.searchParams.get('role')}-${randomBytes(6).toString('hex')}`; sessions.set(t, { role: u.searchParams.get('role'), last: Date.now() }); res.writeHead(200); return res.end(t); }
      const tok = (req.headers.authorization ?? '').replace(/^Bearer /, '');
      let who;
      if (tok === 'main-static') who = 'parent';
      else { const s = sessions.get(tok); if (s && Date.now() - s.last < idle) { s.last = Date.now(); who = s.role; } else sessions.delete(tok); }
      const toLogin = () => { res.writeHead(302, { location: `/login/?next=${u.pathname}` }); res.end(); };
      if (!who) return u.pathname === '/slow' ? setTimeout(toLogin, idle + 300) : toLogin();
      if (u.pathname === '/logout/' && req.method === 'POST') { sessions.delete(tok); return toLogin(); }
      if (u.pathname === '/admin/stats') { res.writeHead(who === 'parent' ? 200 : 403, { 'content-type': 'application/json' }); return res.end('{}'); }
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ role: who }));
    });
  });
}

test('issue 6: role tokens are fetched again before the matrix and before each flow, so an idle-session timeout does not hide them', async () => {
  const s = await listen(djangoish());
  try {
    const dir = tmp(); const port = s.address().port; const iss = issuer(dir);
    writeFileSync(join(dir, 'eps.txt'), 'GET /me\nGET /admin/stats\nGET /slow\nPOST /logout/\n');
    writeFileSync(join(dir, 'roles.json'), JSON.stringify({ roles: {
      parent: { tokenCmd: `node ${iss} ${port} parent`, allow: ['*'] },
      child: { tokenCmd: `node ${iss} ${port} child`, allow: ['GET /me', 'GET /slow', 'POST /logout/'], deny: ['/admin/*'] },
    } }));
    writeFileSync(join(dir, 'flows.json'), JSON.stringify({ flows: [{ name: 'child sees itself', steps: [{ as: 'child', request: 'GET /me', expect: 200, bodyContains: ['child'] }] }] }));
    const out = join(dir, 'o');
    const r = await cli(['--base-url', `http://127.0.0.1:${port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--roles', join(dir, 'roles.json'), '--flows', join(dir, 'flows.json'), '--include-mutating', '--scenarios', 'AUTH-001,ROLE-001,FLOW-001', '--out', out, ...COMMON], { T: 'main-static' });
    const report = rep(out); const m = report.roleMatrix; const cell = (ep, role) => m.rows.find((x) => x.endpoint === ep).cells[role];
    assert.equal(cell('GET /me', 'child').observed, 'allow', JSON.stringify(m) + r.stderr);
    assert.equal(cell('GET /me', 'parent').observed, 'allow');
    assert.equal(cell('GET /admin/stats', 'child').observed, 'deny');
    assert.equal(m.summary.escalations, 0); assert.equal(m.summary.blocked, 0, JSON.stringify(m.rows));
    assert.ok(!m.warnings.some((w) => /expired/.test(w)), JSON.stringify(m.warnings));
    const f = report.results.filter((x) => x.scenarioId === 'FLOW-001');
    assert.ok(f.length === 1 && f[0].status === 'PASS', JSON.stringify(f));
    // Issue 8B: logout redirects to the sign-in page, which is success for a role the policy allows.
    assert.equal(cell('POST /logout/', 'child').observed, 'allow'); assert.equal(cell('POST /logout/', 'parent').observed, 'allow');
    const tokens = readFileSync(join(out, 'report.json'), 'utf8').match(/(parent|child)-[0-9a-f]{12}/g);
    assert.equal(tokens, null, 'fetched tokens never reach the report');
  } finally { s.close(); }
});

test('issue 6: a role that cannot be refetched gets clear warnings, in the matrix and in a failing flow', async () => {
  const s = await listen(djangoish());
  try {
    const report = await run({
      baseUrl: `http://127.0.0.1:${s.address().port}`, rateLimitPerSec: 0, timeoutMs: 3000, includeMutating: false, staleTokenMs: 0,
      endpoints: endpointsFromList('GET /me\nGET /admin/stats\nGET /reports'), credentials: { valid: 'main-static' },
      roles: [{ name: 'child', token: 'child-long-gone', allow: ['GET /me', 'GET /reports'], deny: ['/admin/*'] }],
      flows: [{ name: 'child sees itself', severity: 'high', steps: [{ as: 'child', method: 'GET', path: '/me', expect: 200 }] }],
      scenarios: ['ROLE-001', 'FLOW-001'],
    });
    const w = report.roleMatrix.warnings;
    assert.ok(w.some((x) => /role "child": every request was refused \(HTTP 401 or a redirect to the sign-in page\)/.test(x)), JSON.stringify(w));
    assert.ok(w.some((x) => /role "child": its token was read when the run started/.test(x)), JSON.stringify(w));
    const f = report.results.find((x) => x.scenarioId === 'FLOW-001');
    assert.equal(f.status, 'FAIL'); assert.match(f.actual, /redirect to \/login\/.*If the child token or session had expired/);
  } finally { s.close(); }
});

test('issue 7: hidden form fields, CSRF meta tags and random strings do not make two sign-in pages differ', () => {
  const page = (csrf, user) => `<meta name="csrf-token" content="${csrf}"><form><input type="hidden" name="csrfmiddlewaretoken" value="${csrf}"><input name="username" value="${user}"><p>Please enter a correct username and password.</p></form>`;
  const a = page('kX9fQ2mZ7rT1vB8nL4pW0yE6uI3oA5sDg', 'alice'); const b = page('Zz81LmQp0RtY7uIo3PaS5dFg2HjK4lXcV', 'authprobe-nouser-1a2b');
  assert.equal(shape(a, ['alice']), shape(b, ['authprobe-nouser-1a2b']));
  for (const [tag, name] of [['authenticity_token', 'Rails'], ['_token', 'Laravel'], ['__RequestVerificationToken', 'ASP.NET']]) {
    const f = (v) => `<input name="${tag}" type='hidden' value='${v}'>Invalid login`;
    assert.equal(maskVolatile(f('a1B2c3D4e5F6g7H8i9J0kLmN')), maskVolatile(f('Q9w8E7r6T5y4U3i2O1pAsDfG')), name);
  }
  assert.equal(maskVolatile('{"request_id":"7f3a9c2e81d44b0fa6c1"}'), maskVolatile('{"request_id":"0c4be19d7a2f4e3db8a9"}'));
  assert.notEqual(shape('<p>No account with that e-mail.</p>', []), shape('<p>Wrong password.</p>', []), 'a real difference in the message still shows');
});

test('issue 7: ENUM-002 passes on a Django-style sign-in form and still fails when the message really differs', async () => {
  for (const honest of [true, false]) {
    const s = await listen(http.createServer((req, res) => {
      let raw = ''; req.on('data', (d) => (raw += d)); req.on('end', () => {
        const user = new URLSearchParams(raw).get('username') ?? '';
        const msg = honest || user === 'alice' ? 'Please enter a correct username and password.' : 'No such user.';
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end(`<form method="post"><input type="hidden" name="csrfmiddlewaretoken" value="${randomBytes(24).toString('base64url')}"><input name="username" value="${user}"><p class="error">${msg}</p></form>`);
      });
    }));
    try {
      const dir = tmp(); writeFileSync(join(dir, 'eps.txt'), 'GET /me\n'); const out = join(dir, 'o');
      await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--login-url', '/login/', '--login-user', 'alice', '--login-form', '--no-csrf', '--enum-timing-tries', '1', '--scenarios', 'ENUM-002', '--out', out, ...COMMON], { T: 'x-token-abcdefghij' });
      const r = rep(out).results.filter((x) => x.scenarioId === 'ENUM-002');
      assert.equal(r.length, 1, JSON.stringify(r));
      assert.equal(r[0].status, honest ? 'PASS' : 'FAIL', JSON.stringify(r[0]));
    } finally { s.close(); }
  }
});

test('issue 8A: SESS-001 sends the main probes\' Accept header and counts a redirect to sign-in after logout as refused', async () => {
  for (const mode of ['json-401', 'always-redirect']) {
    const sessions = new Set(); const accepts = [];
    const s = await listen(http.createServer((req, res) => {
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/issue') { const t = `tok-${randomBytes(6).toString('hex')}`; sessions.add(t); res.writeHead(200); return res.end(t); }
      const tok = (req.headers.authorization ?? '').replace(/^Bearer /, ''); if (tok.startsWith('tok-')) accepts.push(req.headers.accept);   // SESS-001 uses the disposable token
      if (tok === 'main-static' || sessions.has(tok)) {
        if (u.pathname === '/logout/') { sessions.delete(tok); res.writeHead(302, { location: '/login/' }); return res.end(); }
        res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{}');
      }
      if (mode === 'json-401' && req.headers.accept === 'application/json') { res.writeHead(401, { 'www-authenticate': 'Session' }); return res.end(); }
      res.writeHead(302, { location: '/login/?next=/me' }); res.end();
    }));
    try {
      const dir = tmp(); const port = s.address().port; writeFileSync(join(dir, 'eps.txt'), 'GET /me\nPOST /logout/\n'); const out = join(dir, 'o');
      await cli(['--base-url', `http://127.0.0.1:${port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--token-cmd', `node ${issuer(dir)} ${port} x`, '--include-mutating', '--scenarios', 'SESS-001', '--out', out, ...COMMON], { T: 'main-static' });
      const r = rep(out).results.filter((x) => x.scenarioId === 'SESS-001');
      assert.ok(r.length === 1 && r[0].status === 'PASS', mode + ' ' + JSON.stringify(r));
      if (mode === 'json-401') assert.match(r[0].actual, /HTTP 401/); else assert.match(r[0].actual, /redirect to the sign-in page/);
      assert.ok(accepts.length && accepts.every((a) => a === 'application/json'), accepts.join('|'));
    } finally { s.close(); }
  }
});

test('issue 8: the sign-in redirect helper', () => {
  assert.ok(isSignInRedirect(302, '/login/?next=/me')); assert.ok(isSignInRedirect(303, 'https://idp.example/authorize?x=1'));
  assert.ok(!isSignInRedirect(302, '/orders/7')); assert.ok(!isSignInRedirect(200, '/login/')); assert.ok(!isSignInRedirect(302, undefined));
});
