import { fileURLToPath } from 'node:url';
// One-command demo: starts the intentionally vulnerable fixture, mints test tokens,
// runs authprobe against it and writes reports to ./authprobe-report/.
import { spawn } from 'node:child_process';
import { startFixture, sign } from '../fixtures/vulnerable-api.mjs';

const { server, port } = await startFixture(Number(process.env.PORT || 0));
const now = Math.floor(Date.now() / 1000);
const env = {
  ...process.env,
  DEMO_TOKEN_OTHER: sign({ sub: 'bob', scope: 'read', exp: now + 900 }),
  DEMO_TOKEN: sign({ sub: 'alice', scope: 'read', exp: now + 900 }),
  DEMO_TOKEN_LOW: sign({ sub: 'bob', scope: 'read', exp: now + 900 }),
  DEMO_TOKEN_EXPIRED: sign({ sub: 'alice', scope: 'read', exp: now - 900 }),
};
console.log(`Fixture API on http://127.0.0.1:${port} (intentionally vulnerable)\n`);
const child = spawn(process.execPath, [
  fileURLToPath(new URL('../dist/cli.js', import.meta.url)),
  '--base-url', `http://127.0.0.1:${port}`,
  '--openapi', fileURLToPath(new URL('../fixtures/openapi.json', import.meta.url)),
  '--token-env', 'DEMO_TOKEN', '--other-user-token-env', 'DEMO_TOKEN_OTHER', '--owned-resources', fileURLToPath(new URL('../fixtures/owned-resources.txt', import.meta.url)), '--low-priv-token-env', 'DEMO_TOKEN_LOW', '--expired-token-env', 'DEMO_TOKEN_EXPIRED',
  '--format', 'html,json,sarif,junit', '--rate', '0', '--fail-on', 'never', '--i-have-authorization',
], { env, stdio: 'inherit' });
child.on('exit', (code) => {
  server.close();
  console.log('\nOpen authprobe-report/report.html in your browser.');
  process.exit(code ?? 0);
});
