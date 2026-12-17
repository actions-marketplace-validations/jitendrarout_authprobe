import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { endpointsFromOpenApi } from '../dist/openapi.js';
import { run } from '../dist/runner.js';

const here = dirname(fileURLToPath(import.meta.url));
const doc = {
  openapi: '3.0.0', info: { title: 't', version: '1' },
  components: { schemas: {
    Address: { type: 'object', required: ['zip'], properties: { zip: { type: 'string', minLength: 5 } } },
    Order: { type: 'object', required: ['sku', 'qty', 'email', 'addr', 'tags', 'kind'], properties: {
      sku: { type: 'string' }, qty: { type: 'integer', minimum: 2 }, email: { type: 'string', format: 'email' },
      addr: { $ref: '#/components/schemas/Address' }, tags: { type: 'array', items: { type: 'string' } },
      kind: { type: 'string', enum: ['retail', 'wholesale'] }, note: { type: 'string' }, id: { type: 'integer', readOnly: true },
      self: { $ref: '#/components/schemas/Order' } } } } },
  paths: {
    '/orders/{orderId}': { parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
      put: { requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Order' } } } } },
      get: {} },
    '/login': { post: { requestBody: { content: { 'application/x-www-form-urlencoded': { schema: { type: 'object', required: ['u'], properties: { u: { type: 'string', example: 'bob' } } } } } } } },
    '/ex': { post: { requestBody: { content: { 'application/json': { example: { hello: 'world' } } } } } },
  },
};
const swagger2 = { swagger: '2.0', paths: { '/p': { post: { consumes: ['application/json'], parameters: [{ in: 'body', name: 'b', schema: { type: 'object', required: ['n'], properties: { n: { type: 'integer' } } } }] } } } };
const find = (eps, m, p) => eps.find((e) => e.method === m && e.path === p);

test('bodies are generated from schemas: required only, enums, refs, formats, cycles, readOnly', () => {
  const e = find(endpointsFromOpenApi(doc), 'PUT', '/orders/{orderId}');
  assert.equal(e.requestPath, '/orders/00000000-0000-4000-8000-000000000001');
  assert.equal(e.requestBody.contentType, 'application/json');
  assert.deepEqual(JSON.parse(e.requestBody.data), { sku: 'string', qty: 2, email: 'authprobe@example.com', addr: { zip: 'string' }, tags: ['string'], kind: 'retail' });
});
test('examples win; form bodies are urlencoded; swagger2 body params work; GET has no body', () => {
  const eps = endpointsFromOpenApi(doc);
  assert.deepEqual(JSON.parse(find(eps, 'POST', '/ex').requestBody.data), { hello: 'world' });
  assert.equal(find(eps, 'POST', '/login').requestBody.data, 'u=bob');
  assert.equal(find(eps, 'GET', '/orders/{orderId}').requestBody, undefined);
  assert.deepEqual(JSON.parse(find(endpointsFromOpenApi(swagger2), 'POST', '/p').requestBody.data), { n: 1 });
});

test('runner sends the generated body and content-type on every probe of a body method', async () => {
  const seen = [];
  const srv = createServer((req, res) => { let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => { seen.push({ m: req.method, ct: req.headers['content-type'], b }); res.writeHead(req.headers.authorization === 'Bearer good' ? 200 : 401).end('{}'); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const ep = find(endpointsFromOpenApi(doc), 'POST', '/ex');
    await run({ baseUrl: `http://127.0.0.1:${srv.address().port}`, endpoints: [ep], credentials: { valid: 'good' }, rateLimitPerSec: 0, timeoutMs: 3000, includeMutating: true, scenarios: ['AUTH-001'] });
    assert.ok(seen.length >= 2);
    for (const s of seen.filter((x) => x.m === 'POST')) { assert.equal(s.ct, 'application/json'); assert.equal(s.b, '{"hello":"world"}'); }
  } finally { srv.close(); }
});

test('--bodies overrides the generated body (CLI)', async () => {
  const seen = [];
  const srv = createServer((req, res) => { let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => { seen.push(b); res.writeHead(401).end('{}'); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const d = mkdtempSync(join(tmpdir(), 'ap-b-'));
  writeFileSync(join(d, 'openapi.json'), JSON.stringify(doc)); writeFileSync(join(d, 'bodies.json'), JSON.stringify({ 'POST /ex': { custom: 1 } }));
  try {
    await new Promise((resolve) => { const p = spawn(process.execPath, [join(here, '../dist/cli.js'), '--base-url', `http://127.0.0.1:${srv.address().port}`, '--bodies', 'bodies.json', '--include-mutating', '--scenarios', 'AUTH-001', '--token-env', 'AP_T', '--rate', '0', '--out', d, '--allow-incomplete', '--i-have-authorization'], { cwd: d, env: { ...process.env, AP_T: 'x' } }); p.stdout.resume(); p.stderr.resume(); p.on('close', resolve); });
    assert.ok(seen.includes('{"custom":1}'), JSON.stringify(seen));
  } finally { srv.close(); }
});
