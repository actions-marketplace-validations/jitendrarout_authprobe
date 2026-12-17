import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { generateKeyPairSync, createPublicKey } from 'node:crypto';
import { run, endpointsFromList, endpointsFromOtherOwned } from '../dist/index.js';
import { pemFromJwks } from '../dist/jwks.js';
import { sign } from '../fixtures/vulnerable-api.mjs';

const now = Math.floor(Date.now() / 1000);
const tok = () => sign({ sub: 'alice', scope: 'read', exp: now + 600 });
const base = { rateLimitPerSec: 0, timeoutMs: 3000, includeMutating: false };
const j = (res, code, obj, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...h }); res.end(JSON.stringify(obj)); };
async function serve(handler, fn) {
  const s = http.createServer(handler); await new Promise((r) => s.listen(0, '127.0.0.1', r));
  try { return await fn(`http://127.0.0.1:${s.address().port}`); } finally { s.close(); }
}
const body = (req) => new Promise((r) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => r(b)); });
const failed = (r) => new Set(r.results.filter((x) => x.status === 'FAIL').map((x) => x.scenarioId));
const gql = (e) => ({ ...e, graphql: true });

// A GraphQL server that executes everything for everyone, answers 200 and suggests field names.
async function openGql(req, res) {
  const b = await body(req); let q = '';
  try { const p = JSON.parse(b || '{}'); q = Array.isArray(p) ? p.map((x) => x.query).join(' ') : p.query ?? ''; } catch { /* ignore */ }
  if (req.method === 'GET') q = new URL(req.url, 'http://x').searchParams.get('query') ?? '';
  if (/__typenam\b/.test(q)) return j(res, 200, { errors: [{ message: 'Cannot query field "__typenam". Did you mean "__typename"?' }] });
  const one = { data: { ...(q.includes('__schema') ? { __schema: { queryType: { name: 'Query' } } } : { __typename: 'Query' }) } };
  return j(res, 200, /\[/.test(b) && b.trim().startsWith('[') ? [one, one] : one);
}
// A hardened server: HTTP 200 with an errors array for unauthenticated callers, introspection off.
async function hardenedGql(req, res) {
  await body(req);
  const auth = req.headers.authorization;
  if (!auth || auth === 'Bearer authprobe.invalid.token') return j(res, 200, { errors: [{ message: 'Unauthorized' }], data: null });
  return j(res, 200, { errors: [{ message: 'introspection disabled' }] });
}

test('graphql: an open server fails GQL-001/002/003/004/005', async () => {
  await serve(openGql, async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('POST /graphql').map(gql), credentials: { valid: tok() }, modules: ['graphql'] });
    const f = failed(r);
    for (const id of ['GQL-001', 'GQL-002', 'GQL-003', 'GQL-004', 'GQL-005']) assert.ok(f.has(id), `${id} should fail; failed: ${[...f]}`);
  });
});
test('graphql: errors-in-body with HTTP 200 counts as rejected; hardened server passes', async () => {
  await serve(hardenedGql, async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('POST /graphql').map(gql), credentials: { valid: tok() }, modules: ['graphql'] });
    const f = failed(r);
    for (const id of ['GQL-001', 'GQL-002', 'GQL-003', 'GQL-004', 'GQL-005']) assert.ok(!f.has(id), `${id} must pass on a hardened server: ${r.results.filter((x) => x.scenarioId === id).map((x) => x.status + ' ' + x.actual).join(' | ')}`);
    assert.ok(r.results.some((x) => x.scenarioId === 'GQL-001' && x.status === 'PASS'));
  });
});
test('graphql: scenarios apply only to GraphQL endpoints and only when the module is on', async () => {
  await serve(hardenedGql, async (url) => {
    const eps = endpointsFromList('POST /graphql\nGET /api/items');
    const r = await run({ ...base, baseUrl: url, endpoints: eps, credentials: { valid: tok() }, modules: ['graphql'] });
    assert.ok(!r.results.some((x) => x.scenarioId.startsWith('GQL') && x.endpoint === 'GET /api/items'));
    assert.ok(r.results.some((x) => x.scenarioId.startsWith('GQL') && x.endpoint === 'POST /graphql'));
    const off = await run({ ...base, baseUrl: url, endpoints: eps, credentials: { valid: tok() } });
    assert.ok(!off.scenarios.some((s) => s.id.startsWith('GQL')));
  });
});

