import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { run, endpointsFromList } from '../dist/index.js';
import { sign } from '../fixtures/vulnerable-api.mjs';

const now = Math.floor(Date.now() / 1000);
const tok = () => sign({ sub: 'alice', scope: 'read', exp: now + 600 });
const base = { rateLimitPerSec: 0, timeoutMs: 3000, includeMutating: true, modules: ['deep'] };
const body = (req) => new Promise((r) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => r(b)); });
const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };

// `bind` decides what the sign-up stores: everything sent (vulnerable) or an allow-list (safe). Both always echo only the username.
async function withServer(bind, fn) {
  const users = [];
  const s = http.createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/register') {
      const o = JSON.parse((await body(req)) || '{}');
      users.push(bind(o)); return json(res, 200, { status: 'success', username: o.username });
    }
    if (req.method === 'GET' && req.url === '/debug') return json(res, 200, { users });
    json(res, 404, {});
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  try { return await fn(`http://127.0.0.1:${s.address().port}`); } finally { s.close(); }
}
const eps = () => endpointsFromList('POST /register\nGET /debug').map((e) => ({
  ...e, public: true,
  ...(e.method === 'POST' ? { requestBody: { contentType: 'application/json', data: JSON.stringify({ username: 'u', password: 'p', email: 'u@x.io' }) } } : {}),
}));
const mass = (r) => r.results.filter((x) => x.scenarioId === 'MASS-002');

test('MASS-002: a stored privileged flag is found by read-back even though the response does not echo it', async () => {
  await withServer((o) => ({ ...o }), async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: eps(), credentials: { valid: tok() } });
    const f = mass(r).filter((x) => x.status === 'FAIL');
    assert.equal(f.length, 1, JSON.stringify(mass(r)));
    assert.match(f[0].actual, /stored/);
    assert.match(f[0].actual, /admin/);
  });
});
test('MASS-002: an allow-listed binding passes', async () => {
  await withServer((o) => ({ username: o.username, password: o.password, email: o.email, admin: false }), async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: eps(), credentials: { valid: tok() } });
    assert.ok(mass(r).some((x) => x.status === 'PASS'), JSON.stringify(mass(r)));
    assert.ok(!mass(r).some((x) => x.status === 'FAIL'));
  });
});
test('MASS-002: skipped without --include-mutating', async () => {
  await withServer((o) => ({ ...o }), async (url) => {
    const r = await run({ ...base, includeMutating: false, baseUrl: url, endpoints: eps(), credentials: { valid: tok() } });
    assert.ok(!mass(r).some((x) => x.status === 'FAIL'));
  });
});
