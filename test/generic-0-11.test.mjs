// 0.11: OAuth client-authenticated endpoints are not judged as bearer-protected
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
async function cli(args) { let stderr = ''; await new Promise((res) => { const ch = spawn('node', [CLI, ...args]); ch.stderr.on('data', (d) => (stderr += d)); ch.on('close', res); }); return stderr; }

test('an OAuth token endpoint is treated as public (no auth-layer errors), unless --no-auto-public', async () => {
  const s = http.createServer((req, res) => { const ok = req.url.startsWith('/me') && (req.headers.authorization ?? '') === 'Bearer valid-token-abcdefghij'; res.writeHead(req.url.startsWith('/oauth/token') ? 400 : ok ? 200 : 401, { 'content-type': 'application/json', 'www-authenticate': 'Bearer' }); res.end('{"error":"invalid_request"}'); });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  try {
    const dir = mkdtempSync(join(tmpdir(), 'ap011o-')); const eps = join(dir, 'e.txt'); writeFileSync(eps, 'GET /me\nPOST /oauth/token\nPOST /connect/token\n');
    const base = `http://127.0.0.1:${s.address().port}`;
    const run = async (name, extra) => { const out = join(dir, name); const err = await cli(['--base-url', base, '--endpoints', eps, '--repo', dir, '--token-env', 'T', '--include-mutating', '--no-csrf', '--rate', '0', '--i-have-authorization', '--fail-on', 'never', '--out', out, ...extra]); return { err, r: JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')).results }; };
    process.env.T = 'valid-token-abcdefghij';
    const a = await run('a', []);
    assert.match(a.err, /POST \/oauth\/token, POST \/connect\/token authenticate the client/);
    assert.equal(a.r.filter((x) => /oauth|connect/.test(x.endpoint) && (x.status === 'ERROR' || x.status === 'FAIL')).length, 0);
    const b = await run('b', ['--no-auto-public']);
    assert.ok(b.r.some((x) => x.endpoint === 'POST /oauth/token' && x.status === 'ERROR'), 'without the rule the endpoint produces auth-layer errors');
  } finally { s.close(); delete process.env.T; }
});
