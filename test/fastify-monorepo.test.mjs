import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { endpointsFromOpenApi } from '../dist/openapi.js';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const schemes = { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } } };
const op = (extra = {}) => ({ responses: { 200: { description: 'ok' } }, ...extra });

test('spec with security schemes but no per-operation security (auth applied by a hook): nothing is implied public', () => {
  const doc = { openapi: '3.0.0', components: schemes, paths: { '/api/v1/patients': { get: op() }, '/admin/v1/users': { get: op() }, '/healthz': { get: op({ security: [] }) } } };
  const eps = endpointsFromOpenApi(doc);
  assert.equal(eps.find((e) => e.path === '/api/v1/patients').public, false);
  assert.equal(eps.find((e) => e.path === '/admin/v1/users').public, false);
  assert.equal(eps.find((e) => e.path === '/healthz').public, true, 'explicit security: [] stays public');
});
test('mixed spec: an operation without security is still implied public when others declare it', () => {
  const doc = { openapi: '3.0.0', components: schemes, paths: { '/me': { get: op({ security: [{ bearerAuth: [] }] }) }, '/open': { get: op() } } };
  const eps = endpointsFromOpenApi(doc);
  assert.equal(eps.find((e) => e.path === '/open').public, true);
  assert.equal(eps.find((e) => e.path === '/me').public, false);
});
test('Fastify: a pasted authprobe.mjs is not scanned, and FastifyRequest is not taken as the body model; Body generic is', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ap-fy-'));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'authprobe.mjs'), "app.get('/{n}', h); app.post('/{n}', h);\n");
  writeFileSync(join(dir, 'src', 'server.ts'), "export interface FastifyRequest { user?: unknown }\n");
  writeFileSync(join(dir, 'src', 'dto.ts'), "export interface CreateThing { name: string; code: string }\n");
  writeFileSync(join(dir, 'src', 'routes.ts'), "import { FastifyInstance, FastifyRequest } from 'fastify';\nexport async function r(app: FastifyInstance) {\n  app.get('/things', async (req: FastifyRequest) => ({}));\n  app.post<{ Body: CreateThing }>('/things', async (req: FastifyRequest) => ({}));\n}\n");
  const out = spawnSync('node', [CLI, '--list', '--repo', dir], { encoding: 'utf8' }).stdout;
  assert.ok(!/\/\{n\}/.test(out), out);
  assert.ok(!/FastifyRequest/.test(out), out);
  assert.match(out, /POST\s+\/things.*body/);
});

import http from 'node:http';
import { run, endpointsFromList } from '../dist/index.js';
test('session-cookie mode: the credential travels as a cookie, credential-less probes send nothing, so an open endpoint is still caught', async () => {
  const seen = [];
  const s = http.createServer((req, res) => {
    seen.push({ url: req.url, cookie: req.headers.cookie, auth: req.headers.authorization });
    const ok = req.url.startsWith('/open') || (req.headers.cookie ?? '').split(/;\s*/).includes('sid=goodsession');
    res.writeHead(ok ? 200 : 401, { 'content-type': 'application/json' }); res.end('{}');
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  try {
    const r = await run({ baseUrl: `http://127.0.0.1:${s.address().port}`, rateLimitPerSec: 0, timeoutMs: 3000, includeMutating: false, sessionCookie: 'sid', endpoints: endpointsFromList('GET /secure\nGET /open'), credentials: { valid: 'goodsession' }, modules: [] });
    const f = (id, ep) => r.results.find((x) => x.scenarioId === id && x.endpoint === ep);
    assert.equal(f('AUTH-001', 'GET /secure').status, 'PASS');
    assert.equal(f('AUTH-001', 'GET /open').status, 'FAIL');
    assert.ok(seen.some((x) => x.cookie === 'sid=goodsession'), 'valid session sent as a cookie');
    assert.ok(!seen.some((x) => x.auth && /^Bearer goodsession/i.test(x.auth)), 'never as a bearer header');
  } finally { s.close(); }
});
