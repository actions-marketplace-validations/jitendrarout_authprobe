// 0.11: guard extraction from source and the live cross-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const { guardFor } = await import('../dist/discover/guards.js');
async function cli(args, env = {}) {
  let stdout = '', stderr = '';
  const code = await new Promise((res) => { const ch = spawn('node', [CLI, ...args], { env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (stdout += d)); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', res); });
  return { code, stdout, stderr };
}

test('guard hints are recognised across frameworks, and anonymous markers win over guards', () => {
  const g = (t) => guardFor(t)?.state;
  assert.equal(g("app.get('/x', requireAuth, (req, res) => {})"), 'guarded');
  assert.equal(g("@app.route('/x')\n@jwt_required()\ndef x():"), 'guarded');
  assert.equal(g('@PreAuthorize("hasRole(\'ADMIN\')")\n@GetMapping("/x")'), 'guarded');
  assert.equal(g("@UseGuards(JwtAuthGuard)\n@Get('x')"), 'guarded');
  assert.equal(g("Route::get('/x', [C::class, 'x'])->middleware('auth:sanctum');"), 'guarded');
  assert.equal(g('def x(user = Depends(get_current_user)):'), 'guarded');
  assert.equal(g('[Authorize]\n[HttpGet("x")]'), 'guarded');
  assert.equal(g('@AllowAnonymous\n[HttpGet("x")]'), 'anonymous');
  assert.equal(g("@Public()\n@Get('x')"), 'anonymous');
  assert.equal(g('http.Handle("/x", RequireAuth(h))'), 'guarded');
  assert.equal(g("app.get('/x', (req, res) => res.send('hi'))"), undefined);
});

test('end to end: a declared guard that is not applied is a contradiction; an unguarded open route is corroborated; neighbours do not lend each other guards', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ap011g-'));
  writeFileSync(join(dir, 'app.js'), `const express = require('express');
const app = express();
app.get('/api/guarded-but-open', requireAuth, (req, res) => res.json({ a: 1 }));
app.get('/api/plain-open', (req, res) => res.json({ b: 1 }));
app.get('/api/guarded-and-closed', requireAuth, (req, res) => res.json({ c: 1 }));
`);
  const s = http.createServer((req, res) => {
    const closed = req.url.startsWith('/api/guarded-and-closed') && !(req.headers.authorization ?? '').startsWith('Bearer valid-token');
    res.writeHead(closed ? 401 : 200, { 'content-type': 'application/json', ...(closed ? { 'www-authenticate': 'Bearer' } : {}) }); res.end('{}');
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  try {
    const out = join(dir, 'o'); const r = await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--repo', dir, '--token-env', 'T', '--core-only', '--no-csrf', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--out', out], { T: 'valid-token-abcdefghij' });
    const rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    const gc = rep.guardCheck; assert.ok(gc, 'guardCheck is in the report');
    assert.deepEqual(gc.contradictions.map((x) => x.endpoint), ['GET /api/guarded-but-open']);
    assert.deepEqual(gc.corroborated.map((x) => x.endpoint), ['GET /api/plain-open']);
    assert.equal(gc.guarded, 2); assert.equal(gc.unknown, 1);
    const a = rep.results.find((x) => x.scenarioId === 'AUTH-001' && x.endpoint === 'GET /api/guarded-but-open');
    assert.match(a.actual, /declares a guard on this route/);
    assert.match(rep.results.find((x) => x.scenarioId === 'AUTH-001' && x.endpoint === 'GET /api/plain-open').actual, /no guard or middleware was found/);
    assert.match(r.stderr, /declare a guard in code but answered 2xx without credentials: GET \/api\/guarded-but-open/);
    assert.match(readFileSync(join(out, 'report.html'), 'utf8'), /Guard declared but not applied/);
  } finally { s.close(); }
});

test('a guard belongs to its own route: decorators of the route above and below never leak across routes (Python, Java, Express)', async () => {
  const { attachGuards } = await import('../dist/discover/guards.js');
  const py = `@app.route('/a')
@login_required
def a():
    return 1


@app.route('/b')
@jwt_required
def b():
    return 2


@app.route('/c')
def c():
    return 3


@app.route('/d')
@public
def d():
    return 4
`;
  const java = `@PreAuthorize("hasRole('X')")
@GetMapping("/j1")
public String j1() { return ""; }

@GetMapping("/j2")
public String j2() { return ""; }
`;
  const ex = `app.get('/e1', requireAuth, (req, res) => {
  res.send('x');
});
app.get('/e2', (req, res) => {
  res.send('y');
});
`;
  const line = (t, needle) => t.split('\n').findIndex((l) => l.includes(needle)) + 1;
  const eps = [['py.py', py, ['/a', '/b', '/c', '/d']], ['J.java', java, ['/j1', '/j2']], ['ex.js', ex, ['/e1', '/e2']]].flatMap(([f, t, ps]) => ps.map((p) => ({ method: 'GET', path: p, requestPath: p, sources: ['code'], location: { file: f, line: line(t, `'${p}'`) || line(t, `"${p}"`) } })));
  const files = ['py.py', 'J.java', 'ex.js'].map((rel) => ({ rel, abs: rel }));
  const texts = { 'py.py': py, 'J.java': java, 'ex.js': ex };
  attachGuards(files, eps, (f) => texts[f.rel]);
  const got = Object.fromEntries(eps.map((e) => [e.path, e.guard?.evidence ?? null]));
  assert.equal(got['/a'], '@login_required'); assert.equal(got['/b'], '@jwt_required');
  assert.equal(got['/c'], null, 'no guard: the decorators of /b above must not leak into /c');
  assert.equal(got['/d'], null);
  assert.match(got['/j1'], /PreAuthorize/); assert.equal(got['/j2'], null);
  assert.equal(got['/e1'], 'requireAuth'); assert.equal(got['/e2'], null);
});
