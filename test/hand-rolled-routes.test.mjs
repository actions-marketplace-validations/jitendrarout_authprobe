// 0.9: routers that compare the request path by hand, and query parameters read from handler code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const { scanHandRolled, queryParamsIn, sampleQueryValue } = await import('../dist/discover/patterns.js');
async function cli(args, env = {}) {
  let stdout = '', stderr = '';
  const code = await new Promise((res) => { const ch = spawn('node', [CLI, ...args], { env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (stdout += d)); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', res); });
  return { code, stdout, stderr };
}
const keys = (t) => scanHandRolled(t).filter((r) => r.confidence === 'medium').map((r) => `${r.method} ${r.path}`).sort();

test('hand-rolled routers: prefix + suffix pairs become one route with a variable segment, in six languages', () => {
  assert.deepEqual(keys(`if (req.method === "POST" && pathname.startsWith("/api/items/") && pathname.endsWith("/publish")) {}`), ['POST /api/items/{id}/publish']);
  assert.deepEqual(keys(`if (url.pathname.endsWith('/export') && url.pathname.startsWith('/api/reports/')) {}`), ['GET /api/reports/{id}/export']);
  assert.deepEqual(keys(`if request.method == "DELETE" and path.startswith("/v1/files/") and path.endswith("/purge"):`), ['DELETE /v1/files/{id}/purge']);
  assert.deepEqual(keys(`if r.Method == http.MethodPut && strings.HasPrefix(r.URL.Path, "/go/doc/") && strings.HasSuffix(r.URL.Path, "/lock") {`), ['PUT /go/doc/{id}/lock']);
  assert.deepEqual(keys(`if ($method === 'PATCH' && str_starts_with($path, '/php/u/') && str_ends_with($path, '/ban')) {`), ['PATCH /php/u/{id}/ban']);
  assert.deepEqual(keys(`if path.start_with?("/rb/a/") && path.end_with?("/close")`), ['GET /rb/a/{id}/close']);
  assert.deepEqual(keys(`if (request.getMethod().equals("POST") && path.startsWith("/j/x/") && path.endsWith("/go")) {`), ['POST /j/x/{id}/go']);
});

test('hand-rolled routers: the method comes from the same condition only, never from a neighbouring route', () => {
  const t = `if (pathname === "/api/health") return ok();\nif (req.method === "POST" && pathname === "/api/other") return x();`;
  assert.deepEqual(keys(t), ['GET /api/health', 'POST /api/other']);
  const multi = `if (\n  req.method === "DELETE" &&\n  pathname.startsWith("/m/") &&\n  pathname.endsWith("/rm")\n) {}`;
  assert.deepEqual(keys(multi), ['DELETE /m/{id}/rm']);
});

test('hand-rolled routers: a lone prefix is only a candidate; unrelated subjects, comments and different subjects are ignored', () => {
  assert.deepEqual(keys(`if (pathname.startsWith("/api/things/")) {}`), []);
  assert.equal(scanHandRolled(`if (pathname.startsWith("/api/things/")) {}`)[0].confidence, 'low');
  assert.deepEqual(keys(`if (title.startsWith("/a/") && title.endsWith("/b")) {}`), [], 'subject is not path-like');
  assert.deepEqual(keys(`// if (pathname.startsWith("/a/") && pathname.endsWith("/b")) {}`), [], 'comment');
  assert.deepEqual(keys(`if (pathname.startsWith("/a/") && other.endsWith("/b")) {}`), [], 'different subjects');
});

test('query parameters are read from the common idioms, and sample values suit the name', () => {
  assert.deepEqual(queryParamsIn(`url.searchParams.get("artist"); req.query.limit; req.query["q"]; request.args.get('force'); r.URL.Query().Get("owner"); $_GET['page']; request.getParameter("name")`).sort(), ['artist', 'force', 'limit', 'name', 'owner', 'page', 'q']);
  assert.equal(sampleQueryValue('userId'), '1'); assert.equal(sampleQueryValue('page'), '1'); assert.equal(sampleQueryValue('since'), '2024-01-01'); assert.equal(sampleQueryValue('artist'), 'authprobe');
});

test('end to end: the repo is scanned, hand-rolled routes are listed with their query parameters, and a required parameter no longer stops the request before auth', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ap-hr-')); mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src', 'server.mjs'), `
import http from 'node:http';
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'); const pathname = url.pathname;
  if (req.method === "POST" && pathname.startsWith("/api/items/") && pathname.endsWith("/publish")) {
    if (!url.searchParams.get("artist")) { res.statusCode = 400; return res.end('artist required'); }
    return res.end('published');
  }
});`);
  const s = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const authed = /^Bearer valid-token-/.test(req.headers.authorization ?? '');
    const send = (c) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end('{}'); };
    if (/^\/api\/items\/[^/]+\/publish$/.test(u.pathname)) { if (!u.searchParams.get('artist')) return send(400); return authed ? send(200) : send(401); }
    send(404);
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  try {
    const list = await cli(['--list', '--repo', dir]);
    assert.match(list.stdout, /POST\s+\/api\/items\/\{id\}\/publish\?artist\s+code\s+medium/);
    const out = join(dir, 'out');
    await cli(['--base-url', `http://127.0.0.1:${s.address().port}`, '--repo', dir, '--token-env', 'T', '--include-mutating', '--core-only', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--out', out], { T: 'valid-token-abcdefghij' });
    const j = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    const rs = j.results.filter((x) => x.endpoint === 'POST /api/items/{id}/publish');
    assert.ok(rs.length > 0);
    assert.equal(rs.filter((x) => x.status === 'ERROR').length, 0, 'no 400-before-auth errors: ' + JSON.stringify(rs.filter((x) => x.status === 'ERROR').slice(0, 2)));
    assert.ok(rs.some((x) => x.scenarioId === 'AUTH-001' && x.status === 'PASS'));
    assert.equal(j.coverage.authNotReached, undefined);
  } finally { s.close(); }
});
