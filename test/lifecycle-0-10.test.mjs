// 0.10: SESS-001/002, ENUM-001/002, OAUTH-001..004 against small servers, each in a secure and an insecure variant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
async function cli(args, env = {}) {
  let stdout = '', stderr = '';
  const code = await new Promise((res) => { const ch = spawn('node', [CLI, ...args], { env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (stdout += d)); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', res); });
  return { code, stdout, stderr };
}
const tmp = () => mkdtempSync(join(tmpdir(), 'ap010-'));
const CB = 'http://127.0.0.1:9/cb';

/** A tiny API; `secure` flips every behaviour the checks look at. */
function server(secure) {
  const revoked = new Set(), usedRefresh = new Set(), usedCodes = new Set();
  const json = (res, c, o = {}, h = {}) => { res.writeHead(c, { 'content-type': 'application/json', ...h }); res.end(JSON.stringify(o)); };
  const tokenOf = (req) => (req.headers.authorization ?? '').replace(/^Bearer /, '');
  const owner = (t) => (t.startsWith('tok-main') ? 1 : t.startsWith('tok-other') ? 2 : t.startsWith('tok-') && !revoked.has(t) ? 3 : 0);
  return http.createServer((req, res) => {
    let raw = ''; req.on('data', (d) => (raw += d)); req.on('end', () => {
      const u = new URL(req.url, 'http://x'); const t = tokenOf(req); const form = () => new URLSearchParams(raw);
      if (u.pathname === '/me') return owner(t) ? json(res, 200, { me: 1 }) : json(res, 401, {}, { 'www-authenticate': 'Bearer' });
      if (u.pathname === '/auth/logout') { if (!owner(t)) return json(res, 401); if (secure) revoked.add(t); return json(res, 204); }
      const m = /^\/items\/(\w+)$/.exec(u.pathname);
      if (m) {
        const o = owner(t); if (!o) return json(res, 401, {}, { 'www-authenticate': 'Bearer' });
        if (m[1] === '1') return o === 1 ? json(res, 200, { id: 1 }) : json(res, secure ? 404 : 403, { error: secure ? 'not found' : 'forbidden' });
        return json(res, 404, { error: 'not found' });
      }
      if (u.pathname === '/login') { const b = JSON.parse(raw || '{}'); const known = b.username === 'alice'; return known ? json(res, 401, { error: secure ? 'invalid credentials' : 'wrong password' }) : json(res, secure ? 401 : 404, { error: secure ? 'invalid credentials' : 'no such user' }); }
      if (u.pathname === '/oauth/token') {
        const f = form();
        if (f.get('grant_type') === 'refresh_token') { const r = f.get('refresh_token'); if (secure && usedRefresh.has(r)) return json(res, 400, { error: 'invalid_grant' }); usedRefresh.add(r); return json(res, 200, { access_token: 'tok-new-' + usedRefresh.size, refresh_token: 'rt-next-' + usedRefresh.size }); }
        if (f.get('grant_type') === 'authorization_code') { const c = f.get('code'); if (secure && usedCodes.has(c)) return json(res, 400, { error: 'invalid_grant' }); usedCodes.add(c); return json(res, 200, { access_token: 'tok-code-' + usedCodes.size }); }
        return json(res, 400, {});
      }
      if (u.pathname === '/authorize') {
        if (!owner(t)) { res.writeHead(302, { location: '/signin' }); return res.end(); }
        const ru = u.searchParams.get('redirect_uri'); const st = u.searchParams.get('state');
        if (secure && ru !== CB) return json(res, 400, { error: 'invalid redirect_uri' });
        if (secure && !u.searchParams.get('code_challenge')) { res.writeHead(302, { location: `${ru}?error=invalid_request${st ? '&state=' + st : ''}` }); return res.end(); }
        res.writeHead(302, { location: `${ru}?code=c123${secure && st ? '&state=' + st : ''}` }); return res.end();
      }
      json(res, 404);
    });
  });
}
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s)));
const results = (out, id) => JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')).results.filter((x) => x.scenarioId === id);
const MINT = `node -e "console.log('tok-min-'+Date.now()+Math.random().toString(36).slice(2,10))"`;
const MINT_RT = `node -e "console.log('rt-'+Date.now()+Math.random().toString(36).slice(2,10))"`;
const MINT_CODE = `node -e "console.log('code-'+Date.now()+Math.random().toString(36).slice(2,10))"`;

