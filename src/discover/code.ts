import { readFileSync } from 'node:fs';
import type { Endpoint } from '../types.js';
import { CODE_EXTS, HINTS, RULES, type Conf, type Rule } from './rules.js';
import { joinPaths, normalizePath } from './paths.js';
import type { WalkFile } from './walk.js';
import { resolveRoutes } from './resolve.js';
import { endpointsFromHandRolled } from './patterns.js';

export interface CustomRuleFile {
  rules: Array<{ framework?: string; extensions?: string[]; files?: string; pattern: string; method?: string; confidence?: Conf; flags?: string }>;
}

export function compileCustomRules(def: CustomRuleFile): Rule[] {
  return def.rules.map((r, i) => {
    const re = new RegExp(r.pattern, (r.flags ?? '').replace(/[gy]/g, '') + 'g' + (r.flags?.includes('m') ? '' : 'm'));
    return {
      framework: r.framework ?? `custom-${i + 1}`, exts: r.extensions?.map((e) => e.toLowerCase().replace(/^\./, '')),
      files: r.files ? new RegExp(r.files) : undefined, re, confidence: r.confidence ?? 'medium',
      map: (g) => (g.path === undefined ? [] : [{ method: (g.method ?? r.method ?? 'GET').toUpperCase(), path: g.path }]),
    };
  });
}

const isCommentLine = (line: string): boolean => {
  const t = line.trimStart();
  return t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('--') || t.startsWith('<!--') || (t.startsWith('#') && !t.startsWith('#['));
};
const looksBinary = (s: string): boolean => s.slice(0, 1000).includes('\0');

