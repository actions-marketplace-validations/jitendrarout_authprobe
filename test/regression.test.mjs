import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync, mkdtempSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run, VERSION, endpointsFromList, endpointsFromOpenApi } from '../dist/index.js';
import { startFixture, sign } from '../fixtures/vulnerable-api.mjs';

const now = Math.floor(Date.now() / 1000);
const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const base = { rateLimitPerSec: 0, timeoutMs: 3000, includeMutating: false };

async function withServer(handler, fn) {
  const server = http.createServer((req, res) => { res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('x-frame-options', 'DENY'); res.setHeader('content-security-policy', "default-src 'none'"); handler(req, res); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try { return await fn(`http://127.0.0.1:${server.address().port}`); } finally { server.close(); }
}
const tok = () => sign({ sub: 'alice', scope: 'read', exp: now + 600 });
const runCli = (args, env) => new Promise((resolve) => {
  const p = spawn(process.execPath, [CLI, ...args], { env: { ...process.env, ...env } });
  let stdout = '', stderr = '';
  p.stdout.on('data', (d) => (stdout += d)); p.stderr.on('data', (d) => (stderr += d));
  p.on('close', (status) => resolve({ status, stdout, stderr }));
});
const failIds = (r) => r.results.filter((x) => x.status === 'FAIL').map((x) => x.scenarioId);

test('version is single-sourced from package.json', () => {
  assert.equal(VERSION, pkg.version);
});

test('REGRESSION: unknown sample id (404 for everyone) yields SKIP, not critical FAILs', async () => {
  await withServer((req, res) => { res.writeHead(404); res.end('{}'); }, async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('GET /api/users/{id}'), credentials: { valid: tok() } });
    assert.deepEqual(failIds(r), [], 'a route that does not exist must not produce findings');
    const authn = r.results.filter((x) => ['AUTH-001', 'AUTH-003', 'AUTH-004'].includes(x.scenarioId));
    assert.ok(authn.length > 0 && authn.every((x) => x.status === 'SKIP'));
  });
});

test('REGRESSION: baseline that is not 2xx (e.g. 422 validation) is an ERROR (auth layer not reached), never a false PASS', async () => {
  await withServer((req, res) => { res.writeHead(422); res.end('{}'); }, async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('GET /api/search'), credentials: { valid: tok() } });
    const t = r.results.filter((x) => x.scenarioId === 'AUTH-003');
    assert.ok(t.length === 1 && t[0].status === 'ERROR' && /invalid/.test(t[0].actual));
    assert.ok(r.results.filter((x) => x.scenarioId === 'AUTH-001').every((x) => x.status === 'ERROR'), '400/422 on a no-credential probe is an error, not a rejection');
  });
});

test('400 is an ERROR unless --accept-400; 2xx on an auth probe is a CRITICAL FAIL; body-carrying probes always send a body', async () => {
  const seen = [];
  const h = (req, res) => { let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => { seen.push({ m: req.method, ct: req.headers['content-type'], b }); res.writeHead(req.headers.authorization ? 200 : (b ? 400 : 200)); res.end('{}'); }); };
  await withServer(h, async (url) => {
    const cfg = { ...base, baseUrl: url, endpoints: endpointsFromList('POST /api/x'), credentials: { valid: tok() }, includeMutating: true, scenarios: ['AUTH-001'] };
    const r = await run(cfg);
    assert.ok(seen.every((x) => x.ct === 'application/json' && x.b === '{}'), 'default body {} for POST without a schema');
    assert.ok(r.results.some((x) => x.status === 'ERROR' && /before the auth layer/.test(x.actual)));
    const r2 = await run({ ...cfg, accept400: true });
    assert.ok(r2.results.some((x) => x.status === 'PASS'));
  });
  await withServer((req, res) => { res.writeHead(204); res.end(); }, async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('DELETE /api/y'), credentials: { valid: tok() }, includeMutating: true, scenarios: ['AUTH-001'] });
    const f = r.results.find((x) => x.scenarioId === 'AUTH-001' && x.status === 'FAIL');
    assert.equal(f.severity, 'critical');
  });
});

test('real bypass is still reported: unauthenticated 200 and 500-on-forged-token remain FAIL; other probes collapse on an open endpoint', async () => {
  await withServer((req, res) => {
    const a = req.headers.authorization;
    if (req.url.startsWith('/api/x')) { res.writeHead(200); return res.end('{"leak":true}'); }   // open endpoint: AUTH-001 bypass
    if (!a) { res.writeHead(401); return res.end('{}'); }
    if (a.includes('..')) { res.writeHead(200); return res.end('{}'); }
    res.writeHead(/^Bearer eyJ/.test(a) && a.split('.')[2] === '' ? 500 : 200); res.end('{}'); // alg:none crashes the server
  }, async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('GET /api/x\nGET /api/y'), credentials: { valid: tok() } });
    const failsOn = (ep) => r.results.filter((x) => x.status === 'FAIL' && x.endpoint === `GET ${ep}`).map((x) => x.scenarioId);
    assert.ok(failsOn('/api/x').includes('AUTH-001'));
    assert.ok(!failsOn('/api/x').includes('AUTH-003'), 'an open endpoint is reported once, not once per probe');
    assert.ok(r.results.some((x) => x.scenarioId === 'AUTH-003' && x.endpoint === 'GET /api/x' && x.status === 'SKIP' && /without any credentials/.test(x.actual)));
    assert.ok(failsOn('/api/y').includes('AUTH-003'), 'HTTP 500 on alg:none must stay a finding');
  });
});

