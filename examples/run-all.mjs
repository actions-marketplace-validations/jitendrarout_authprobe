#!/usr/bin/env node
// Starts each runnable sample API, runs authprobe (the single-file bundle) against it, and writes examples/reports/.
// Usage: node examples/run-all.mjs [express flask ...]
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHmac } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const BUNDLE = join(here, '../bundle/authprobe.mjs');
const SECRET = 'authprobe-demo-secret';
const b64u = (b) => Buffer.from(b).toString('base64url');
const mint = (claims) => { const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' })), p = b64u(JSON.stringify(claims)); return `${h}.${p}.${createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url')}`; };
const now = Math.floor(Date.now() / 1000);
const TOKENS = {
  API_TOKEN: mint({ sub: 'alice', client_id: 'web-app', scope: 'read write admin', iat: now, exp: now + 3600 }),
  API_LOW: mint({ sub: 'bob', client_id: 'web-app', scope: 'read', iat: now, exp: now + 3600 }),
  API_EXPIRED: mint({ sub: 'alice', client_id: 'web-app', scope: 'read write admin', iat: now - 7200, exp: now - 3600 }),
  API_UNLISTED: mint({ sub: 'carol', client_id: 'rogue-app', scope: 'read write admin', iat: now, exp: now + 3600 }),
  DEMO_SECRET: SECRET,
};

const SAMPLES = {
  express: { port: 18101, cmd: ['node', ['server.js']], note: 'allow-list not enforced; /api/shadow open' },
  flask: { port: 18102, cmd: ['python3', ['app.py']], note: 'exp ignored; /api/shadow open' },
  fastapi: { port: 18103, cmd: ['python3', ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '18103', '--log-level', 'error']], note: '/api/shadow open' },
  go: { port: 18104, cmd: ['/tmp/go-sample', []], note: 'token accepted in URL query; /api/shadow open' },
  php: { port: 18105, cmd: ['php', ['-S', '127.0.0.1:18105', 'index.php']], note: 'alg:none accepted; /api/shadow open' },
  rust: { port: 18106, cmd: [join(here, 'rust/target/release/sample-api'), []], note: '/api/shadow open' },
  nestjs: { port: 18107, cmd: ['node', ['dist/main.js']], exclude: ['node_modules', 'dist'], kind: 'real NestJS 11', note: 'CORS reflects any Origin with credentials; /api/shadow open' },
  'java-spring': { port: 18108, cmd: ['java', ['-cp', 'out', 'shimrt.Server']], exclude: ['shim', 'out'], kind: 'Spring-style shim (JDK HttpServer)', prep: ['bash', ['-c', 'rm -rf out && mkdir out && javac -parameters -d out $(find shim src -name "*.java")']], note: '/api/shadow open' },
  'ruby-sinatra': { port: 18109, cmd: ['ruby', ['app.rb']], exclude: ['shim'], kind: 'Sinatra-style shim (raw TCPServer)', note: 'trusts X-Forwarded-For: 127.0.0.1 to skip auth; /api/shadow open' },
  'php-laravel': { port: 18110, cmd: ['php', ['-S', '127.0.0.1:18110', 'shim/index.php']], exclude: ['shim'], kind: 'Laravel-style shim (php -S)', note: 'accepts any scheme word, not just Bearer; /api/shadow open' },
};

const wait = async (port) => { for (let i = 0; i < 60; i++) { try { const r = await fetch(`http://127.0.0.1:${port}/api/public/health`); if (r.status) return true; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 250)); } return false; };
const only = process.argv.slice(2); const summary = [];
rmSync(join(here, 'reports'), { recursive: true, force: true });
for (const [name, s] of Object.entries(SAMPLES)) {
  if (only.length && !only.includes(name)) continue;
  const dir = join(here, name); const out = join(here, 'reports', name); mkdirSync(out, { recursive: true });
  if (s.prep) spawnSync(s.prep[0], s.prep[1], { cwd: dir, stdio: 'ignore' });
  const srv = spawn(s.cmd[0], s.cmd[1], { cwd: dir, env: { ...process.env, PORT: String(s.port), JWT_SECRET: SECRET }, stdio: 'ignore' });
  try {
    if (!(await wait(s.port))) { summary.push({ name, error: 'server did not start' }); continue; }
    const r = spawnSync(process.execPath, [BUNDLE, '--repo', dir, '--openapi', join(here, 'sample-openapi.json'), '--base-url', `http://127.0.0.1:${s.port}`, '--token-env', 'API_TOKEN', '--low-priv-token-env', 'API_LOW', '--expired-token-env', 'API_EXPIRED',
      '--unlisted-token-env', 'API_UNLISTED', '--jwt-secret-env', 'DEMO_SECRET', '--unlisted-jwt-client-id', 'rogue-app', '--public', '/api/public/health', '--restricted', '/api/admin/stats',
      '--include-mutating', '--all-modules', '--rate', '0', '--fail-on', 'never', '--format', 'json,html,sarif,junit', '--out', out, '--i-have-authorization', ...(s.exclude ?? []).flatMap((e) => ['--exclude', e])], { env: { ...process.env, ...TOKENS }, encoding: 'utf8' });
    writeFileSync(join(out, 'console.txt'), r.stdout + r.stderr);
    summary.push({ name, port: s.port, kind: s.kind ?? 'native', note: s.note, report: JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')) });
  } catch (e) { summary.push({ name, error: String(e.message ?? e) }); }
  finally { srv.kill(); await new Promise((r) => setTimeout(r, 300)); }
}
writeFileSync(join(here, 'reports/summary.json'), JSON.stringify(summary.map((x) => ({ ...x, report: undefined, summary: x.report?.summary, coverage: x.report?.coverage && { discovered: x.report.coverage.discovered, tested: x.report.coverage.tested, undocumented: x.report.coverage.undocumented.length } })), null, 2));
console.log(JSON.stringify(summary.map((x) => ({ name: x.name, summary: x.report?.summary, error: x.error })), null, 1));
await import('./summarize.mjs');
