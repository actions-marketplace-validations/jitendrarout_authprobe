// Regressions found by running authprobe against a roles-enabled VAmPI lab (0.8.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
async function cli(args, env = {}) {
  let stdout = '', stderr = '';
  const code = await new Promise((res) => { const ch = spawn('node', [CLI, ...args], { env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (stdout += d)); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', res); });
  return { code, stdout, stderr };
}
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', r));

test('role matrix: DELETE is probed last, so it cannot remove the account a later role row depends on', async () => {
  const T = { admin: 'adm-token-aaaaaaaa', staff: 'stf-token-bbbbbbbb' };
  const alive = new Set(Object.keys(T));
  const s = http.createServer((req, res) => {
    const who = Object.keys(T).find((k) => req.headers.authorization === `Bearer ${T[k]}`);
    const send = (c) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end('{}'); };
    if (!who || !alive.has(who)) return send(401);
    if (req.method === 'DELETE') { alive.delete(who); return send(200); }   // deletes the caller's own account
    send(req.url === '/me' ? 200 : 404);
  });
  await listen(s);
  const dir = mkdtempSync(join(tmpdir(), 'ap-lab1-'));
  writeFileSync(join(dir, 'eps.txt'), 'DELETE /users/{id}\nGET /me\n');   // DELETE listed first on purpose
  writeFileSync(join(dir, 'roles.json'), JSON.stringify({ roles: { admin: { tokenEnv: 'T_A', allow: ['*'] }, staff: { tokenEnv: 'T_S', allow: ['*'] } } }));
  try {
    const out = join(dir, 'out');
    await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--roles', join(dir, 'roles.json'), '--rate', '0', '--i-have-authorization', '--core-only', '--include-mutating', '--scenarios', 'ROLE-001', '--fail-on', 'never', '--out', out], { T_A: T.admin, T_S: T.staff });
    const m = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')).roleMatrix;
    assert.equal(m.rows[0].endpoint, 'GET /me', 'reads first');
    assert.equal(m.rows[m.rows.length - 1].endpoint, 'DELETE /users/{id}', 'DELETE last');
    for (const role of ['admin', 'staff']) assert.equal(m.rows[0].cells[role].observed, 'allow', `${role} still has a working token when GET /me is probed`);
  } finally { s.close(); }
});

test('role matrix: a token that stops working after it worked produces a warning', async () => {
  const T = { admin: 'adm-token-aaaaaaaa', staff: 'stf-token-bbbbbbbb' };
  let calls = 0;
  const s = http.createServer((req, res) => {
    const who = Object.keys(T).find((k) => req.headers.authorization === `Bearer ${T[k]}`);
    const send = (c) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end('{}'); };
    if (!who) return send(401);
    if (who === 'staff' && ++calls > 1) return send(401);   // staff's session dies after the first request
    send(200);
  });
  await listen(s);
  const dir = mkdtempSync(join(tmpdir(), 'ap-lab2-'));
  writeFileSync(join(dir, 'eps.txt'), 'GET /a\nGET /b\nGET /c\n');
  writeFileSync(join(dir, 'roles.json'), JSON.stringify({ roles: { admin: { tokenEnv: 'T_A', allow: ['*'] }, staff: { tokenEnv: 'T_S', allow: ['*'] } } }));
  try {
    const out = join(dir, 'out');
    await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--roles', join(dir, 'roles.json'), '--rate', '0', '--i-have-authorization', '--core-only', '--scenarios', 'ROLE-001', '--fail-on', 'never', '--out', out], { T_A: T.admin, T_S: T.staff });
    const w = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')).roleMatrix.warnings;
    assert.ok(w.some((x) => /role "staff": 2 request\(s\) were answered 401 where its policy allows access, after its token had already worked/.test(x)), JSON.stringify(w));
  } finally { s.close(); }
});

test('inventory: a parameterised route that is in the framework route table is served even when the sample id answers 404', async () => {
  const s = http.createServer((req, res) => { res.writeHead(req.headers.authorization ? 404 : 401, { 'content-type': 'application/json' }); res.end('{}'); });
  await listen(s);
  const dir = mkdtempSync(join(tmpdir(), 'ap-lab3-'));
  writeFileSync(join(dir, 'routes.txt'), 'Endpoint  Methods  Rule\n--------  -------  ---------------\nbooks     GET      /books/<title>\n');
  writeFileSync(join(dir, 'spec.json'), JSON.stringify({ openapi: '3.0.0', info: { title: 't', version: '1' }, paths: { '/books/{title}': { get: { security: [{ b: [] }], parameters: [{ name: 'title', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'ok' } } } } }, components: { securitySchemes: { b: { type: 'http', scheme: 'bearer' } } } }));
  try {
    const out = join(dir, 'out');
    await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--repo', dir, '--openapi', join(dir, 'spec.json'), '--endpoints', join(dir, 'routes.txt'), '--token-env', 'T', '--rate', '0', '--i-have-authorization', '--core-only', '--fail-on', 'never', '--out', out], { T: 'valid-token-1234567890' });
    const rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    assert.equal(rep.coverage.inventory.documentedNotServed.length, 0, JSON.stringify(rep.coverage.inventory.documentedNotServed));
  } finally { s.close(); }
});

test('AUTH-021: a 404 on the valid-token probe is inconclusive (the sample resource was consumed), not "token rejected"', async () => {
  const TOKEN = 'valid-token-abcdefghij';
  let deleted = false;
  const s = http.createServer((req, res) => {
    const send = (c) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end('{}'); };
    if (!/^Bearer /i.test(req.headers.authorization || '') || !(req.headers.authorization || '').endsWith(TOKEN)) return send(401);
    if (deleted) return send(404);
    if (req.method === 'DELETE') { deleted = true; return send(200); }   // the first DELETE consumes the resource
    send(200);
  });
  await listen(s);
  const dir = mkdtempSync(join(tmpdir(), 'ap-lab4-'));
  writeFileSync(join(dir, 'eps.txt'), 'DELETE /items/1\n');
  try {
    const out = join(dir, 'out');
    await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--rate', '0', '--i-have-authorization', '--core-only', '--include-mutating', '--scenarios', 'AUTH-021', '--fail-on', 'never', '--out', out], { T: TOKEN });
    const rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    const lower = rep.results.filter((x) => x.scenarioId === 'AUTH-021' && x.status !== 'PASS');
    assert.ok(!lower.some((x) => x.status === 'FAIL'), JSON.stringify(lower));
    assert.ok(lower.some((x) => x.status === 'ERROR' && /no longer exists/.test(x.actual)), JSON.stringify(lower));
  } finally { s.close(); }
});

test('HTML report: header counts and finding cards use the severity of each result, not only the check default', async () => {
  const { toHtml } = await import('../dist/report/formats.js');
  const meta = { id: 'X-1', title: 'T', severity: 'high', description: 'd', cwe: [], owasp: [], references: [], remediation: 'r' };
  const r = { tool: { name: 'authprobe', version: 't' }, startedAt: '2026-01-01T00:00:00Z', finishedAt: '2026-01-01T00:00:01Z', target: 'http://x', summary: { total: 2, pass: 0, fail: 2, skip: 0, error: 0 }, scenarios: [meta],
    results: [{ scenarioId: 'X-1', endpoint: 'GET /a', status: 'FAIL', severity: 'critical', expected: 'e', actual: 'a' }, { scenarioId: 'X-1', endpoint: 'GET /b', status: 'FAIL', severity: 'high', expected: 'e', actual: 'a' }] };
  const html = toHtml(r);
  assert.match(html, /including 1 critical and 1 high severity result/);
  assert.match(html, /<article class="finding critical">/);
});