test('AUTHZ-001 PASS case is actually exercised (admin token as valid, read token as low-priv)', async () => {
  const { server, port } = await startFixture(0);
  try {
    const spec = JSON.parse(readFileSync(new URL('../fixtures/openapi.json', import.meta.url), 'utf8'));
    const r = await run({
      ...base, baseUrl: `http://127.0.0.1:${port}`, endpoints: endpointsFromOpenApi(spec),
      credentials: { valid: sign({ sub: 'root', scope: 'admin', exp: now + 600 }), lowPrivilege: sign({ sub: 'u2', scope: 'read', exp: now + 600 }) },
    });
    const z = (ep) => r.results.find((x) => x.scenarioId === 'AUTHZ-001' && x.endpoint === `GET ${ep}`);
    assert.equal(z('/api/admin').status, 'PASS', 'correctly scoped endpoint must PASS, not be skipped');
    assert.equal(z('/api/admin-open').status, 'FAIL');
  } finally { server.close(); }
});

// ---- CLI exit-code semantics -------------------------------------------------------------
const cli = (args, env = {}) => spawnSync(process.execPath, [CLI, ...args, '--i-have-authorization', '--out', mkdtempSync(join(tmpdir(), 'ap-'))], { env: { ...process.env, ...env }, encoding: 'utf8' });

test('CLI: unreachable target is NOT a green build (exit 2), unless --allow-incomplete', async () => {
  const f = join(mkdtempSync(join(tmpdir(), 'ap-e-')), 'eps.txt');
  (await import('node:fs')).writeFileSync(f, 'GET /api/secure\n');
  const a = cli(['--base-url', 'http://127.0.0.1:1', '--endpoints', f, '--timeout', '500'], { T: tok() });
  assert.equal(a.status, 2, a.stderr);
  assert.match(a.stderr, /incomplete/);
  const b = cli(['--base-url', 'http://127.0.0.1:1', '--endpoints', f, '--timeout', '500', '--allow-incomplete']);
  assert.equal(b.status, 0);
  const c = cli(['--base-url', 'http://127.0.0.1:1', '--endpoints', f, '--timeout', '500', '--fail-on', 'never']);
  assert.equal(c.status, 0, '--fail-on never keeps the report-only mode');
});

test('CLI: invalid numeric flags are rejected instead of silently disabling throttling', async () => {
  const f = join(mkdtempSync(join(tmpdir(), 'ap-e-')), 'eps.txt');
  (await import('node:fs')).writeFileSync(f, 'GET /api/secure\n');
  for (const bad of [['--rate', 'abc'], ['--rate=-1'], ['--timeout', 'abc'], ['--timeout=0']]) {
    const r = cli(['--base-url', 'http://127.0.0.1:1', '--endpoints', f, ...bad]);
    assert.equal(r.status, 2, bad.join(' '));
    assert.match(r.stderr, /invalid --(rate|timeout)/);
  }
});

test('CLI: refuses without --i-have-authorization and for non-local hosts without --allow-host', () => {
  assert.equal(spawnSync(process.execPath, [CLI, '--base-url', 'http://127.0.0.1:1', '--endpoints', 'x'], { encoding: 'utf8' }).status, 2);
  const r = spawnSync(process.execPath, [CLI, '--base-url', 'https://api.example.com', '--endpoints', 'x', '--i-have-authorization'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--allow-host/);
});

test('CLI: findings still exit 1, and a clean complete run exits 0', async () => {
  const { server, port } = await startFixture(0);
  try {
    const fs = await import('node:fs');
    const dir = mkdtempSync(join(tmpdir(), 'ap-f-'));
    const bad = join(dir, 'bad.txt'); fs.writeFileSync(bad, 'GET /api/open\n');
    const good = join(dir, 'good.txt'); fs.writeFileSync(good, 'GET /api/secure\n');
    const env = { T: tok() };
    const url = `http://127.0.0.1:${port}`;
    const common = ['--token-env', 'T', '--rate', '0'];
    const out = (n) => ['--i-have-authorization', '--out', join(dir, n)];
    const rb = await runCli(['--base-url', url, '--endpoints', bad, ...common, ...out('o1')], env);
    assert.equal(rb.status, 1, rb.stdout + rb.stderr);
    const rg = await runCli(['--base-url', url, '--endpoints', good, '--core-only', ...common, ...out('o2')], env);
    assert.equal(rg.status, 0, rg.stdout + rg.stderr);
  } finally { server.close(); }
});
