import type { Endpoint } from '../types.js';
import { normalizePath } from './paths.js';
import type { WalkFile } from './walk.js';

/**
 * Hand-written routers: no framework call to recognise, the code just compares the request path.
 *   pathname.startsWith("/a/") && pathname.endsWith("/publish")      JS/TS, Java, Kotlin, Dart
 *   path.startswith("/a/") and path.endswith("/publish")             Python
 *   strings.HasPrefix(r.URL.Path, "/a/") && strings.HasSuffix(...)   Go
 *   str_starts_with($path, "/a/") && str_ends_with($path, "/b")      PHP
 *   path.start_with?("/a/") && path.end_with?("/b")                  Ruby
 *   pathname === "/a"   /   "/a" === pathname                        equality on a variable that is named like a path
 * A prefix plus a suffix on the same subject is a route family with one variable segment: /a/{id}/publish.
 */

const SUBJECT = /path|url|uri|route/i;
const Q = `["'\`]`;
// method-style: subject.startsWith("/x")      function-style: HasPrefix(subject, "/x")
const PREFIX_M = new RegExp(String.raw`(?<s>[\w$.]+)\s*\.\s*(?:startsWith|startswith|start_with\?|hasPrefix)\s*\(\s*(?<q>${Q})(?<v>\/[^"'\`\n]*)\k<q>\s*\)`, 'g');
const SUFFIX_M = new RegExp(String.raw`(?<s>[\w$.]+)\s*\.\s*(?:endsWith|endswith|end_with\?|hasSuffix)\s*\(\s*(?<q>${Q})(?<v>\/[^"'\`\n]*)\k<q>\s*\)`, 'g');
const PREFIX_F = new RegExp(String.raw`(?:strings\.HasPrefix|str_starts_with|hasPrefix|startsWith)\s*\(\s*(?<s>[\w$.()]+?)\s*,\s*(?<q>${Q})(?<v>\/[^"'\`\n]*)\k<q>\s*\)`, 'g');
const SUFFIX_F = new RegExp(String.raw`(?:strings\.HasSuffix|str_ends_with|hasSuffix|endsWith)\s*\(\s*(?<s>[\w$.()]+?)\s*,\s*(?<q>${Q})(?<v>\/[^"'\`\n]*)\k<q>\s*\)`, 'g');
const EQ_L = new RegExp(String.raw`(?<s>[\w$.]*(?:path|Path|PATH|pathname|url|URL|uri|route)[\w$.]*)\s*(?:===?|==|\.equals\()\s*(?<q>${Q})(?<v>\/[^"'\`\n\s]*)\k<q>`, 'g');
const EQ_R = new RegExp(String.raw`(?<q>${Q})(?<v>\/[^"'\`\n\s]*)\k<q>\s*(?:===?|==)\s*(?<s>[\w$.]*(?:path|Path|PATH|pathname|url|URL|uri|route)[\w$.]*)`, 'g');
const METHOD_RE = /(?:\bmethod|\.Method|\bverb|REQUEST_METHOD|getMethod\(\))\W{0,12}?(?:===?|==|\.equals\(|\bis\b|\bin\b|:=)\W{0,3}(?:http\.Method|HttpMethod\.|Method\.)?["'`]?(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|Get|Post|Put|Patch|Delete)\b/;

const norm = (s: string): string => s.replace(/[\s$]/g, '');
const isComment = (line: string): boolean => { const t = line.trimStart(); return t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('--') || (t.startsWith('#') && !t.startsWith('#[')); };
const lineOf = (text: string, index: number): number => { let n = 1; for (let i = text.indexOf('\n'); i !== -1 && i < index; i = text.indexOf('\n', i + 1)) n++; return n; };
const lineText = (text: string, index: number): string => text.slice(text.lastIndexOf('\n', index) + 1, (text.indexOf('\n', index) + 1 || text.length + 1) - 1);

interface Hit { idx: number; end: number; subject: string; value: string }
function collect(text: string, res: RegExp[]): Hit[] {
  const out: Hit[] = [];
  for (const re of res) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (!m.groups || isComment(lineText(text, m.index))) continue;
      if (!SUBJECT.test(m.groups.s) && !/^(?:p|u|r)$/.test(m.groups.s)) continue;
      out.push({ idx: m.index, end: m.index + m[0].length, subject: norm(m.groups.s), value: m.groups.v });
    }
  }
  return out.sort((a, b) => a.idx - b.idx);
}

