import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const CLI = join(here, '../dist/cli.js');
const cli = (args, opts) => new Promise((resolve) => { const p = spawn(process.execPath, [CLI, ...args], opts); let o = '', e = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (e += d)); p.on('close', (status) => resolve({ status, stdout: o, stderr: e })); });
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));

// A fake identity provider (records requests) and an API that accepts only tokens it issued.
const idpRequests = [];
const idp = (label) => createServer((req, res) => { let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => {
  idpRequests.push({ label, auth: req.headers.authorization, body: Object.fromEntries(new URLSearchParams(b)) });
  const who = req.headers.authorization ? Buffer.from(req.headers.authorization.slice(6), 'base64').toString().split(':')[0] : new URLSearchParams(b).get('client_id');
  res.writeHead(who === 'bad' ? 401 : 200, { 'content-type': 'application/json' }).end(JSON.stringify(who === 'bad' ? { error: 'invalid_client' } : { access_token: `tok-${label}-${who}` }));
}); });
const api = createServer((req, res) => {
  const a = req.headers.authorization ?? ''; const t = a.replace('Bearer ', '');
  if (!t.startsWith('tok-')) return res.writeHead(401).end('{}');
  if (t.includes('rogue')) return res.writeHead(403).end('{}');
  res.writeHead(200).end('{}');
});

test('--env nonprod / prod: tokens are requested from each environment\'s own token URL, with the configured credentials', async () => {
  const [npIdp, prIdp] = [idp('nonprod'), idp('prod')]; const [npPort, prPort, apiPort] = [await listen(npIdp), await listen(prIdp), await listen(api)];
  const d = mkdtempSync(join(tmpdir(), 'ap-env-'));
  writeFileSync(join(d, 'eps.txt'), 'GET /api/x\n');
  writeFileSync(join(d, 'authprobe.config.json'), JSON.stringify({ environments: {
    nonprod: { baseUrl: `http://127.0.0.1:${apiPort}`, token: { url: `http://127.0.0.1:${npPort}/token`, clientIdEnv: 'NP_ID', clientSecretEnv: 'NP_SECRET', scope: 'api.read' },
      lowPrivToken: { clientIdEnv: 'NP_LOW_ID', clientSecretEnv: 'NP_LOW_SECRET' }, unlistedToken: { clientIdEnv: 'NP_ROGUE_ID', clientSecretEnv: 'NP_ROGUE_SECRET', clientAuth: 'body' } },
    prod: { baseUrl: `http://127.0.0.1:${apiPort}`, token: { url: `http://127.0.0.1:${prPort}/token`, clientIdEnv: 'PR_ID', clientSecretEnv: 'PR_SECRET' } },
  } }));
  const env = { ...process.env, NP_ID: 'np-app', NP_SECRET: 's1', NP_LOW_ID: 'np-low', NP_LOW_SECRET: 's2', NP_ROGUE_ID: 'rogue', NP_ROGUE_SECRET: 's3', PR_ID: 'pr-app', PR_SECRET: 's4' };
  try {
    const np = await cli(['--env', 'nonprod', '--endpoints', 'eps.txt', '--scenarios', 'AUTH-001,AUTHZ-003', '--rate', '0', '--out', 'o1', '--i-have-authorization'], { cwd: d, env });
    assert.equal(np.status, 0, np.stdout + np.stderr);
    assert.match(np.stderr, /tokens ready \(valid, low-privilege, non-allow-listed client\) for environment "nonprod"/);
    const npReq = idpRequests.filter((r) => r.label === 'nonprod');
    assert.equal(npReq.length, 3); assert.ok(npReq.every((r) => r.body.grant_type === 'client_credentials'));
    assert.equal(npReq[0].body.scope, 'api.read'); assert.ok(npReq[0].auth.startsWith('Basic '));
    assert.equal(npReq[2].body.client_id, 'rogue', 'clientAuth "body" sends credentials in the form body'); assert.equal(npReq[2].auth, undefined);
    const rep = JSON.parse(readFileSync(join(d, 'o1/report.json'), 'utf8'));
    assert.ok(rep.results.some((x) => x.scenarioId === 'AUTHZ-003' && x.status === 'PASS'), 'API returns 403 for the non-allow-listed client');
    const pr = await cli(['--env', 'prod', '--endpoints', 'eps.txt', '--scenarios', 'AUTH-001', '--out', 'o2', '--i-have-authorization'], { cwd: d, env });
    assert.equal(pr.status, 0, pr.stdout + pr.stderr);
    assert.equal(idpRequests.filter((r) => r.label === 'prod').length, 1, 'prod token comes from the prod URL only');
    assert.equal(idpRequests.filter((r) => r.label === 'nonprod').length, 3, 'nonprod IdP was not contacted for the prod run');
  } finally { npIdp.close(); prIdp.close(); api.close(); }
});

test('prod guard: no --include-mutating, rate capped; unknown env and missing secrets fail clearly', async () => {
  const d = mkdtempSync(join(tmpdir(), 'ap-env2-'));
  writeFileSync(join(d, 'eps.txt'), 'GET /api/x\n');
  writeFileSync(join(d, 'authprobe.config.json'), JSON.stringify({ environments: { production: { baseUrl: 'http://127.0.0.1:9', token: { url: 'http://127.0.0.1:9/t', clientIdEnv: 'X_ID', clientSecretEnv: 'X_SECRET' } } } }));
  const run = (args, env = {}) => cli(['--endpoints', 'eps.txt', '--i-have-authorization', ...args], { cwd: d, env: { ...process.env, ...env } });
  assert.match((await run(['--env', 'production', '--include-mutating'])).stderr, /refusing --include-mutating against a production environment/);
  assert.match((await run(['--env', 'production', '--rate', '50'])).stderr, /refusing --rate above 5/);
  assert.match((await run(['--env', 'qa'])).stderr, /environment "qa" not found in config \(have: production\)/);
  const miss = await run(['--env', 'production']);
  assert.equal(miss.status, 2); assert.match(miss.stderr, /env var X_ID is empty or not set/);
});

