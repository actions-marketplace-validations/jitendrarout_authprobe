import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { normalizeObservation, commonPathPrefix, groupFindings, diffReports, parseBaseline } from '../dist/triage.js';
import { buildRepro, placeholdersFor } from '../dist/runner.js';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));

const meta = (id, severity = 'high') => ({ id, title: `${id} title`, description: '', severity, cwe: [], owasp: [], references: [], remediation: '' });
const fail = (scenarioId, endpoint, actual, extra = {}) => ({ scenarioId, endpoint, status: 'FAIL', expected: 'x', actual, ...extra });
const report = (results, extra = {}) => ({ tool: { name: 'authprobe', version: '0.8.0' }, startedAt: '2026-12-01T10:00:00.000Z', finishedAt: '2026-12-01T10:01:00.000Z', target: 'http://x', summary: {}, scenarios: [meta('AUTH-001', 'critical'), meta('AUTH-006')], results, ...extra });

test('normalisation keeps status codes and drops ids and counts', () => {
  assert.equal(normalizeObservation('HTTP 200 (no credentials)'), 'HTTP 200 (no credentials)');
  assert.equal(normalizeObservation('3 sensitive detail(s) across 12 error response(s) 0a1b2c3d4e5f'), '# sensitive detail(s) across # error response(s) #');
  assert.notEqual(normalizeObservation('HTTP 200 (x)'), normalizeObservation('HTTP 204 (x)'));
});

test('common path prefix ignores methods and parameters', () => {
  assert.equal(commonPathPrefix(['GET /admin/v1/users', 'POST /admin/v1/roles', 'GET /admin/v1/x/{id}']), '/admin/v1');
  assert.equal(commonPathPrefix(['GET /a/b', 'GET /c/d']), undefined);
  assert.equal(commonPathPrefix(['GET /a/{id}', 'GET /a/{id}/x']), '/a');
  assert.equal(commonPathPrefix(['GET /only']), undefined);
});

test('grouping: same check + same behaviour on several endpoints is one group; singletons are not grouped', () => {
  const loc = (file) => ({ location: { file, line: 1 } });
  const r = report([
    fail('AUTH-001', 'GET /admin/v1/users', 'HTTP 200 (no credentials)', { severity: 'critical', ...loc('src/admin-users.ts'), repro: 'curl A' }),
    fail('AUTH-001', 'POST /admin/v1/users/{id}/roles', 'HTTP 200 (no credentials)', { severity: 'critical', ...loc('src/admin-users.ts') }),
    fail('AUTH-001', 'GET /admin/v1/roles', 'HTTP 200 (no credentials)', { severity: 'critical', ...loc('src/admin-users.ts') }),
    fail('AUTH-001', 'GET /other', 'HTTP 204 (no credentials)', { severity: 'critical' }),
    fail('AUTH-006', 'GET /x', 'HTTP 200 (alg none)'),
    { scenarioId: 'AUTH-001', endpoint: 'GET /ok', status: 'PASS', expected: '', actual: '' },
  ]);
  const t = groupFindings(r);
  assert.equal(t.findings, 5);
  assert.equal(t.groups.length, 1);
  const g = t.groups[0];
  assert.equal(g.id, 'G1'); assert.equal(g.count, 3); assert.equal(g.severity, 'critical');
  assert.equal(g.commonPrefix, '/admin/v1');
  assert.deepEqual(g.commonFile, { file: 'src/admin-users.ts', count: 3 });
  assert.equal(g.repro, 'curl A');
  assert.equal(t.grouped, 3);
});