test('bola: reverse direction fails when the primary user can read the other user\'s resource', async () => {
  const mk = (leaky) => (req, res) => {
    const a = req.headers.authorization;
    if (req.url === '/api/docs/b-1') return a === 'Bearer owner-b' || leaky ? j(res, 200, { id: 'b-1' }) : j(res, 403, {});
    return j(res, 401, {});
  };
  for (const leaky of [true, false]) {
    await serve(mk(leaky), async (url) => {
      const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromOtherOwned('GET /api/docs/b-1'), credentials: { valid: tok(), otherUser: 'owner-b' }, scenarios: ['AUTHZ-007'] });
      const rows = r.results.filter((x) => x.scenarioId === 'AUTHZ-007');
      assert.equal(rows.some((x) => x.status === 'FAIL'), leaky, rows.map((x) => x.status + ' ' + x.actual).join(' | '));
    });
  }
});
test('bola: reverse check is skipped (not failed) when the owner cannot use the resource', async () => {
  await serve((req, res) => j(res, 404, {}), async (url) => {
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromOtherOwned('GET /api/docs/none'), credentials: { valid: tok(), otherUser: 'owner-b' }, scenarios: ['AUTHZ-007'] });
    assert.ok(!r.results.some((x) => x.scenarioId === 'AUTHZ-007' && x.status === 'FAIL'));
  });
});

test('jwks: RSA and EC keys convert to PEM, kid selects the key, encryption keys are ignored', () => {
  const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }); const ec = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const doc = JSON.stringify({ keys: [{ ...ec.publicKey.export({ format: 'jwk' }), kid: 'ec1', use: 'enc' }, { ...rsa.publicKey.export({ format: 'jwk' }), kid: 'r1', use: 'sig' }, { ...ec.publicKey.export({ format: 'jwk' }), kid: 'e1' }] });
  const a = pemFromJwks(doc, 'r1'); assert.equal(a.kid, 'r1'); assert.equal(a.pem, rsa.publicKey.export({ type: 'spki', format: 'pem' }));
  const b = pemFromJwks(doc, 'e1'); assert.equal(b.kty, 'EC');
  assert.equal(pemFromJwks(doc, 'unknown').kid, 'r1');
  assert.throws(() => pemFromJwks('{"keys":[]}'), /no RSA or EC/);
  assert.throws(() => pemFromJwks('nope'), /not valid JSON/);
});

test('cli: --jwks-file with no usable key is rejected with exit 2', async () => {
  const { spawnSync } = await import('node:child_process'); const { writeFileSync } = await import('node:fs');
  writeFileSync('/tmp/empty-jwks.json', '{"keys":[]}');
  const r = spawnSync('node', [fileURLToPath(new URL('../dist/cli.js', import.meta.url)), '--base-url', 'http://127.0.0.1:9', '--i-have-authorization', '--endpoints', '/dev/null', '--jwks-file', '/tmp/empty-jwks.json'], { encoding: 'utf8', env: { ...process.env, AUTHPROBE_TOKEN: tok() } });
  assert.equal(r.status, 2); assert.match(r.stderr + r.stdout, /JWKS|endpoint/i);
});

