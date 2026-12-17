// Builds the single-file, dependency-free distribution: bundle/authprobe.mjs
import { build } from 'esbuild';
import { readFileSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
mkdirSync('bundle', { recursive: true });
await build({
  entryPoints: ['src/cli.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node20',
  outfile: 'bundle/authprobe.mjs', legalComments: 'inline', minify: false,
  banner: { js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);' },
  define: { __AUTHPROBE_VERSION__: JSON.stringify(pkg.version) },
});
for (const f of ['LICENSE', 'NOTICE']) copyFileSync(f, `bundle/${f}`);
writeFileSync('bundle/README.txt', `authprobe ${pkg.version}\n\nPaste this folder anywhere in your repository (e.g. tools/authprobe/) and run from the repository root:\n\n  node tools/authprobe/authprobe.mjs --list\n  API_TOKEN=... node tools/authprobe/authprobe.mjs --base-url http://localhost:8080 --token-env API_TOKEN --i-have-authorization\n\nRequires Node.js 20+. No install step. Apache-2.0 (LICENSE, NOTICE).\n`);
console.log('bundle/authprobe.mjs written');
