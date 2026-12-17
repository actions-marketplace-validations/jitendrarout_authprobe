import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));

// The live service serves /live and /shadow (a route missing from the spec); it never serves /stale (documented) or /dead (in code only).
const server = () => http.createServer((req, res) => {
  const ok = req.url === '/live' || req.url === '/shadow';
  const auth = req.headers.authorization;
  if (req.url === '/shadow') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{}'); } // open to everyone
  if (!ok) { res.writeHead(404); return res.end('{}'); }
  res.writeHead(auth === 'Bearer t0k' ? 200 : 401, { 'content-type': 'application/json' }); res.end('{}');
});

test('inventory: shadow endpoints, stale documentation and dead code are listed in the report, JSON and console', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ap-inv-')); mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'openapi.json'), JSON.stringify({ openapi: '3.0.0', info: { title: 't', version: '1' }, paths: { '/live': { get: { responses: { 200: { description: 'ok' } } } }, '/stale': { get: { responses: { 200: { description: 'ok' } } } } } }));
  writeFileSync(join(dir, 'src', 'routes.js'), "app.get('/live', h);\napp.get('/shadow', h);\napp.get('/dead', h);\n");
  const s = server(); await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const out = join(dir, 'out'); let stdout = '';
  try {
    await new Promise((res) => { const ch = spawn('node', [CLI, '--base-url', `http://127.0.0.1:${s.address().port}`, '--repo', dir, '--openapi', join(dir, 'openapi.json'), '--token-env', 'T', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--core-only', '--out', out, '--format', 'json,html'], { env: { ...process.env, T: 't0k' } }); ch.stdout.on('data', (d) => (stdout += d)); ch.on('close', res); });
    const rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    const inv = rep.coverage.inventory;
    assert.deepEqual(inv.servedUndocumented.map((x) => x.endpoint), ['GET /shadow']);
    assert.equal(inv.servedUndocumented[0].unauthenticatedStatus, 200, 'the shadow endpoint answers without credentials');
    assert.deepEqual(inv.documentedNotServed.map((x) => x.endpoint), ['GET /stale']);
    assert.deepEqual(inv.codeNotServed.map((x) => x.endpoint), ['GET /dead']);
    assert.ok(!JSON.stringify(inv).includes('GET /live'), 'a served, documented endpoint is in none of the lists');
    const html = readFileSync(join(out, 'report.html'), 'utf8');
    assert.match(html, /Endpoint inventory/);
    assert.match(html, /Served but undocumented \(1\)/);
    assert.match(html, /Documented but not served \(1\)/);
    assert.match(stdout, /Inventory \(live\): 1 documented but not served, 1 served but undocumented, 1 in code but not served/);
  } finally { s.close(); }
});

test('inventory: an app that answers 401 before it looks for the route is still told apart, using the valid-token baseline', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ap-inv2-'));
  writeFileSync(join(dir, 'openapi.json'), JSON.stringify({ openapi: '3.0.0', info: { title: 't', version: '1' }, paths: { '/live': { get: { responses: { 200: { description: 'ok' } } } }, '/gone': { get: { responses: { 200: { description: 'ok' } } } } } }));
  const s = http.createServer((req, res) => { // global auth middleware first, routing second
    if (req.headers.authorization !== 'Bearer t0k') { res.writeHead(401); return res.end('{}'); }
    res.writeHead(req.url === '/live' ? 200 : 404); res.end('{}');
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const out = join(dir, 'out');
  try {
    await new Promise((res) => { const ch = spawn('node', [CLI, '--base-url', `http://127.0.0.1:${s.address().port}`, '--no-code-scan', '--openapi', join(dir, 'openapi.json'), '--token-env', 'T', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--core-only', '--out', out, '--format', 'json'], { env: { ...process.env, T: 't0k' }, stdio: 'ignore' }); ch.on('close', res); });
    const inv = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')).coverage.inventory;
    assert.deepEqual(inv.documentedNotServed.map((x) => x.endpoint), ['GET /gone']);
  } finally { s.close(); }
});
