import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseRouteDump, templatePath, fromFastifyTree } from '../dist/discover/dumps.js';
import { endpointsFromList } from '../dist/index.js';

const fx = (f) => readFileSync(fileURLToPath(new URL(`./fixtures/route-dumps/${f}`, import.meta.url)), 'utf8');
const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));

// The fixtures are real output captured from fastify 4.29, fastify 5, express 4.22 + express-list-endpoints 7.1 and flask routes.
const FASTIFY = ['GET /healthz', 'POST /api/v1/patients', 'GET /api/v1/patients/{id}', 'PUT /api/v1/patients/{id}', 'PATCH /api/v1/patients/{id}', 'DELETE /api/v1/patients/{id}/roles/{roleId}', 'GET /api/v1/files/{path}'];

test('Fastify printRoutes(): prefixes are rebuilt, HEAD is dropped, params and wildcards become templates (v4 and v5)', () => {
  for (const f of ['fastify4-printroutes.txt', 'fastify5-printroutes.txt']) assert.deepEqual([...parseRouteDump(fx(f))].sort(), [...FASTIFY].sort(), f);
});

test('express-list-endpoints JSON: nested routers keep their prefix, app.all() becomes the five usual methods', () => {
  const l = parseRouteDump(fx('express-list-endpoints.json'));
  for (const x of ['GET /api/v1/admin/users', 'DELETE /api/v1/admin/users/{id}/roles/{roleId}', 'GET /api/v1/orders/{orderId}', 'PUT /api/v1/orders/{orderId}', 'POST /api/v1/orders', 'GET /healthz']) assert.ok(l.includes(x), x);
  assert.deepEqual(l.filter((x) => x.endsWith(' /ping')).sort(), ['DELETE /ping', 'GET /ping', 'PATCH /ping', 'POST /ping', 'PUT /ping']);
  assert.ok(!l.some((x) => /ACL|BIND|PROPFIND|M-SEARCH/.test(x)));
});

test('flask routes: methods column with spaces, converters (<int:pid>, <path:name>) become templates', () => {
  assert.deepEqual(parseRouteDump(fx('flask-routes.txt')).sort(), ['DELETE /api/v1/files/{name}', 'GET /api/v1/patients/{pid}', 'GET /healthz', 'GET /static/{filename}', 'POST /api/v1/patients', 'PUT /api/v1/patients/{pid}']);
});

test('plain lists are not mistaken for dumps; templates handle the common syntaxes', () => {
  assert.equal(parseRouteDump('GET /a\nPOST /b\n'), null);
  assert.equal(parseRouteDump('# comment\nGET /a'), null);
  assert.equal(parseRouteDump('[1,2,3]'), null);
  assert.equal(parseRouteDump('[{"path":1}]'), null);
  assert.equal(templatePath('/a/:id(\\d+)/b/:name?'), '/a/{id}/b/{name}');
  assert.equal(templatePath('/files/*'), '/files/{path}');
  assert.equal(templatePath('/f/<int:n>/<s>'), '/f/{n}/{s}');
  assert.deepEqual(fromFastifyTree('no tree here'), []);
  assert.deepEqual(endpointsFromList(fx('fastify4-printroutes.txt')).map((e) => `${e.method} ${e.path}`).sort(), [...FASTIFY].sort());
  assert.deepEqual(endpointsFromList('GET /x\n# c\n\nPOST /y').map((e) => `${e.method} ${e.path}`), ['GET /x', 'POST /y']);
});

test('a dump plus a spec gives an exact inventory: documented-but-not-registered and registered-but-undocumented', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ap-dump-'));
  // the spec documents the patient routes (with its own parameter names) and a /legacy route the app does not register; it misses /healthz and the rest
  writeFileSync(join(dir, 'openapi.json'), JSON.stringify({ openapi: '3.0.0', info: { title: 't', version: '1' }, paths: {
    '/api/v1/patients/{patientId}': { get: { responses: { 200: { description: 'ok' } } } },
    '/api/v1/patients': { post: { responses: { 200: { description: 'ok' } } } },
    '/api/v1/legacy': { get: { responses: { 200: { description: 'ok' } } } } } }));
  writeFileSync(join(dir, 'routes.txt'), fx('fastify4-printroutes.txt'));
  const s = http.createServer((req, res) => { res.writeHead(req.headers.authorization === 'Bearer tok-123456' ? 200 : 401, { 'content-type': 'application/json' }); res.end('{}'); });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const out = join(dir, 'out');
  try {
    await new Promise((res) => { const ch = spawn('node', [CLI, '--base-url', `http://127.0.0.1:${s.address().port}`, '--openapi', join(dir, 'openapi.json'), '--endpoints', join(dir, 'routes.txt'), '--token-env', 'T', '--rate', '0', '--i-have-authorization', '--core-only', '--fail-on', 'never', '--allow-incomplete', '--out', out], { env: { ...process.env, T: 'tok-123456' } }); ch.on('close', res); });
    const rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    const inv = rep.coverage.inventory;
    assert.deepEqual(inv.documentedNotServed.map((x) => x.endpoint), ['GET /api/v1/legacy']);
    assert.match(inv.documentedNotServed[0].note, /route table/);
    assert.ok(inv.documentedNotServed[0].statuses.length === 0, 'decided from the route table, not from a request');
    assert.deepEqual(rep.coverage.undocumented.map((x) => x.endpoint).sort(), ['DELETE /api/v1/patients/{id}/roles/{roleId}', 'GET /api/v1/files/{path}', 'GET /healthz', 'PATCH /api/v1/patients/{id}', 'PUT /api/v1/patients/{id}']);
    assert.match(readFileSync(join(out, 'report.html'), 'utf8'), /route table \(no source location\)/);
  } finally { s.close(); }
});
