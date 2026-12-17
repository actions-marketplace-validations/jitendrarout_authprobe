import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ruleMatches, expectedAccess, observedAccess, parseRolesFile, normPath, rolePlaceholder } from '../dist/roles.js';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const TOKENS = { admin: 'admin-secret-token-111', staff: 'staff-secret-token-222', patient: 'patient-secret-token-333' };

test('rule matching: methods, wildcards, path parameters, trailing slashes, deny wins, default deny', () => {
  assert.ok(ruleMatches('*', 'GET', '/anything/at/all'));
  assert.ok(ruleMatches('/admin/*', 'DELETE', '/admin/v1/users/{id}'));
  assert.ok(!ruleMatches('/admin/*', 'GET', '/api/admin'));
  assert.ok(ruleMatches('GET /api/v1/me', 'GET', '/api/v1/me'));
  assert.ok(!ruleMatches('GET /api/v1/me', 'POST', '/api/v1/me'));
  assert.ok(ruleMatches('/api/v1/patients/{id}/summary', 'GET', '/api/v1/patients/{patientId}/summary'), 'parameter names do not matter');
  assert.ok(ruleMatches('/api/v1/patients/:id', 'GET', '/api/v1/patients/{id}'), ':id style rules work too');
  assert.ok(!ruleMatches('/api/v1/patients/{id}', 'GET', '/api/v1/patients/{id}/summary'), 'a parameter is one segment');
  assert.ok(ruleMatches('api/v1/me', 'GET', '/api/v1/me/'), 'leading and trailing slashes are forgiven');
  assert.equal(normPath('/a/:id/b/{x}/'), '/a/{}/b/{}');
  const role = { allow: ['/api/*'], deny: ['/api/admin/*', 'DELETE /api/*'] };
  assert.equal(expectedAccess(role, 'GET', '/api/orders'), 'allow');
  assert.equal(expectedAccess(role, 'GET', '/api/admin/users'), 'deny', 'deny wins');
  assert.equal(expectedAccess(role, 'DELETE', '/api/orders/{id}'), 'deny', 'method-specific deny');
  assert.equal(expectedAccess(role, 'GET', '/other'), 'deny', 'not allowed means denied');
});

test('observed access: only 2xx and 401/403 are conclusive', () => {
  assert.equal(observedAccess(200), 'allow');
  assert.equal(observedAccess(204), 'allow');
  assert.equal(observedAccess(401), 'deny');
  assert.equal(observedAccess(403), 'deny');
  for (const st of [400, 404, 405, 410, 422, 302, 500, undefined]) assert.equal(observedAccess(st), 'unclear', String(st));
});

test('roles file: validation and error messages', () => {
  const ok = parseRolesFile(JSON.stringify({ roles: { admin: { tokenEnv: 'A', allow: ['*'] }, p: { tokenCmd: 'echo x', allow: [], deny: ['/admin/*'] } } }));
  assert.deepEqual(ok.map((r) => r.name), ['admin', 'p']);
  assert.throws(() => parseRolesFile('{'), /not valid JSON/);
  assert.throws(() => parseRolesFile('{}'), /needs a "roles" object/);
  assert.throws(() => parseRolesFile('{"roles":{"a":{"allow":["*"]}}}'), /tokenEnv/);
  assert.throws(() => parseRolesFile('{"roles":{"a":{"tokenEnv":"A"}}}'), /needs an "allow" list/);
  assert.throws(() => parseRolesFile('{"roles":{"bad name":{"tokenEnv":"A","allow":[]}}}'), /role name/);
  assert.throws(() => parseRolesFile('{"roles":{"a":{"tokenEnv":"A","allow":[1]}}}'), /non-empty strings/);
  assert.equal(rolePlaceholder('Front-Desk'), '$ROLE_FRONT_DESK_TOKEN');
});

// admin: everything. staff: /api/* (not /admin/*). patient: only GET /api/me.
// Planted bugs: GET /admin/audit lets staff in; GET /api/reports lets patient in.
const roleOf = (req) => Object.entries(TOKENS).find(([, t]) => req.headers.authorization === `Bearer ${t}`)?.[0];
const server = () => http.createServer((req, res) => {
  const role = roleOf(req); const send = (c) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end('{}'); };
  if (!role) return send(401);
  const path = req.url.split('?')[0];
  if (path === '/api/me') return send(200);
  if (path === '/api/reports') return send(200);                       // BUG: no role check at all
  if (path === '/api/orders') return send(role === 'patient' ? 403 : 200);
  if (path === '/admin/audit') return send(role === 'patient' ? 403 : 200); // BUG: staff allowed
  if (path === '/admin/settings') return send(role === 'admin' ? 200 : 403);
  send(404);
});

