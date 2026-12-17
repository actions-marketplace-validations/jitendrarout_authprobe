import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mintHs256, unregisteredAppJwt, decodeJwt } from '../dist/jwt.js';
import { endpointsFromList } from '../dist/openapi.js';
import { run } from '../dist/runner.js';

const here = dirname(fileURLToPath(import.meta.url));
const SECRET = 'dev-secret';
const ALLOWED = new Set(['web-app']);
const verify = (t) => { const [h, p, s] = t.split('.'); const want = createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url'); return s === want ? decodeJwt(t).payload : null; };
const server = (enforceAllowList) => createServer((req, res) => {
  const t = (req.headers.authorization ?? '').replace(/^Bearer /, ''); const c = t && t.split('.').length === 3 ? verify(t) : null;
  if (!c) return res.writeHead(401).end('{}');
  if (enforceAllowList && !ALLOWED.has(c.client_id)) return res.writeHead(403).end('{}');
  res.writeHead(200).end('{}');
});
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
const base = { rateLimitPerSec: 0, timeoutMs: 3000, includeMutating: false, scenarios: ['AUTHZ-003', 'AUTHZ-004'] };

test('minted JWT verifies; unregistered-app JWT keeps user claims but swaps client identity', () => {
  const valid = mintHs256({ sub: 'alice', client_id: 'web-app' }, SECRET);
  assert.equal(verify(valid).sub, 'alice');
  const u = unregisteredAppJwt(decodeJwt(valid).payload, SECRET);
  assert.equal(verify(u).sub, 'alice'); assert.notEqual(verify(u).client_id, 'web-app');
});

for (const [name, enforce, expected] of [['allow-list enforced', true, 'PASS'], ['allow-list NOT enforced', false, 'FAIL']]) {
  test(`AUTHZ-003/004 with ${name}: ${expected}`, async () => {
    const srv = server(enforce); const port = await listen(srv);
    try {
      const valid = mintHs256({ sub: 'alice', client_id: 'web-app' }, SECRET);
      const creds = { valid, unlistedApp: mintHs256({ sub: 'bob', client_id: 'rogue-app' }, SECRET), unregisteredJwt: unregisteredAppJwt(decodeJwt(valid).payload, SECRET) };
      const r = await run({ ...base, baseUrl: `http://127.0.0.1:${port}`, endpoints: endpointsFromList('GET /api/x'), credentials: creds });
      const rs = r.results.filter((x) => /AUTHZ-00[34]/.test(x.scenarioId));
      assert.equal(rs.length, 2);
      for (const x of rs) { assert.equal(x.status, expected, JSON.stringify(x)); if (expected === 'FAIL') assert.equal(x.severity, 'critical'); }
    } finally { srv.close(); }
  });
}

test('without those credentials both scenarios SKIP with an explanation', async () => {
  const srv = server(true); const port = await listen(srv);
  try {
    const r = await run({ ...base, baseUrl: `http://127.0.0.1:${port}`, endpoints: endpointsFromList('GET /api/x'), credentials: { valid: mintHs256({ client_id: 'web-app' }, SECRET) } });
    assert.ok(r.results.every((x) => x.status === 'SKIP' && /no /.test(x.actual)));
  } finally { srv.close(); }
});

test('CLI: --jwt-secret-env mints the valid and unregistered tokens itself', async () => {
  const srv = server(false); const port = await listen(srv); const out = mkdtempSync(join(tmpdir(), 'ap-a-'));
  const eps = join(out, 'eps.txt'); (await import('node:fs')).writeFileSync(eps, 'GET /api/x\n');
  try {
    const code = await new Promise((resolve) => { const p = spawn(process.execPath, [join(here, '../dist/cli.js'), '--base-url', `http://127.0.0.1:${port}`, '--endpoints', eps, '--scenarios', 'AUTHZ-004', '--jwt-secret-env', 'AP_S', '--jwt-claims', '{"sub":"alice","client_id":"web-app"}', '--rate', '0', '--out', out, '--format', 'json', '--i-have-authorization'], { env: { ...process.env, AP_S: SECRET } }); p.stdout.resume(); p.stderr.resume(); p.on('close', resolve); });
    assert.equal(code, 1);
    const rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    assert.ok(rep.results.some((x) => x.scenarioId === 'AUTHZ-004' && x.status === 'FAIL'));
  } finally { srv.close(); }
});
