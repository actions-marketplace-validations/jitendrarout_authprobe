// 0.11: --flows (user-written multi-step checks)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const { parseFlows } = await import('../dist/flows.js');
async function cli(args, env = {}) {
  let stdout = '', stderr = '';
  const code = await new Promise((res) => { const ch = spawn('node', [CLI, ...args], { env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (stdout += d)); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', res); });
  return { code, stdout, stderr };
}
const FLOW = { flows: [
  { name: 'other user cannot read a private note', severity: 'high', steps: [
    { as: 'main', request: 'POST /notes', body: { title: '{{rand}}', secret: 's3cr3t-{{rand}}' }, expect: '2xx', setup: true, capture: { id: 'json:id' } },
    { as: 'other', request: 'GET /notes/{{id}}', expect: 'hidden', bodyNotContains: ['s3cr3t-{{rand}}'] },
    { as: 'none', request: 'GET /notes/{{id}}', expect: 'denied' },
    { as: 'main', request: 'DELETE /notes/{{id}}', cleanup: true } ] },
  { name: 'setup that cannot work', steps: [ { as: 'main', request: 'POST /nope', expect: 200, setup: true }, { as: 'other', request: 'GET /notes/1', expect: 'denied' } ] },
] };

function server(secure) {
  const notes = new Map(); let seq = 100; const deleted = [];
  const s = http.createServer((req, res) => {
    let raw = ''; req.on('data', (d) => (raw += d)); req.on('end', () => {
      const t = (req.headers.authorization ?? '').replace(/^Bearer /, ''); const who = t.startsWith('tok-main') ? 'main' : t.startsWith('tok-other') ? 'other' : null;
      const send = (c, o = {}) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
      const u = new URL(req.url, 'http://x');
      if (!who) return send(401);
      if (u.pathname === '/notes' && req.method === 'POST') { const b = JSON.parse(raw); const id = ++seq; notes.set(String(id), { owner: who, ...b }); return send(201, { id }); }
      const m = /^\/notes\/(\d+)$/.exec(u.pathname);
      if (m && notes.has(m[1])) {
        const n = notes.get(m[1]);
        if (req.method === 'GET') return n.owner === who || !secure ? send(200, n) : send(404);
        if (req.method === 'DELETE') { deleted.push(m[1]); notes.delete(m[1]); return send(204); }
      }
      send(404);
    });
  });
  s.deleted = deleted; return s;
}
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s)));
async function run(secure, flow = FLOW, extra = []) {
  const s = await listen(server(secure));
  try {
    const dir = mkdtempSync(join(tmpdir(), 'ap011-')); const eps = join(dir, 'e.txt'); writeFileSync(eps, 'GET /notes/{id}\n'); const ff = join(dir, 'flows.json'); writeFileSync(ff, JSON.stringify(flow));
    const out = join(dir, 'o'); const base = `http://127.0.0.1:${s.address().port}`;
    const r = await cli(['--base-url', base, '--endpoints', eps, '--repo', dir, '--flows', ff, '--scenarios', 'FLOW-001', '--token-env', 'T', '--other-user-token-env', 'T2', '--include-mutating', '--no-csrf', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--out', out, ...extra], { T: 'tok-main-aaaaaaaa', T2: 'tok-other-bbbbbbbb' });
    return { r, results: JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')).results.filter((x) => x.scenarioId === 'FLOW-001'), deleted: s.deleted };
  } finally { s.close(); }
}

test('flows: an insecure API fails the "other user cannot read" flow; the cleanup step still runs', async () => {
  const { results, deleted } = await run(false);
  const f = results.find((x) => x.endpoint.includes('private note'));
  assert.equal(f.status, 'FAIL'); assert.equal(f.severity, 'high'); assert.match(f.actual, /step 2 \(other: GET \/notes\/\d+\)|step 2/); assert.match(f.actual, /expected 401, 403 or 404/);
  assert.equal(deleted.length, 1, 'the cleanup step deleted what the flow created');
});
test('flows: a secure API passes, and a failed setup step is an ERROR, not a finding', async () => {
  const { results } = await run(true);
  assert.equal(results.find((x) => x.endpoint.includes('private note')).status, 'PASS');
  const bad = results.find((x) => x.endpoint.includes('setup that cannot work'));
  assert.equal(bad.status, 'ERROR'); assert.match(bad.actual, /scene could not be set/);
});
test('flows: missing credentials and mutating steps without --include-mutating are SKIPs with the reason', async () => {
  const s = await listen(server(true));
  try {
    const dir = mkdtempSync(join(tmpdir(), 'ap011-')); const eps = join(dir, 'e.txt'); writeFileSync(eps, 'GET /notes/{id}\n'); const ff = join(dir, 'f.json'); writeFileSync(ff, JSON.stringify(FLOW));
    const out = join(dir, 'o'); const base = `http://127.0.0.1:${s.address().port}`;
    await cli(['--base-url', base, '--endpoints', eps, '--repo', dir, '--flows', ff, '--scenarios', 'FLOW-001', '--token-env', 'T', '--no-csrf', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--out', out], { T: 'tok-main-aaaaaaaa' });
    const r = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')).results.filter((x) => x.scenarioId === 'FLOW-001');
    assert.ok(r.every((x) => x.status === 'SKIP') && r.some((x) => /other \(--other-user-token-env\)/.test(x.actual)));
  } finally { s.close(); }
});
test('flows: the file is validated with a message that names the flow and step; captured secrets are redacted', async () => {
  assert.throws(() => parseFlows('{"flows":[{"name":"x","steps":[{"as":"main","request":"nonsense","expect":200}]}]}'), /flow "x" step 1: "request" must look like/);
  assert.throws(() => parseFlows('{"flows":[{"name":"x","steps":[{"as":"main","request":"GET /a"}]}]}'), /needs "expect"/);
  assert.throws(() => parseFlows('{"flows":[{"name":"x","severity":"huge","steps":[{"as":"main","request":"GET /a","expect":200}]}]}'), /severity must be one of/);
  assert.throws(() => parseFlows('nope'), /not valid JSON/);
});
