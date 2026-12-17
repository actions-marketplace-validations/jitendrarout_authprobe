import { readdirSync, readFileSync, statSync, existsSync, realpathSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';

export interface WalkFile { abs: string; rel: string; ext: string; name: string; size: number }
export interface WalkOptions { root: string; exclude?: string[]; includeTests?: boolean; maxFileBytes?: number; maxFiles?: number }

const IGNORE_DIRS = new Set([
  'node_modules', '.git', '.hg', '.svn', 'dist', 'build', 'out', 'target', 'vendor', 'bin', 'obj', '.venv', 'venv', '__pycache__', '.tox',
  '.idea', '.vscode', '.gradle', '.next', '.nuxt', 'coverage', '.terraform', 'Pods', '.dart_tool', 'site-packages', 'authprobe-report', '.mypy_cache', '.pytest_cache',
]);
const TEST_DIRS = new Set(['test', 'tests', '__tests__', 'spec', 'specs', 'e2e', 'cypress', '__mocks__', 'testdata', 'testing', 'integration-tests']);
const TEST_FILE = /(\.(test|spec)\.[a-z]+$)|(_test\.(go|py|rb)$)|(^test_.*\.py$)|((Test|Tests|IT)\.(java|kt|cs|scala)$)|(_spec\.rb$)/;

/** True for this tool's own folder, so a pasted copy never scans (and reports) itself. */
function isToolDir(abs: string): boolean {
  try {
    const pj = join(abs, 'package.json');
    if (existsSync(pj) && JSON.parse(readFileSync(pj, 'utf8')).name === 'authprobe') return true;
    if (existsSync(join(abs, 'authprobe.mjs'))) return true;
  } catch { /* unreadable: treat as normal directory */ }
  return false;
}

function gitignoreNames(root: string): Set<string> {
  const out = new Set<string>();
  try {
    for (const raw of readFileSync(join(root, '.gitignore'), 'utf8').split(/\r?\n/)) {
      const l = raw.trim();
      if (!l || l.startsWith('#') || l.startsWith('!') || /[*?[\]]/.test(l)) continue;
      const n = l.replace(/^\/+|\/+$/g, '');
      if (n && !n.includes('/')) out.add(n);
    }
  } catch { /* no .gitignore */ }
  return out;
}

export function walkRepo(o: WalkOptions): { files: WalkFile[]; skippedTests: number; truncated: boolean } {
  const root = realpathSync(o.root);
  const maxBytes = o.maxFileBytes ?? 1_500_000;
  const maxFiles = o.maxFiles ?? 200_000;
  const ignore = new Set([...IGNORE_DIRS, ...gitignoreNames(root), ...(o.exclude ?? []).map((x) => x.replace(/^\.?\/+|\/+$/g, ''))]);
  let selfDir: string | undefined;
  try { selfDir = dirname(realpathSync(process.argv[1] ?? '')); } catch { /* ignore */ }
  const files: WalkFile[] = [];
  let skippedTests = 0;
  let truncated = false;

  // Inside src/main of a JVM project, directory names are Java packages: a package called "testing" or "test" is production code.
  const visit = (dir: string, pkgTree = false) => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (files.length >= maxFiles) { truncated = true; return; }
      const abs = join(dir, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) {
        if (ignore.has(e.name)) continue;
        if (!o.includeTests && !pkgTree && TEST_DIRS.has(e.name)) { skippedTests++; continue; }
        if (isToolDir(abs) || (selfDir && abs === selfDir)) continue;
        const relDir = relative(root, abs).split(sep).join('/');
        if (ignore.has(relDir)) continue;
        visit(abs, pkgTree || (e.name === 'main' && basename(dir) === 'src'));
      } else if (e.isFile()) {
        if (ignore.has(e.name)) continue;
        if (e.name === 'authprobe.mjs') continue; // a pasted copy of this tool never scans itself
        if (!o.includeTests && TEST_FILE.test(e.name)) { skippedTests++; continue; }
        let size = 0;
        try { size = statSync(abs).size; } catch { continue; }
        if (size === 0 || size > maxBytes) continue;
        const dot = e.name.lastIndexOf('.');
        files.push({ abs, rel: relative(root, abs).split(sep).join('/'), ext: dot > 0 ? e.name.slice(dot + 1).toLowerCase() : '', name: basename(e.name), size });
      }
    }
  };
  visit(root);
  return { files, skippedTests, truncated };
}
