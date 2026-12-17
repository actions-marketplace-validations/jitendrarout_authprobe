// Blocks `npm publish` while template placeholders are still in the tree.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SKIP = new Set(['node_modules', 'dist', '.git', 'authprobe-report', 'package-lock.json']);
const hits = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (p.endsWith('check-release.mjs') || !/\.(md|json|ts|mjs|yml|yaml|cff|html|sarif)$|NOTICE$/.test(p)) continue;
    readFileSync(p, 'utf8').split('\n').forEach((line, i) => { if (/\bOWNER\b/.test(line)) hits.push(`${p}:${i + 1}: ${line.trim().slice(0, 100)}`); });
  }
})('.');
if (hits.length) { console.error('Refusing to publish: replace the OWNER placeholder first:\n' + hits.join('\n')); process.exit(1); }
console.log('release check ok');
