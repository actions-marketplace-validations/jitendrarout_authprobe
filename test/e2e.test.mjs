import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run, endpointsFromOpenApi, endpointsFromOwned, toSarif, toJunit, toHtml } from '../dist/index.js';
import { startFixture, sign } from '../fixtures/vulnerable-api.mjs';

const now = Math.floor(Date.now() / 1000);
const spec = JSON.parse(readFileSync(new URL('../fixtures/openapi.json', import.meta.url), 'utf8'));

async function scan(extra = {}) {
  const { server, port } = await startFixture(0);
  try {
    return await run({
      baseUrl: `http://127.0.0.1:${port}`,
      endpoints: endpointsFromOpenApi(spec),
      credentials: {
        valid: sign({ sub: 'u1', scope: 'read', exp: now + 600 }),
        lowPrivilege: sign({ sub: 'u2', scope: 'read', exp: now + 600 }),
        expired: sign({ sub: 'u1', scope: 'read', exp: now - 600 }),
      },
      rateLimitPerSec: 0, timeoutMs: 5000, includeMutating: false, ...extra,
    });
  } finally { server.close(); }
}

const failed = (r, ep) => new Set(r.results.filter((x) => x.status === 'FAIL' && x.endpoint === `GET ${ep}`).map((x) => x.scenarioId));

test('detects intentional flaws and clears secure endpoints', async () => {
  const r = await scan();
  assert.deepEqual([...failed(r, '/api/secure')], [], 'secure endpoint must have no findings');
  assert.deepEqual([...failed(r, '/api/admin')], [], 'correctly scoped endpoint must have no findings');
  assert.ok(failed(r, '/api/open').has('AUTH-001'));
  assert.ok(failed(r, '/api/alg-none').has('AUTH-003'));
  const nosig = failed(r, '/api/no-sig-check');
  for (const id of ['AUTH-004', 'AUTH-005', 'AUTH-006']) assert.ok(nosig.has(id), id);
  assert.ok(failed(r, '/api/query-token').has('AUTH-008'));
  assert.ok(failed(r, '/api/slash-bypass').has('AUTH-010'));
});

test('new checks: leaky errors and permissive CORS are found, secure endpoint is clean', async () => {
  const r = await scan();
  assert.ok(failed(r, '/api/leaky').has('AUTH-013'));
  assert.ok(failed(r, '/api/cors-open').has('AUTH-014'));
  assert.ok(!failed(r, '/api/secure').has('AUTH-013'));
  assert.ok(!failed(r, '/api/secure').has('AUTH-014'));
  assert.ok(!failed(r, '/api/secure').has('AUTH-012'));
});

test('privilege check: admin endpoint passes, admin-open fails AUTHZ-001', async () => {
  const r = await scan();
  assert.ok(failed(r, '/api/admin-open').has('AUTHZ-001'));
  assert.ok(!failed(r, '/api/admin').has('AUTHZ-001'));
});

test('summary reconciles and safety defaults hold', async () => {
  const r = await scan();
  const s = r.summary;
  assert.equal(s.pass + s.fail + s.skip + s.error, s.total);
  assert.equal(s.error, 0);
  const post = r.results.filter((x) => x.endpoint === 'POST /api/items');
  assert.ok(post.length > 0 && post.every((x) => x.status === 'SKIP'), 'mutating endpoints skipped by default');
  const pub = r.results.filter((x) => x.endpoint === 'GET /health');
  assert.ok(pub.every((x) => x.status === 'SKIP'), 'public endpoints skipped');
});

test('tokens never appear in any report', async () => {
  const r = await scan();
  const blob = JSON.stringify(r) + toSarif(r) + toJunit(r) + toHtml(r);
  assert.ok(!blob.includes('eyJ'), 'no JWT material in reports');
});

test('SARIF and JUnit are well-formed', async () => {
  const r = await scan();
  const sarif = JSON.parse(toSarif(r));
  assert.equal(sarif.version, '2.1.0');
  assert.ok(sarif.runs[0].results.length > 0);
  assert.match(toJunit(r), /<testsuite name="authprobe" tests="\d+"/);
});

test('missing credentials produce SKIP, not FAIL', async () => {
  const r = await scan({ credentials: {} });
  const tokenScenarios = r.results.filter((x) => ['AUTH-003', 'AUTH-004', 'AUTHZ-001'].includes(x.scenarioId));
  assert.ok(tokenScenarios.every((x) => x.status === 'SKIP'));
});

test('BOLA/IDOR: other user reading an owned resource is flagged, enforced endpoint is clean', async () => {
  const owned = endpointsFromOwned('GET /api/orders/1\nGET /api/my-orders/1');
  const r = await scan({
    endpoints: owned,
    credentials: { valid: sign({ sub: 'alice', scope: 'read', exp: now + 600 }), otherUser: sign({ sub: 'bob', scope: 'read', exp: now + 600 }) },
  });
  assert.ok(failed(r, '/api/orders/1').has('AUTHZ-002'));
  assert.ok(!failed(r, '/api/my-orders/1').has('AUTHZ-002'));
});

test('AUTHZ-002 is skipped for non-owned endpoints and when no second token is given', async () => {
  const r = await scan();
  assert.ok(r.results.filter((x) => x.scenarioId === 'AUTHZ-002').every((x) => x.status === 'SKIP'));
});