/** The HTTP method written in the same condition as a route comparison (its own line or lines, plus a neighbour when the condition continues across lines). */
function methodNear(text: string, from: number, to: number): string | undefined {
  let a = text.lastIndexOf('\n', from) + 1;
  let b = text.indexOf('\n', to); if (b === -1) b = text.length;
  const continues = /(?:&&|\|\||\band\b|\bor\b|\()\s*$/;
  const prevStart = text.lastIndexOf('\n', a - 2) + 1;
  if (a > 0 && continues.test(text.slice(prevStart, a - 1))) a = prevStart;
  if (continues.test(text.slice(text.lastIndexOf('\n', b - 1) + 1, b))) { const nb = text.indexOf('\n', b + 1); b = nb === -1 ? text.length : nb; }
  const m = METHOD_RE.exec(text.slice(a, b));
  return m ? m[1].toUpperCase() : undefined;
}

const cleanPath = (p: string): string | null => {
  if (/\s/.test(p) || p.length > 160) return null;
  const n = normalizePath(p);
  return n && n !== '/' ? n : null;
};

export interface HandRolled { method: string; path: string; line: number; confidence: 'medium' | 'low'; methodGuessed: boolean }

export function scanHandRolled(text: string): HandRolled[] {
  const out = new Map<string, HandRolled>();
  const add = (method: string | undefined, path: string | null, idx: number, confidence: 'medium' | 'low') => {
    if (!path) return;
    const m = method ?? 'GET';
    const key = `${m} ${path}`;
    if (!out.has(key)) out.set(key, { method: m, path, line: lineOf(text, idx), confidence, methodGuessed: method === undefined });
  };
  const prefixes = collect(text, [PREFIX_M, PREFIX_F]);
  const suffixes = collect(text, [SUFFIX_M, SUFFIX_F]);
  const usedSuffix = new Set<Hit>();
  for (const p of prefixes) {
    const s = suffixes.find((x) => x.subject === p.subject && Math.abs(x.idx - p.idx) <= 260 && !usedSuffix.has(x));
    const base = p.value.endsWith('/') ? p.value : p.value + '/';
    if (s) {
      usedSuffix.add(s);
      add(methodNear(text, Math.min(p.idx, s.idx), Math.max(p.end, s.end)), cleanPath(`${base}{id}${s.value}`), Math.min(p.idx, s.idx), 'medium');
    } else if (p.value.endsWith('/') && p.value.length > 1) {
      // a prefix on its own is a family of routes, not one route: kept as a low-confidence candidate (--heuristic)
      add(methodNear(text, p.idx, p.end), cleanPath(`${p.value}{id}`), p.idx, 'low');
    }
  }
  for (const hit of collect(text, [EQ_L, EQ_R])) add(methodNear(text, hit.idx, hit.end), cleanPath(hit.value), hit.idx, 'medium');
  return [...out.values()];
}

const mk = (r: HandRolled, rel: string): Endpoint => ({
  method: r.method, path: r.path, requestPath: r.path.replace(/\{[^}]+\}/g, '1'), public: false, scopes: [], sources: ['code'],
  refs: [{ source: 'code', file: rel, line: r.line, framework: 'hand-rolled router', confidence: r.confidence }], location: { file: rel, line: r.line }, confidence: r.confidence,
});