test('cli: a default run includes the deep, GraphQL, verb-fuzz and CORS modules; --core-only drops them', async () => {
  const { spawn } = await import('node:child_process'); const { mkdtempSync, writeFileSync, readFileSync } = await import('node:fs'); const { tmpdir } = await import('node:os'); const { join } = await import('node:path');
  await serve(hardenedGql, async (url) => {
    const dir = mkdtempSync(join(tmpdir(), 'ap-def-')); const eps = join(dir, 'e.txt'); writeFileSync(eps, 'GET /api/items\n');
    const go = async (extra, name) => { await new Promise((res) => { const ch = spawn('node', [fileURLToPath(new URL('../dist/cli.js', import.meta.url)), '--base-url', url, '--endpoints', eps, '--token-env', 'T', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--format', 'json', '--out', join(dir, name), ...extra], { env: { ...process.env, T: tok() }, stdio: 'ignore' }); ch.on('close', res); }); return JSON.parse(readFileSync(join(dir, name, 'report.json'), 'utf8')).scenarios.map((s) => s.id); };
    const d = await go([], 'a'); for (const id of ['PATH-001', 'RATE-001', 'GQL-001']) assert.ok(d.includes(id), `${id} missing from default run`);
    const c = await go(['--core-only'], 'b'); assert.ok(!c.includes('PATH-001') && !c.includes('GQL-001'));
    const n = await go(['--no-deep'], 'c'); assert.ok(!n.includes('PATH-001') && n.includes('GQL-001'));
  });
});

test('weak signing secret is detected; open endpoint body secrets are reported; spec-implied public', async () => {
  const { createHmac } = await import('node:crypto');
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const verify = (t) => { const [h, p, sg] = t.split('.'); return sg === createHmac('sha256', 'random').update(`${h}.${p}`).digest('base64url'); };
  await serve((req, res) => {
    const a = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    if (req.url === '/open') return j(res, 200, { users: [{ username: 'u', password: 'pass1' }] });
    return a && verify(a) ? j(res, 200, { ok: 1 }) : j(res, 401, {});
  }, async (url) => {
    const h = b({ alg: 'HS256', typ: 'JWT' }); const p = b({ sub: 'a', exp: now + 600 });
    const valid = `${h}.${p}.${createHmac('sha256', 'random').update(`${h}.${p}`).digest('base64url')}`;
    const r = await run({ ...base, baseUrl: url, endpoints: endpointsFromList('GET /secure\nGET /open'), credentials: { valid }, scenarios: ['AUTH-001', 'AUTH-006', 'LEAK-002'] });
    const f = r.results.filter((x) => x.status === 'FAIL');
    assert.ok(f.some((x) => x.scenarioId === 'AUTH-006' && x.endpoint === 'GET /secure' && /"random"/.test(x.actual + x.evidence?.note)), JSON.stringify(f.map((x) => x.scenarioId + x.endpoint)));
    assert.ok(f.some((x) => x.scenarioId === 'AUTH-001' && x.endpoint === 'GET /open'));
    assert.ok(r.leaks?.some((l) => l.endpoint === 'GET /open' && l.category === 'secret'), 'password in the 200 body of an open endpoint must be reported');
    assert.ok(!JSON.stringify(r).includes('pass1'), 'password must be masked');
  });
  const doc = { openapi: '3.0.0', components: { securitySchemes: { b: { type: 'http', scheme: 'bearer' } } }, paths: { '/a': { get: {} }, '/b': { get: { security: [{ b: [] }] } } } };
  const eps = (await import('../dist/index.js')).endpointsFromOpenApi(doc);
  assert.equal(eps.find((e) => e.path === '/a').public, true); assert.equal(eps.find((e) => e.path === '/b').public, false);
  const bare = (await import('../dist/index.js')).endpointsFromOpenApi({ openapi: '3.0.0', paths: { '/a': { get: {} } } });
  assert.equal(bare[0].public, false, 'a spec without security schemes says nothing about security');
});

test('ownership probes: a 400 is an ERROR, not a pass; data-reset endpoints are tested last', async () => {
  const seen = [];
  await serve((req, res) => { seen.push(req.url); if (req.method === 'PUT') return j(res, 400, { error: 'bad body' }); return j(res, 200, {}); }, async (url) => {
    const eps = [...endpointsFromList('GET /createdb\nGET /api/x'), ...endpointsFromOtherOwned('PUT /api/docs/b-1')];
    const r = await run({ ...base, baseUrl: url, endpoints: eps, includeMutating: true, credentials: { valid: tok(), otherUser: 'owner-b' }, scenarios: ['AUTHZ-007'] });
    const row = r.results.find((x) => x.scenarioId === 'AUTHZ-007' && x.endpoint === 'PUT /api/docs/b-1' && /primary/.test(x.actual + (x.evidence?.note ?? '')));
    assert.ok(!r.results.some((x) => x.scenarioId === 'AUTHZ-007' && x.status === 'PASS' && /primary user/.test(x.actual)), JSON.stringify(row));
    assert.ok(r.results.some((x) => x.scenarioId === 'AUTHZ-007' && x.status === 'ERROR'));
  });
  await serve((req, res) => { seen.push(req.url); j(res, 200, {}); }, async (url) => {
    seen.length = 0;
    await run({ ...base, baseUrl: url, endpoints: endpointsFromList('GET /createdb\nGET /api/x\nGET /api/y'), credentials: { valid: tok() }, scenarios: ['AUTH-001'] });
    assert.ok(seen.findIndex((u) => u === '/createdb') > seen.findLastIndex((u) => u === '/api/y'), seen.join(' '));
  });
});