async function cli(args, env) {
  let stdout = '', stderr = '';
  const code = await new Promise((res) => { const ch = spawn('node', [CLI, ...args], { env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (stdout += d)); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', res); });
  return { code, stdout, stderr };
}

test('role matrix: escalations are FAIL with a repro, correct roles PASS, secrets never reach the report', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ap-roles-'));
  writeFileSync(join(dir, 'eps.txt'), 'GET /api/me\nGET /api/reports\nPOST /api/orders\nGET /admin/audit\nGET /admin/settings\nGET /public/status\n');
  writeFileSync(join(dir, 'roles.json'), JSON.stringify({ roles: {
    admin: { tokenEnv: 'T_ADMIN', allow: ['*'] },
    staff: { tokenEnv: 'T_STAFF', allow: ['/api/*'], deny: ['/admin/*'] },
    patient: { tokenEnv: 'T_PATIENT', allow: ['GET /api/me'] },
  } }));
  const s = server(); await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const out = join(dir, 'out');
  try {
    const r = await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--public', '/public/status', '--roles', join(dir, 'roles.json'), '--rate', '0', '--i-have-authorization', '--core-only', '--include-mutating', '--scenarios', 'ROLE-001', '--out', out],
      { T_ADMIN: TOKENS.admin, T_STAFF: TOKENS.staff, T_PATIENT: TOKENS.patient });
    assert.equal(r.code, 1, `escalations fail the run\n${r.stderr}`);
    const rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    const role = rep.results.filter((x) => x.scenarioId === 'ROLE-001');
    const fail = role.filter((x) => x.status === 'FAIL').map((x) => x.endpoint).sort();
    assert.deepEqual(fail, ['GET /admin/audit', 'GET /api/reports']);
    assert.match(role.find((x) => x.endpoint === 'GET /admin/audit').actual, /staff got HTTP 200/);
    assert.match(role.find((x) => x.endpoint === 'GET /api/reports').actual, /patient got HTTP 200/);
    for (const ep of ['GET /api/me', 'POST /api/orders', 'GET /admin/settings']) assert.equal(role.find((x) => x.endpoint === ep).status, 'PASS', ep);
    assert.ok(!role.some((x) => x.endpoint === 'GET /public/status'), 'public endpoints are not in the matrix');
    const m = rep.roleMatrix;
    assert.deepEqual(m.roles, ['admin', 'staff', 'patient']);
    assert.equal(m.rows.length, 5);
    assert.equal(m.skipped.public, 1);
    assert.equal(m.summary.escalations, 2);
    assert.equal(m.rows.find((x) => x.endpoint === 'GET /admin/audit').cells.staff.observed, 'allow');
    assert.equal(m.rows.find((x) => x.endpoint === 'GET /admin/audit').cells.staff.expected, 'deny');
    // repro: placeholder, never the value
    const repro = role.find((x) => x.endpoint === 'GET /admin/audit').repro;
    assert.match(repro, /^curl -i --path-as-is --max-time 15 -X GET/);
    assert.match(repro, /Authorization: Bearer \$\{ROLE_STAFF_TOKEN\}/i);
    assert.match(repro, /\/admin\/audit/);
    // secrets never written anywhere
    for (const f of readdirSync(out)) { const txt = readFileSync(join(out, f), 'utf8'); for (const t of Object.values(TOKENS)) assert.ok(!txt.includes(t), `${f} leaks a token`); }
    const html = readFileSync(join(out, 'report.html'), 'utf8');
    assert.match(html, /Role access matrix/);
    assert.match(html, /ESCALATION/);
    assert.match(html, /Reproduce \(/);
    assert.match(r.stdout, /Role matrix: 3 role\(s\) x 5 endpoint\(s\): 2 escalation\(s\)/);
    assert.ok(rep.scenarios.some((m2) => m2.id === 'ROLE-001'), 'ROLE-001 metadata is in the report');
  } finally { s.close(); }
});

test('role matrix: a role whose token is rejected everywhere produces a warning; missing env var is a clear error; mutating routes need the flag', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ap-roles2-'));
  writeFileSync(join(dir, 'eps.txt'), 'GET /api/me\nGET /api/reports\nGET /admin/settings\nPOST /api/orders\n');
  writeFileSync(join(dir, 'roles.json'), JSON.stringify({ roles: { admin: { tokenEnv: 'T_ADMIN', allow: ['*'] }, expired: { tokenEnv: 'T_BAD', allow: ['/api/*'] } } }));
  const s = server(); await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const base = ['--base-url', `http://127.0.0.1:${s.address().port}`, '--endpoints', join(dir, 'eps.txt'), '--roles', join(dir, 'roles.json'), '--rate', '0', '--i-have-authorization', '--core-only', '--scenarios', 'ROLE-001', '--fail-on', 'never'];
  try {
    const miss = await cli([...base, '--out', join(dir, 'o0')], { T_ADMIN: TOKENS.admin });
    assert.equal(miss.code, 2); assert.match(miss.stderr, /role "expired": environment variable T_BAD is not set/);
    const r = await cli([...base, '--no-mutating', '--out', join(dir, 'o1')], { T_ADMIN: TOKENS.admin, T_BAD: 'not-a-valid-token' });
    const rep = JSON.parse(readFileSync(join(dir, 'o1', 'report.json'), 'utf8'));
    assert.ok(rep.roleMatrix.warnings.some((w) => /role "expired": every request was answered 401/.test(w)), JSON.stringify(rep.roleMatrix.warnings));
    assert.equal(rep.roleMatrix.skipped.mutating, 1, 'POST is left out without mutating');
    assert.match(r.stderr, /warning: role "expired"/);
  } finally { s.close(); }
});
