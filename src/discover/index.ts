import { attachQueryParams } from './patterns.js';
import { attachGuards } from './guards.js';
import { closeSync, existsSync, openSync, readFileSync, readSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import type { Endpoint } from '../types.js';
import { compileCustomRules, scanCode, type CustomRuleFile } from './code.js';
import { mergeEndpoints } from './merge.js';
import { attachBodies, type BodyStats } from './models.js';
import { compareKey } from './paths.js';
import { loadSpecFile, sniffSpec } from './specs.js';
import { walkRepo } from './walk.js';

export interface DiscoverOptions {
  root: string;
  exclude?: string[];
  includeTests?: boolean;
  heuristic?: boolean;       // also test low-confidence "looks like a route" candidates
  codeScan?: boolean;        // default true
  rulesFile?: string;
  baseUrlPath?: string;
  prefix?: string;           // prepended to code-only routes (mount prefix the extractors cannot see)
}

export interface Discovery {
  root: string;
  endpoints: Endpoint[];
  specs: { file: string; kind: string; endpoints: number }[];
  filesScanned: number;
  frameworks: Record<string, number>;
  hints: string[];
  warnings: string[];
  lowConfidenceCandidates: number;
  skippedTestFiles: number;
  bodies: BodyStats;
}

const head = (abs: string, n = 4096): string => {
  const fd = openSync(abs, 'r');
  try { const b = Buffer.alloc(n); const len = readSync(fd, b, 0, n, 0); return b.toString('utf8', 0, len); } finally { closeSync(fd); }
};

export function discoverEndpoints(o: DiscoverOptions): Discovery {
  const warnings: string[] = [];
  const root = realpathSync(o.root);
  const walked = walkRepo({ root, exclude: o.exclude, includeTests: o.includeTests, maxFileBytes: 5_000_000 });
  if (walked.truncated) warnings.push('repository is very large: scan stopped at the file limit');

  const specs: Discovery['specs'] = [];
  const all: Endpoint[] = [];
  for (const f of walked.files) {
    if (!['json', 'yaml', 'yml'].includes(f.ext)) continue;
    let kind;
    try { kind = sniffSpec(head(f.abs), f.ext); } catch { continue; }
    if (!kind) continue;
    try {
      const s = loadSpecFile(f.abs, f.rel, kind, o.baseUrlPath ?? '');
      specs.push({ file: s.file, kind: s.kind, endpoints: s.endpoints.length });
      all.push(...s.endpoints);
    } catch (e) { warnings.push(`could not parse ${f.rel} as ${kind}: ${(e as Error).message}`); }
  }

  let frameworks: Record<string, number> = {}, hints: string[] = [], filesScanned = 0, lowConfidenceCandidates = 0;
  if (o.codeScan !== false) {
    let extra;
    const rulesPath = o.rulesFile ?? (existsSync(join(root, 'authprobe.rules.json')) ? join(root, 'authprobe.rules.json') : undefined);
    if (rulesPath) {
      try { extra = compileCustomRules(JSON.parse(readFileSync(rulesPath, 'utf8')) as CustomRuleFile); }
      catch (e) { warnings.push(`custom rules file ignored (${rulesPath}): ${(e as Error).message}`); }
    }
    const scan = scanCode(walked.files, { extraRules: extra });
    const withPrefix = (e: Endpoint): Endpoint => {
      if (!o.prefix) return e;
      const p = '/' + [o.prefix, e.path].map((x) => x.replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/');
      return { ...e, path: p, requestPath: p.replace(/\{[^}]+\}/g, '1') };
    };
    all.push(...scan.endpoints.map(withPrefix));
    const known = new Set([...all].map((e) => `${e.method} ${compareKey(e.path)}`));
    const fresh = scan.heuristic.filter((e) => !known.has(`${e.method} ${compareKey(e.path)}`));
    if (o.heuristic) all.push(...fresh.map(withPrefix)); else lowConfidenceCandidates = fresh.length;
    frameworks = scan.frameworks; hints = scan.hints; filesScanned = scan.scanned;
  }
  const endpoints = mergeEndpoints(all);
  if (o.codeScan !== false) attachGuards(walked.files, endpoints, (f) => { try { return readFileSync(f.abs, 'utf8'); } catch { return undefined; } });
  if (o.codeScan !== false) attachQueryParams(walked.files, endpoints, (f) => { try { return readFileSync(f.abs, 'utf8'); } catch { return undefined; } });
  const bodies = o.codeScan === false ? { fromSource: 0, inferred: 0, unknown: 0, unknownEndpoints: [] } : attachBodies(walked.files, endpoints, root);
  if (!endpoints.length) warnings.push('no endpoints found: no OpenAPI/Swagger/Postman file and no recognised route definitions (try --heuristic, add authprobe.rules.json, or pass --openapi/--endpoints)');
  return { root, endpoints, specs, filesScanned, frameworks, hints, warnings, lowConfidenceCandidates, skippedTestFiles: walked.skippedTests, bodies };
}
