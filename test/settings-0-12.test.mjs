// 0.12: settings file, AUTHPROBE_* env vars, --init, and the review packet
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
function cli(args, { cwd, env } = {}) {
  return new Promise((res) => { let out = '', err = ''; const ch = spawn('node', [CLI, ...args], { cwd, env: { ...process.env, ...env } }); ch.stdout.on('data', (d) => (out += d)); ch.stderr.on('data', (d) => (err += d)); ch.on('close', (code) => res({ code, out, err })); });
}
const server = () => http.createServer((req, res) => {
  const ok = (req.headers.authorization ?? '') === 'Bearer valid-token-abcdefghij';
  const open = req.url.startsWith('/open');
  res.writeHead(open || ok ? 200 : 401, { 'content-type': 'application/json', 'www-authenticate': 'Bearer' }); res.end('{"ok":true}');
});

test('--init writes a starter file, refuses to overwrite, and never holds a secret', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ap012i-'));
  const a = await cli(['--init'], { cwd: dir });
  assert.equal(a.code, 0); assert.ok(existsSync(join(dir, '.authproberc.json')));
  assert.doesNotMatch(readFileSync(join(dir, '.authproberc.json'), 'utf8'), /Bearer|eyJ/);
  const b = await cli(['--init'], { cwd: dir });
  assert.equal(b.code, 2); assert.match(b.err, /already exists/);
});

test('settings file and env vars supply options; flags win; secrets and unknown names are refused', async () => {
  const s = server(); await new Promise((r) => s.listen(0, '127.0.0.1', r));
  try {
    const base = `http://127.0.0.1:${s.address().port}`;
    const dir = mkdtempSync(join(tmpdir(), 'ap012s-'));
    writeFileSync(join(dir, 'eps.txt'), 'GET /me\nGET /open/x\n');
    writeFileSync(join(dir, '.authproberc.json'), JSON.stringify({ comment: 'x', 'base-url': base, endpoints: 'eps.txt', 'no-discover': true, 'token-env': 'TOK', 'no-mutating': true, 'fail-on': 'never', out: 'from-file' }));
    const env = { TOK: 'valid-token-abcdefghij' };
    const a = await cli(['--i-have-authorization', '--rate', '0'], { cwd: dir, env });
    assert.equal(a.code, 0, a.err + a.out); assert.match(a.err, /setting\(s\) from \.authproberc\.json/);
    assert.ok(existsSync(join(dir, 'from-file', 'report.json')));
    // env beats the file, the flag beats both
    const b = await cli(['--i-have-authorization', '--rate', '0'], { cwd: dir, env: { ...env, AUTHPROBE_OUT: 'from-env' } });
    assert.ok(existsSync(join(dir, 'from-env', 'report.json')));
    const c = await cli(['--i-have-authorization', '--rate', '0', '--out', 'from-flag'], { cwd: dir, env: { ...env, AUTHPROBE_OUT: 'from-env2' } });
    assert.ok(existsSync(join(dir, 'from-flag', 'report.json'))); assert.ok(!existsSync(join(dir, 'from-env2')));
    // a raw secret in the file is refused
    writeFileSync(join(dir, 'bad.json'), JSON.stringify({ 'client-secret': 'abc' }));
    const d = await cli(['--rc', 'bad.json', '--list'], { cwd: dir }); assert.equal(d.code, 2); assert.match(d.err, /would hold a secret/);
    writeFileSync(join(dir, 'bad2.json'), JSON.stringify({ 'no-such-option': 1 }));
    const e = await cli(['--rc', 'bad2.json', '--list'], { cwd: dir }); assert.equal(e.code, 2); assert.match(e.err, /unknown option "no-such-option"/);
  } finally { s.close(); }
});

test('--export-review-packet writes a reviewer file with findings, fixes, repro and the checklist, and no secret', async () => {
  const s = server(); await new Promise((r) => s.listen(0, '127.0.0.1', r));
  try {
    const base = `http://127.0.0.1:${s.address().port}`;
    const dir = mkdtempSync(join(tmpdir(), 'ap012p-'));
    writeFileSync(join(dir, 'eps.txt'), 'GET /me\nGET /open/x\n');
    const r = await cli(['--base-url', base, '--endpoints', eps(dir), '--no-discover', '--token-env', 'TOK', '--no-mutating', '--i-have-authorization', '--rate', '0', '--fail-on', 'never', '--export-review-packet', '--out', join(dir, 'o')], { env: { TOK: 'valid-token-abcdefghij' } });
    assert.equal(r.code, 0, r.err);
    const md = readFileSync(join(dir, 'o', 'review-packet.md'), 'utf8');
    assert.match(md, /# authprobe review packet/); assert.match(md, /## 2\. Findings/); assert.match(md, /`GET \/open\/x`/);
    assert.match(md, /How to fix, by rule/); assert.match(md, /Reviewer checklist/); assert.match(md, /Limits of this evidence/);
    assert.doesNotMatch(md, /valid-token-abcdefghij/);
  } finally { s.close(); }
});
function eps(dir) { return join(dir, 'eps.txt'); }