async function run(secure, ids, extra) {
  const s = await listen(server(secure));
  try {
    const dir = tmp(); const eps = join(dir, 'e.txt'); writeFileSync(eps, 'GET /me\nPOST /auth/logout\nGET /items/{id}\n');
    const out = join(dir, 'o'); const base = `http://127.0.0.1:${s.address().port}`;
    const r = await cli(['--base-url', base, '--endpoints', eps, '--repo', dir, '--scenarios', ids, '--include-mutating', '--no-csrf', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--out', out, ...extra.map((x) => x.replace('BASE', base))], { T: 'tok-main-aaaaaaaa', T2: 'tok-other-bbbbbbbb' });
    return { out, r, dir };
  } finally { s.close(); }
}

for (const [secure, want] of [[false, 'FAIL'], [true, 'PASS']]) {
  const tag = secure ? 'secure' : 'insecure';
  test(`SESS-001 (${tag}): a token minted for the check is revoked by logout`, async () => {
    const { out } = await run(secure, 'SESS-001', ['--token-cmd', MINT]);
    const r = results(out, 'SESS-001'); assert.equal(r.length, 1, JSON.stringify(r)); assert.equal(r[0].status, want, r[0].actual);
  });
  test(`SESS-002 (${tag}): a refresh token cannot be used twice`, async () => {
    const { out } = await run(secure, 'SESS-002', ['--refresh-token-cmd', MINT_RT, '--refresh-url', '/oauth/token']);
    const r = results(out, 'SESS-002'); assert.equal(r[0].status, want, r[0].actual);
  });
  test(`ENUM-001 (${tag}): existing foreign id and made-up id answer alike`, async () => {
    const { out } = await run(secure, 'ENUM-001', ['--token-env', 'T', '--other-user-token-env', 'T2']);
    const r = results(out, 'ENUM-001'); assert.equal(r.length, 1, JSON.stringify(r)); assert.equal(r[0].status, want, r[0].actual);
  });
  test(`ENUM-002 (${tag}): sign-in answers alike for unknown users`, async () => {
    const { out } = await run(secure, 'ENUM-002', ['--login-url', '/login', '--login-user', 'alice']);
    const r = results(out, 'ENUM-002'); assert.equal(r[0].status, want, r[0].actual);
  });
  test(`OAUTH-001..004 (${tag})`, async () => {
    const { out } = await run(secure, 'OAUTH-001,OAUTH-002,OAUTH-003,OAUTH-004', ['--token-env', 'T', '--oauth-authorize-url', '/authorize', '--oauth-client-id', 'c1', '--oauth-redirect-uri', CB, '--oauth-use-token', '--oauth-token-url', '/oauth/token', '--oauth-code-cmd', MINT_CODE]);
    for (const id of ['OAUTH-001', 'OAUTH-002', 'OAUTH-003', 'OAUTH-004']) { const r = results(out, id); assert.equal(r.length, 1, id + JSON.stringify(r)); assert.equal(r[0].status, want, id + ': ' + r[0].actual); }
  });
}

test('SESS-001 is skipped, not guessed, without a disposable token or a logout route; no secret reaches the report', async () => {
  const a = await run(true, 'SESS-001', ['--token-env', 'T']);
  assert.equal(results(a.out, 'SESS-001')[0].status, 'SKIP'); assert.match(results(a.out, 'SESS-001')[0].actual, /disposable token/);
  const b = await run(false, 'SESS-001,SESS-002,OAUTH-004', ['--token-cmd', MINT, '--refresh-token-cmd', MINT_RT, '--refresh-url', '/oauth/token', '--oauth-client-id', 'c1', '--oauth-redirect-uri', CB, '--oauth-code-cmd', MINT_CODE, '--oauth-token-url', '/oauth/token']);
  const all = readFileSync(join(b.out, 'report.json'), 'utf8') + readFileSync(join(b.out, 'report.html'), 'utf8');
  assert.doesNotMatch(all, /tok-min-|rt-1\d{12}|code-1\d{12}|tok-code-|tok-new-/, 'minted tokens, refresh tokens, codes and issued tokens are redacted');
});