test('diff: new, fixed, persisting and not-retested are told apart', () => {
  const base = report([
    fail('AUTH-001', 'GET /a', 'HTTP 200'), fail('AUTH-001', 'GET /b', 'HTTP 200'), fail('AUTH-001', 'GET /c', 'HTTP 200'), fail('AUTH-006', 'GET /d', 'HTTP 200'),
  ]);
  const cur = report([
    { scenarioId: 'AUTH-001', endpoint: 'GET /a', status: 'PASS', expected: '', actual: 'HTTP 401' },    // fixed
    fail('AUTH-001', 'GET /b', 'HTTP 200'),                                                               // persisting
    { scenarioId: 'AUTH-001', endpoint: 'GET /c', status: 'SKIP', expected: '', actual: 'not served' },   // not retested
    fail('AUTH-001', 'GET /new', 'HTTP 200', { severity: 'critical' }),                                   // new
  ], { target: 'http://other' });
  const d = diffReports(cur, base);
  assert.deepEqual(d.new.map((x) => x.endpoint), ['GET /new']);
  assert.deepEqual(d.fixed.map((x) => x.endpoint), ['GET /a']);
  assert.deepEqual(d.notRetested.map((x) => x.endpoint).sort(), ['GET /c', 'GET /d']);
  assert.equal(d.persisting, 1);
  assert.equal(d.targetChanged, true);
  assert.throws(() => parseBaseline('{"foo":1}'), /does not look like/);
  assert.throws(() => parseBaseline('nope'), /not valid JSON/);
});

test('repro: credentials become shell variables, bodies are quoted safely, forged tokens are described', () => {
  const cfg = { baseUrl: 'http://127.0.0.1:9', extraHeaders: { 'X-Api-Key': 'super-secret-key', 'X-Tenant': 'acme' } };
  const e = { method: 'POST', path: '/orders', requestPath: '/orders', public: false, scopes: [], requestBody: { contentType: 'application/json', data: `{"q":"it's","f":"$ne","n":"a\\"b"}` } };
  const cr = { valid: 'valid-token-abcdef', lowPrivilege: 'lowpriv-token-123456' };
  const ph = placeholdersFor(cr, [{ name: 'front-desk', token: 'role-token-zzzzzz', allow: [], deny: [] }]);
  const withValid = buildRepro(cfg, e, { label: 'valid token', headers: { authorization: 'Bearer valid-token-abcdef' }, expect: 'reject' }, ph, [cr.valid]);
  assert.match(withValid, /^curl -i --path-as-is --max-time 15 -X POST/);
  assert.match(withValid, /-H "authorization: Bearer \$\{VALID_TOKEN\}"/);
  assert.ok(!withValid.includes('valid-token-abcdef'), 'the value never appears');
  assert.match(withValid, /-H 'x-tenant: acme'/, 'harmless extra headers stay');
  assert.match(withValid, /-H 'x-api-key: <redacted>'/, 'sensitive extra headers are redacted');
  assert.ok(!withValid.includes('super-secret-key'));
  assert.match(withValid, /--data-raw '\{"q":"it'\\''s","f":"\$ne","n":"a\\"b"\}'/, 'single quotes and $ are safe inside the body');
  const role = buildRepro(cfg, e, { label: 'role front-desk', headers: { authorization: 'Bearer role-token-zzzzzz' }, expect: 'reject' }, ph, []);
  assert.match(role, /\$\{ROLE_FRONT_DESK_TOKEN\}/);
  const forged = buildRepro(cfg, e, { label: 'alg none', headers: { authorization: 'Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0.sig' }, expect: 'reject' }, ph, []);
  assert.match(forged, /<token built by probe: alg none>/);
  const noCred = buildRepro(cfg, { ...e, method: 'GET', requestBody: undefined }, { label: 'no credentials', expect: 'reject' }, ph, []);
  assert.ok(!/authorization/i.test(noCred));
  assert.match(noCred, /-X GET/);
  const head = buildRepro(cfg, { ...e, method: 'GET', requestBody: undefined }, { label: 'h', method: 'HEAD', expect: 'reject' }, ph, []);
  assert.match(head, / -I$| -I /m);
  const cookie = buildRepro({ ...cfg, sessionCookie: 'sid' }, { ...e, method: 'GET', requestBody: undefined }, { label: 'v', headers: { authorization: 'Bearer valid-token-abcdef' }, expect: 'reject' }, ph, []);
  assert.match(cookie, /-H "cookie: sid=\$\{VALID_TOKEN\}"/);
});