test('IdP rejection is reported without leaking secrets; password grant sends username/password', async () => {
  const srv = idp('pw'); const port = await listen(srv);
  const d = mkdtempSync(join(tmpdir(), 'ap-env3-'));
  writeFileSync(join(d, 'eps.txt'), 'GET /api/x\n');
  try {
    const base = ['--base-url', 'http://127.0.0.1:9', '--endpoints', 'eps.txt', '--oauth-token-url', `http://127.0.0.1:${port}/token`, '--i-have-authorization'];
    const bad = await cli([...base, '--oauth-client-id-env', 'B_ID', '--oauth-client-secret-env', 'B_SECRET'], { cwd: d, env: { ...process.env, B_ID: 'bad', B_SECRET: 'topsecret' } });
    assert.equal(bad.status, 2); assert.match(bad.stderr, /token endpoint returned HTTP 401 \(invalid_client\)/); assert.ok(!bad.stderr.includes('topsecret'));
    idpRequests.length = 0;
    await cli([...base, '--oauth-grant', 'password', '--oauth-username-env', 'U', '--oauth-password-env', 'P', '--oauth-client-id-env', 'C_ID', '--oauth-client-secret-env', 'C_SEC', '--rate', '0'], { cwd: d, env: { ...process.env, U: 'alice', P: 'pw1', C_ID: 'webapp', C_SEC: 'cs' } });
    const r = idpRequests.at(-1); assert.equal(r.body.grant_type, 'password'); assert.equal(r.body.username, 'alice'); assert.equal(r.body.password, 'pw1');
  } finally { srv.close(); }
});

test('everything can be passed as arguments: base URL, token URL, client ids/secrets (warned), client_secret_jwt, unlisted client, JWT client ids', async () => {
  const srv = idp('args'); const port = await listen(srv); const apiPort = await listen(api);
  const d = mkdtempSync(join(tmpdir(), 'ap-args-')); writeFileSync(join(d, 'eps.txt'), 'GET /api/x\n'); idpRequests.length = 0;
  try {
    const r = await cli(['--base-url', `http://127.0.0.1:${apiPort}`, '--token-url', `http://127.0.0.1:${port}/token`, '--client-id', 'app1', '--client-secret', 'sec1',
      '--unlisted-client-id', 'rogue', '--unlisted-client-secret', 'sec2', '--oauth-client-auth', 'jwt', '--endpoints', 'eps.txt', '--scenarios', 'AUTH-001,AUTHZ-003', '--rate', '0', '--out', 'o', '--i-have-authorization'], { cwd: d, env: process.env });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stderr, /WARNING secret\(s\) passed on the command line \(--client-secret|--unlisted-client-secret/);
    assert.equal(idpRequests.length, 2);
    for (const q of idpRequests) {
      assert.equal(q.body.client_assertion_type, 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer'); assert.equal(q.auth, undefined);
      const [h, p] = q.body.client_assertion.split('.'); const claims = JSON.parse(Buffer.from(p, 'base64url')); assert.equal(claims.iss, q.body.client_id); assert.equal(claims.aud, `http://127.0.0.1:${port}/token`);
    }
    assert.deepEqual(idpRequests.map((q) => q.body.client_id), ['app1', 'rogue']);
    assert.ok(![...(r.stdout + r.stderr)].join('').match(/sec1|sec2/), 'secret values never printed');
  } finally { srv.close(); api.close(); }
});

test('JWT arguments: --jwt-secret with --jwt-client-id and --unlisted-jwt-client-id', async () => {
  const { createHmac } = await import('node:crypto');
  const seen = [];
  const srv = createServer((req, res) => { const t = (req.headers.authorization ?? '').slice(7); const [h, p, s] = t.split('.'); const ok = s === createHmac('sha256', 'topsecret').update(`${h}.${p}`).digest('base64url'); seen.push(ok ? JSON.parse(Buffer.from(p, 'base64url')) : null); res.writeHead(ok ? 200 : 401).end('{}'); });
  const port = await listen(srv); const d = mkdtempSync(join(tmpdir(), 'ap-jwt-')); writeFileSync(join(d, 'eps.txt'), 'GET /api/x\n');
  try {
    await cli(['--base-url', `http://127.0.0.1:${port}`, '--endpoints', 'eps.txt', '--jwt-secret', 'topsecret', '--jwt-client-id', 'web-app', '--unlisted-jwt-client-id', 'evil-app', '--jwt-claims', '{"sub":"alice"}', '--scenarios', 'AUTHZ-004', '--rate', '0', '--out', 'o', '--i-have-authorization'], { cwd: d, env: process.env });
    assert.ok(seen.some((c) => c && c.client_id === 'web-app'), 'baseline uses the valid client id');
    assert.ok(seen.some((c) => c && c.client_id === 'evil-app' && c.sub === 'alice'), 'probe uses the unlisted client id');
  } finally { srv.close(); }
});