const FS_PREFIX = /^\/(?:usr|etc|var|tmp|home|opt|dev|proc|bin|lib|mnt|Users|sys|run|srv)\b/;
const FILE_SUFFIX = /\.(?:js|ts|py|json|html?|css|png|jpe?g|gif|svg|md|txt|ya?ml|xml|log|sock|so|dll|exe|jar|map|ico|woff2?|csv)$/i;
const HEUR_VERB = /\b(get|post|put|patch|delete|route|mapping|handle|handler|endpoint|router|controller|request)\b/i;
const HEUR_PATH = /["'`](\/[A-Za-z0-9_\-./{}:<>*[\]$]{1,120})["'`]/g;

export interface CodeScan {
  endpoints: Endpoint[];
  heuristic: Endpoint[];
  frameworks: Record<string, number>;
  hints: string[];
  scanned: number;
}

const lineOf = (text: string, index: number): number => {
  let n = 1;
  for (let i = text.indexOf('\n'); i !== -1 && i < index; i = text.indexOf('\n', i + 1)) n++;
  return n;
};

export function scanCode(files: WalkFile[], opts: { extraRules?: Rule[] }): CodeScan {
  const rules = [...RULES, ...(opts.extraRules ?? [])];
  const found = new Map<string, Endpoint>();
  const heur = new Map<string, Endpoint>();
  const frameworks: Record<string, number> = {};
  const hints = new Set<string>();
  let scanned = 0;
  const resolved = resolveRoutes(files);

  for (const f of files) {
    const skipFw = resolved.skip.get(f.rel);
    const applicable = rules.filter((r) => !skipFw?.has(r.framework) && ((r.exts && r.exts.includes(f.ext)) || (r.files && r.files.test(f.name))));
    const hintRules = HINTS.filter((h) => (h.exts && h.exts.includes(f.ext)) || (h.files && h.files.test(f.name)));
    const candidate = applicable.length || hintRules.length || CODE_EXTS.has(f.ext) || resolved.byFile.has(f.rel);
    if (!candidate || (CODE_EXTS.has(f.ext) && f.size > 1_500_000)) continue;
    let text: string;
    try { text = readFileSync(f.abs, 'utf8'); } catch { continue; }
    if (looksBinary(text)) continue;
    scanned++;

    // collect events from every rule, in source order
    const events: Array<{ idx: number; rule: Rule; emits: ReturnType<Rule['map']> }> = [];
    for (const rule of applicable) {
      rule.re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = rule.re.exec(text))) {
        if (m[0].length === 0) { rule.re.lastIndex++; continue; }
        const ls = text.lastIndexOf('\n', m.index) + 1;
        if (isCommentLine(text.slice(ls, text.indexOf('\n', m.index) === -1 ? undefined : text.indexOf('\n', m.index)))) continue;
        const emits = rule.map((m.groups ?? {}) as Record<string, string | undefined>, { text, start: m.index, end: m.index + m[0].length });
        if (emits.length) events.push({ idx: m.index, rule, emits });
      }
    }
    events.sort((a, b) => a.idx - b.idx);
    const prefix: Record<string, string> = {};
    for (const ev of events) {
      for (const e of ev.emits) {
        if ('prefix' in e) { prefix[ev.rule.framework.split('/')[0]] = e.prefix; continue; }
        const pre = prefix[ev.rule.framework.split('/')[0]] ?? '';
        const path = joinPaths(pre, e.path) ?? null;
        if (path === null) continue;
        const key = `${e.method} ${path}|${f.rel}`;
        if (found.has(key)) continue;
        const line = lineOf(text, ev.idx);
        frameworks[ev.rule.framework] = (frameworks[ev.rule.framework] ?? 0) + 1;
        found.set(key, {
          method: e.method, path, requestPath: path.replace(/\{[^}]+\}/g, '1'), public: false, scopes: [], sources: ['code'],
          refs: [{ source: 'code', file: f.rel, line, framework: ev.rule.framework, confidence: ev.rule.confidence }],
          location: { file: f.rel, line }, confidence: ev.rule.confidence,
        });
      }
    }

    for (const r of resolved.byFile.get(f.rel) ?? []) {
      const key = `${r.method} ${r.path}|${f.rel}`;
      if (found.has(key)) continue;
      frameworks[r.framework] = (frameworks[r.framework] ?? 0) + 1;
      found.set(key, {
        method: r.method, path: r.path, requestPath: r.path.replace(/\{[^}]+\}/g, '1'), public: r.public ?? false, restricted: r.restricted || undefined, scopes: [], sources: ['code'],
        refs: [{ source: 'code', file: f.rel, line: r.line, framework: r.framework, confidence: r.confidence }], location: { file: f.rel, line: r.line }, confidence: r.confidence,
        ...(r.roles?.length ? { roles: r.roles } : {}), ...(r.authAnnotations?.length ? { authAnnotations: r.authAnnotations } : {}),
        ...(r.requiredHeaders?.length ? { requiredHeaders: r.requiredHeaders } : {}), ...(r.consumes?.length ? { consumes: r.consumes } : {}),
      });
    }

    for (const h of hintRules) {
      h.re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = h.re.exec(text))) { if (m[0].length === 0) { h.re.lastIndex++; continue; } hints.add(`${h.note(m)} [${f.rel}]`); if (hints.size > 25) break; }
    }

    if (CODE_EXTS.has(f.ext)) {
      // hand-written routers (path.startsWith(...) && path.endsWith(...), path === "/x"): no framework call to match, so they get their own pass
      const hr = endpointsFromHandRolled(f, text);
      for (const e of hr.found) {
        const key = `${e.method} ${e.path}|${f.rel}`;
        if (found.has(key)) continue;
        frameworks['hand-rolled router'] = (frameworks['hand-rolled router'] ?? 0) + 1;
        found.set(key, e);
      }
      if (hr.guessedMethod) hints.add(`${hr.guessedMethod} hand-rolled route(s) name no HTTP method in their condition, so GET is assumed; correct them with --endpoints if they are not GET [${f.rel}]`);
      for (const e of hr.candidates) { const key = `${e.method} ${e.path}`; if (!heur.has(key)) heur.set(key, { ...e, sources: ['heuristic'], refs: (e.refs ?? []).map((r) => ({ ...r, source: 'heuristic' as const })) }); }
      const lines = text.split('\n');
      lines.forEach((line, i) => {
        if (isCommentLine(line) || !HEUR_VERB.test(line)) return;
        for (const m of line.matchAll(HEUR_PATH)) {
          if (FS_PREFIX.test(m[1]) || FILE_SUFFIX.test(m[1])) continue;
          const path = normalizePath(m[1]);
          if (!path || path === '/') continue;
          const verb = /\b(get|post|put|patch|delete)\b/i.exec(line)?.[1] ?? 'GET';
          const key = `${verb.toUpperCase()} ${path}`;
          if (heur.has(key)) continue;
          heur.set(key, {
            method: verb.toUpperCase(), path, requestPath: path.replace(/\{[^}]+\}/g, '1'), public: false, scopes: [], sources: ['heuristic'],
            refs: [{ source: 'heuristic', file: f.rel, line: i + 1, confidence: 'low' }], location: { file: f.rel, line: i + 1 }, confidence: 'low',
          });
        }
      });
    }
  }
  return { endpoints: [...found.values()], heuristic: [...heur.values()], frameworks, hints: [...hints], scanned };
}