// ---- end to end: shared root cause, repro, then a second run against a baseline ----
const state = { open: new Set(['/admin/a', '/admin/b', '/admin/c', '/admin/d']) };
const server = () => http.createServer((req, res) => {
  const path = req.url.split('?')[0];
  const open = state.open.has(path);
  const known = path.startsWith('/admin/') || path === '/api/me';
  if (!known) { res.writeHead(404); return res.end('{}'); }
  const ok = open || req.headers.authorization === 'Bearer good-token-123456';
  res.writeHead(ok ? 200 : 401, { 'content-type': 'application/json' }); res.end('{}');
});
async function cli(args, env = {}) {
  let stdout = '', stderr = '';
  const code = await new Promise((res) => { const ch = spawn('node', [CLI, ...args], { env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (stdout += d)); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', res); });
  return { code, stdout, stderr };
}

test('end to end: grouped findings with repro, then --baseline shows fixed/new and --fail-on-new gates only on new', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ap-tri-'));
  writeFileSync(join(dir, 'eps.txt'), 'GET /admin/a\nGET /admin/b\nGET /admin/c\nGET /admin/d\nGET /admin/e\nGET /api/me\n');
  const s = server(); await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const args = (out, more = []) => ['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--token-env', 'T', '--rate', '0', '--i-have-authorization', '--core-only', '--allow-incomplete', '--out', out, ...more];
  try {
    const first = await cli(args(join(dir, 'run1')), { T: 'good-token-123456' });
    assert.equal(first.code, 1);
    const r1 = JSON.parse(readFileSync(join(dir, 'run1', 'report.json'), 'utf8'));
    const g = r1.triage.groups.find((x) => x.scenarioId === 'AUTH-001');
    assert.ok(g, JSON.stringify(r1.triage));
    assert.equal(g.count, 4); assert.equal(g.commonPrefix, '/admin');
    const f = r1.results.find((x) => x.scenarioId === 'AUTH-001' && x.status === 'FAIL');
    assert.match(f.repro, /^curl -i --path-as-is --max-time 15 -X GET/);
    assert.ok(!f.repro.includes('good-token-123456'));
    assert.match(first.stdout, /Triage: \d+ finding\(s\); \d+ of them fall into \d+ group/);
    assert.match(readFileSync(join(dir, 'run1', 'report.html'), 'utf8'), /Findings grouped by likely cause/);

    // fix two endpoints, break a new one
    state.open = new Set(['/admin/c', '/admin/d', '/admin/e']);
    const second = await cli(args(join(dir, 'run2'), ['--baseline', join(dir, 'run1', 'report.json')]), { T: 'good-token-123456' });
    assert.equal(second.code, 1);
    const r2 = JSON.parse(readFileSync(join(dir, 'run2', 'report.json'), 'utf8'));
    const only = (list) => list.filter((x) => x.scenarioId === 'AUTH-001').map((x) => x.endpoint).sort();
    assert.deepEqual(only(r2.diff.fixed), ['GET /admin/a', 'GET /admin/b']);
    assert.deepEqual(only(r2.diff.new), ['GET /admin/e']);
    // once /admin/a and /admin/b are protected, the other probes that were skipped while they were open now run; whatever they find counts as new
    assert.ok(r2.diff.new.some((x) => x.endpoint === 'GET /admin/a' && x.scenarioId !== 'AUTH-001'), 'checks that were hidden behind the open endpoint now appear');
    assert.match(second.stdout, /Since baseline \(.*\): \d+ new, \d+ fixed, \d+ still failing/);
    assert.match(readFileSync(join(dir, 'run2', 'report.html'), 'utf8'), /Changes since the baseline/);

    // --fail-on-new: exit 1 while something new exists, 0 when only old findings remain
    const gate1 = await cli(args(join(dir, 'run3'), ['--baseline', join(dir, 'run1', 'report.json'), '--fail-on-new']), { T: 'good-token-123456' });
    assert.equal(gate1.code, 1);
    const gate2 = await cli(args(join(dir, 'run4'), ['--baseline', join(dir, 'run2', 'report.json'), '--fail-on-new']), { T: 'good-token-123456' });
    assert.equal(gate2.code, 0, `only persisting findings remain\n${gate2.stderr}`);
    const bad = await cli(args(join(dir, 'run5'), ['--fail-on-new']), { T: 'good-token-123456' });
    assert.equal(bad.code, 2); assert.match(bad.stderr, /--fail-on-new needs --baseline/);
    const missing = await cli(args(join(dir, 'run6'), ['--baseline', join(dir, 'nope.json')]), { T: 'good-token-123456' });
    assert.equal(missing.code, 2); assert.match(missing.stderr, /--baseline/);
  } finally { s.close(); }
});