export function endpointsFromHandRolled(file: WalkFile, text: string): { found: Endpoint[]; candidates: Endpoint[]; guessedMethod: number } {
  const found: Endpoint[] = [], candidates: Endpoint[] = []; let guessedMethod = 0;
  for (const r of scanHandRolled(text)) {
    if (r.methodGuessed) guessedMethod++;
    (r.confidence === 'medium' ? found : candidates).push(mk(r, file.rel));
  }
  return { found, candidates, guessedMethod };
}

// ---------- query parameters the handler reads ----------
const QUERY_PATTERNS: RegExp[] = [
  /\b(?:searchParams|params|query|qs|urlParams|queryParams|url\.searchParams)\s*\.\s*get\(\s*["'`]([A-Za-z_][\w.-]{0,40})["'`]/g,
  /\b(?:req|request|ctx|c)\s*\.\s*query\s*(?:\.\s*([A-Za-z_]\w{0,40})|\[\s*["'`]([A-Za-z_][\w.-]{0,40})["'`]\s*\])/g,
  /\brequest\s*\.\s*(?:args|GET|query_params)\s*(?:\.\s*get\(\s*|\[\s*)["']([A-Za-z_][\w.-]{0,40})["']/g,
  /\bURL\.Query\(\)\.Get\(\s*"([A-Za-z_][\w.-]{0,40})"/g,
  /\bc\.(?:DefaultQuery|Query|GetQuery)\(\s*"([A-Za-z_][\w.-]{0,40})"/g,
  /\$_GET\s*\[\s*["']([A-Za-z_][\w.-]{0,40})["']\s*\]/g,
  /\$request\s*->\s*query\(\s*["']([A-Za-z_][\w.-]{0,40})["']/g,
  /\bgetParameter\(\s*"([A-Za-z_][\w.-]{0,40})"\s*\)/g,
];

export function queryParamsIn(text: string): string[] {
  const out = new Set<string>();
  for (const re of QUERY_PATTERNS) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) { const name = m.slice(1).find((x) => x !== undefined); if (name) out.add(name); if (out.size >= 8) return [...out]; }
  }
  return [...out];
}

/** A sample value that is plausible for the parameter's name (the point is to get past validation to the auth layer). */
export function sampleQueryValue(name: string): string {
  if (/(^|_|-)(id|ids|page|limit|offset|size|count|top|skip|take|year|month|day|age|n)$|^(id|page|limit|offset|size|count)/i.test(name) || /Id$/.test(name)) return '1';
  if (/date|since|until|^from$|^to$|^start$|^end$/i.test(name)) return '2024-01-01';
  if (/email/i.test(name)) return 'test@example.com';
  return 'authprobe';
}

/**
 * Gives each code-discovered endpoint the query parameters its handler reads. The handler is taken to be the code from the route's line up to the
 * next route in the same file (at most 60 lines), which is right for inline handlers and harmlessly finds nothing for handlers defined elsewhere.
 */
export function attachQueryParams(files: WalkFile[], endpoints: Endpoint[], read: (f: WalkFile) => string | undefined): number {
  const byFile = new Map<string, Endpoint[]>();
  for (const e of endpoints) if (e.location && (e.sources ?? []).includes('code')) byFile.set(e.location.file, [...(byFile.get(e.location.file) ?? []), e]);
  const fileByRel = new Map(files.map((f) => [f.rel, f]));
  let attached = 0;
  for (const [rel, list] of byFile) {
    const f = fileByRel.get(rel); const text = f && read(f); if (!text) continue;
    const lines = text.split('\n');
    const starts = [...new Set(list.map((e) => e.location!.line))].sort((a, b) => a - b);
    for (const e of list) {
      const start = e.location!.line;
      const next = starts.find((x) => x > start) ?? lines.length + 1;
      const block = lines.slice(start - 1, Math.min(next - 1, start + 59)).join('\n');
      const names = queryParamsIn(block);
      if (names.length) { e.requiredQuery = [...new Set([...(e.requiredQuery ?? []), ...names])]; attached++; }
    }
  }
  return attached;
}
