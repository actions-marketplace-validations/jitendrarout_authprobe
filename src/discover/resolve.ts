import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { joinPaths } from './paths.js';
import type { WalkFile } from './walk.js';

/**
 * Semantic route resolution that regex rules cannot do on their own:
 *  - Java/Kotlin: class + method mappings with array values, constants (Cls.CONST, "a" + B), Spring / JAX-RS / Micronaut,
 *    auth annotations (method level wins over class level), required header parameters, consumes.
 *  - JS/TS: routes on any router variable, and router mount prefixes (app.use('/api', router)) across files.
 *  - Python: Flask Blueprint url_prefix, FastAPI APIRouter prefix and include_router/register_blueprint prefixes, f-strings.
 */
export interface Resolved {
  method: string; path: string; line: number; framework: string; confidence: 'high' | 'medium';
  public?: boolean; restricted?: boolean; roles?: string[]; authAnnotations?: string[];
  requiredHeaders?: string[]; consumes?: string[];
}
export interface ResolveResult { byFile: Map<string, Resolved[]>; skip: Map<string, Set<string>>; nestGlobalPrefix: string }

const JS_EXT = new Set(['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx']);
const JVM_EXT = new Set(['java', 'kt', 'kts', 'groovy', 'scala']);
const VERBS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];

// ---------- small text utilities ----------
function matchParen(t: string, open: number): number {
  const o = t[open]; const c = o === '(' ? ')' : o === '{' ? '}' : ']';
  let d = 0, q = '';
  for (let i = open; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '\\') i++; else if (ch === q) q = ''; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { q = ch; continue; }
    if (ch === o) d++; else if (ch === c && --d === 0) return i;
  }
  return -1;
}
function splitTop(s: string): string[] {
  const out: string[] = []; let d = 0, q = '', cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { cur += ch; if (ch === '\\') { cur += s[++i] ?? ''; } else if (ch === q) q = ''; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { q = ch; cur += ch; continue; }
    if ('({['.includes(ch)) d++; else if (')}]'.includes(ch)) d--;
    if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
const lineAt = (t: string, i: number): number => { let n = 1; for (let k = t.indexOf('\n'); k !== -1 && k < i; k = t.indexOf('\n', k + 1)) n++; return n; };
const cat = (...p: Array<string | undefined>): string => { const j = p.filter((x): x is string => !!x).map((x) => x.replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/'); return j ? '/' + j : ''; };

// ---------- constants and string expressions ----------
type Consts = Record<string, string>;

export function evalStr(expr: string, consts: Consts): string | null {
  const s = expr.trim(); let i = 0; let out = '';
  const lookup = (n: string): string | null => {
    if (n in consts) return consts[n];
    const parts = n.split('.');
    return consts[parts.slice(-2).join('.')] ?? consts[parts[parts.length - 1]] ?? null;
  };
  const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
  for (;;) {
    ws(); if (i >= s.length) return out;
    const pm = /^[fFrRbBuU]{0,2}(?=["'`])/.exec(s.slice(i));
    const prefix = pm ? pm[0] : ''; const qc = s[i + prefix.length];
    let term: string | null;
    if (qc === '"' || qc === "'" || qc === '`') {
      let j = i + prefix.length + 1; let body = '';
      while (j < s.length && s[j] !== qc) { if (s[j] === '\\') { body += s[j + 1] ?? ''; j += 2; continue; } body += s[j++]; }
      if (j >= s.length) return null;
      i = j + 1;
      if (/f/i.test(prefix) || qc === '`') body = body.replace(/\$?\{\s*([\w.$]+)\s*\}/g, (m0, n: string) => lookup(n) ?? `{${n.split('.').pop()}}`);
      term = body;
    } else {
      const im = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*/.exec(s.slice(i));
      if (!im) return null;
      term = lookup(im[0]); if (term === null) return null;
      i += im[0].length;
    }
    out += term; ws();
    if (s[i] === '+') { i++; continue; }
    return i >= s.length ? out : null;
  }
}

function listOf(v: string, consts: Consts): string[] {
  let x = v.trim();
  const wrap = /^(?:arrayOf|listOf|setOf|mutableListOf)\s*\(/.exec(x);
  if (wrap) x = '{' + x.slice(wrap[0].length, x.lastIndexOf(')')) + '}';
  if (x.startsWith('{') || x.startsWith('[')) x = x.slice(1, -1);
  return splitTop(x).map((e) => evalStr(e, consts)).filter((e): e is string => e !== null);
}

function collectConsts(texts: Map<string, { ext: string; text: string }>): Consts {
  const raw: Array<[string, string, string]> = [];
  for (const { ext, text } of texts.values()) {
    if (JVM_EXT.has(ext)) {
      const classes = [...text.matchAll(/\b(?:class|object|interface)\s+(\w+)/g)].map((m) => ({ n: m[1], i: m.index ?? 0 }));
      for (const m of text.matchAll(/(?:static\s+final\s+(?:String\s+)?|const\s+val\s+|final\s+String\s+)(\w+)\s*(?::\s*String\s*)?=\s*([^;\n]+)/g)) {
        const cls = [...classes].reverse().find((c) => c.i < (m.index ?? 0))?.n ?? '';
        raw.push([cls, m[1], m[2]]);
      }
    } else if (ext === 'py') {
      for (const m of text.matchAll(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/gm)) raw.push(['', m[1], m[2]]);
      // class-level / annotated settings, e.g. pydantic `API_V1_STR: str = "/api/v1"`
      for (const m of text.matchAll(/^[ \t]*([A-Z][A-Z0-9_]*)\s*(?::[^=\n]+)?=\s*((["'])[^\n]*\3)\s*(?:#.*)?$/gm)) raw.push(['', m[1], m[2]]);
    } else if (JS_EXT.has(ext)) {
      for (const m of text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([^;\n]+)/g)) raw.push(['', m[1], m[2]]);
    }
  }
  const consts: Consts = {};
  for (let pass = 0; pass < 4; pass++) {
    for (const [cls, name, expr] of raw) {
      const v = evalStr(expr, consts);
      if (v !== null) { consts[name] = v; if (cls) consts[`${cls}.${name}`] = v; }
    }
  }
  return consts;
}

// ---------- Java / Kotlin ----------
const CLIENT_ANNOTATIONS = new Set(['RegisterRestClient', 'FeignClient', 'Client', 'RegisterClientHeaders', 'HttpExchange']);
interface Ann { name: string; args: string; start: number; end: number }
const AUTH_PUBLIC = new Set(['UnAuthenticated', 'Unauthenticated', 'PermitAll', 'Anonymous', 'AnonymousAllowed', 'NoAuth', 'PublicApi']);
const AUTH_PROTECTED = new Set(['Authenticated', 'RolesAllowed', 'PreAuthorize', 'PostAuthorize', 'Secured', 'AppIdAllowList', 'ValidRoles', 'DenyAll']);
const PRIVILEGED_ROLE = /admin|super|root|manage|internal|staff|operator|owner/i;

interface AuthDecision { public: boolean; roles: string[]; names: string[] }
function authOf(anns: Ann[], consts: Consts): AuthDecision | null {
  const names: string[] = []; const roles: string[] = []; let pub = false; let prot = false;
  for (const a of anns) {
    if (AUTH_PUBLIC.has(a.name)) { pub = true; names.push(a.name); continue; }
    if (!AUTH_PROTECTED.has(a.name)) continue;
    prot = true; names.push(a.name);
    if (a.name === 'PreAuthorize' || a.name === 'PostAuthorize') {
      if (/permitAll\s*\(\)/.test(a.args)) { pub = true; prot = false; }
      for (const m of a.args.matchAll(/(?:hasRole|hasAnyRole|hasAuthority|hasAnyAuthority|hasScope|hasAnyScope)\s*\(([^)]*)\)/g)) for (const r of m[1].matchAll(/['"]([^'"]+)['"]/g)) roles.push(r[1]);
    } else if (a.name === 'Secured' && /IS_AUTHENTICATED_ANONYMOUSLY/.test(a.args)) { pub = true; prot = false; }
    else for (const r of listOf(a.args.replace(/^\s*(?:value|roles)\s*=\s*/, ''), consts)) roles.push(r);
  }
  if (!pub && !prot) return null;
  return { public: pub && !prot, roles: [...new Set(roles.map((r) => r.replace(/^ROLE_/, '')))], names };
}

function scanAnnotations(text: string): Ann[] {
  const out: Ann[] = []; const re = /@([A-Za-z_][\w.]*)/g; let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const ls = text.lastIndexOf('\n', m.index) + 1; const lead = text.slice(ls, m.index).trim();
    if (lead.startsWith('//') || lead.startsWith('*') || lead.startsWith('/*')) continue;
    let end = m.index + m[0].length; let args = '';
    const nx = /^\s*\(/.exec(text.slice(end));
    if (nx) { const open = end + nx[0].length - 1; const close = matchParen(text, open); if (close < 0) continue; args = text.slice(open + 1, close); end = close + 1; re.lastIndex = end; }
    out.push({ name: m[1].split('.').pop()!, args, start: m.index, end });
  }
  return out;
}

function namedArgs(args: string): { pos: string[]; named: Record<string, string> } {
  const pos: string[] = []; const named: Record<string, string> = {};
  for (const part of splitTop(args)) { const m = /^([A-Za-z_]\w*)\s*=\s*([\s\S]+)$/.exec(part); if (m) named[m[1]] = m[2]; else pos.push(part); }
  return { pos, named };
}
const pathsOf = (args: string, consts: Consts): string[] => {
  const { pos, named } = namedArgs(args);
  const v = named.value ?? named.path ?? named.uri ?? pos[0];
  return v === undefined ? [] : listOf(v, consts);
};

function resolveJvm(rel: string, text: string, consts: Consts): Resolved[] {
  const anns = scanAnnotations(text); if (!anns.length) return [];
  const micronaut = /io\.micronaut/.test(text);
  // group consecutive annotations of one declaration
  const groups: Ann[][] = [];
  for (const a of anns) {
    const g = groups[groups.length - 1];
    if (g && /^\s*$/.test(text.slice(g[g.length - 1].end, a.start))) g.push(a); else groups.push([a]);
  }
  // class ranges
  const classes: Array<{ name: string; start: number; end: number; bases: string[]; auth: AuthDecision | null; group?: Ann[]; client?: boolean }> = [];
  for (const m of text.matchAll(/(?<![.\w])(?:class|interface|object)\s+(\w+)/g)) {
    let i = (m.index ?? 0) + m[0].length; let d = 0;
    for (; i < text.length; i++) { const ch = text[i]; if (ch === '(') d++; else if (ch === ')') d--; else if (d === 0 && (ch === '{' || ch === ';')) break; }
    if (text[i] !== '{') continue;
    const close = matchParen(text, i);
    classes.push({ name: m[1], start: m.index ?? 0, end: close < 0 ? text.length : close, bases: [], auth: null });
  }
  const classAt = (pos: number) => classes.filter((c) => c.start < pos && pos < c.end).sort((a, b) => b.start - a.start)[0];
  const methodGroups: Array<{ g: Ann[]; cls?: (typeof classes)[number] }> = [];
  for (const g of groups) {
    const after = text.slice(g[g.length - 1].end, g[g.length - 1].end + 220);
    const prevCh = text.slice(0, g[0].start).trimEnd().slice(-1);
    if (prevCh === '(' || prevCh === ',') continue; // parameter annotations
    const cm = /^\s*(?:(?:public|private|protected|internal|final|abstract|open|sealed|static|data|enum)\s+)*(?:class|interface|object)\s+(\w+)/.exec(after);
    if (cm) {
      const c = classes.find((x) => x.name === cm[1] && x.start >= g[g.length - 1].end - 1 && x.start <= g[g.length - 1].end + 220);
      if (!c) continue;
      c.group = g;
      // Declarative HTTP *clients* (Quarkus @RegisterRestClient, Spring Cloud @FeignClient, Micronaut @Client) use the same verb/path annotations for outgoing calls.
      if (g.some((a) => CLIENT_ANNOTATIONS.has(a.name))) c.client = true;
      for (const a of g) {
        if (a.name === 'RequestMapping' || a.name === 'Path' || (micronaut && a.name === 'Controller')) c.bases.push(...pathsOf(a.args, consts));
      }
      c.auth = authOf(g, consts);
    } else methodGroups.push({ g, cls: classAt(g[0].start) });
  }

  const out: Resolved[] = [];
  if (/import\s+retrofit2\.http\b/.test(text)) return out; // Retrofit interfaces describe outgoing calls
  for (const { g, cls } of methodGroups) {
    if (cls?.client) continue;
    const verbs: Array<{ m: string; paths: string[]; fw: string; at: number; consumes: string[] }> = [];
    let jaxPath: string[] | undefined; let jaxVerb: Ann | undefined;
    for (const a of g) {
      const mm = /^(Get|Post|Put|Patch|Delete)Mapping$/.exec(a.name);
      if (mm) { verbs.push({ m: mm[1].toUpperCase(), paths: pathsOf(a.args, consts), fw: 'spring', at: a.start, consumes: consumesOf(a.args, consts) }); continue; }
      if (a.name === 'RequestMapping') {
        const { named } = namedArgs(a.args);
        const ms = [...(named.method ?? '').matchAll(/\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)].map((x) => x[1]);
        for (const mth of ms.length ? ms : ['GET']) verbs.push({ m: mth, paths: pathsOf(a.args, consts), fw: 'spring', at: a.start, consumes: consumesOf(a.args, consts) });
        continue;
      }
      if (/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/.test(a.name)) { jaxVerb = a; continue; }
      if (a.name === 'Path') { jaxPath = pathsOf(a.args, consts); continue; }
      if (micronaut && /^(Get|Post|Put|Patch|Delete|Head|Options)$/.test(a.name)) verbs.push({ m: a.name.toUpperCase(), paths: pathsOf(a.args, consts), fw: 'micronaut', at: a.start, consumes: consumesOf(a.args, consts) });
    }
    if (jaxVerb) verbs.push({ m: jaxVerb.name, paths: jaxPath ?? [], fw: 'jax-rs', at: jaxVerb.start, consumes: [] });
    if (!verbs.length) continue;
    const consumesJax = g.filter((a) => a.name === 'Consumes').flatMap((a) => listOf(a.args, consts));
    const auth = authOf(g, consts) ?? cls?.auth ?? null;
    const last = g[g.length - 1];
    const sig = signatureAfter(text, last.end);
    const headers = requiredHeaders(sig, consts);
    const bases = cls?.bases.length ? cls.bases : [''];
    for (const v of verbs) {
      for (const base of bases) for (const p of v.paths.length ? v.paths : ['']) {
        const path = joinPaths(base, p) ?? null; if (path === null) continue;
        out.push({
          method: v.m, path, line: lineAt(text, v.at), framework: v.fw, confidence: 'high',
          ...(auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {}),
          ...(headers.length ? { requiredHeaders: headers } : {}),
          ...((v.consumes.length ? v.consumes : consumesJax).length ? { consumes: v.consumes.length ? v.consumes : consumesJax } : {}),
        });
      }
    }
  }
  return out;
}
const consumesOf = (args: string, consts: Consts): string[] => { const v = namedArgs(args).named.consumes; return v ? listOf(v, consts) : []; };

function signatureAfter(text: string, from: number): string {
  const open = text.indexOf('(', from); if (open < 0) return '';
  const nextDecl = text.slice(from, open);
  if (/[;{}]/.test(nextDecl)) return ''; // not a method signature
  const close = matchParen(text, open);
  return close < 0 ? '' : text.slice(open + 1, close);
}

function requiredHeaders(sig: string, consts: Consts): string[] {
  const out: string[] = [];
  const params = splitTop(sig);
  for (const p of params) {
    const rh = /@RequestHeader(?:\s*\(([^)]*)\))?/.exec(p);
    if (rh) {
      const a = namedArgs(rh[1] ?? ''); const name = a.named.value ?? a.named.name ?? a.pos[0];
      const n = name ? evalStr(name, consts) : /(\w+)\s*[:,)]|\s(\w+)\s*$/.exec(p)?.[1] ?? null;
      const optional = /required\s*=\s*false/.test(rh[1] ?? '') || /defaultValue/.test(rh[1] ?? '') || /\?\s*(?:=|$)/.test(p.replace(/@RequestHeader(?:\s*\([^)]*\))?/, ''));
      if (n && !optional) out.push(n);
      continue;
    }
    const hp = /@HeaderParam\s*\(\s*(?:value\s*=\s*)?["']([^"']+)["']\s*\)/.exec(p);
    if (hp && /@(NotNull|NotEmpty|NotBlank)\b/.test(p)) out.push(hp[1]);
  }
  return [...new Set(out)];
}

// ---------- JS / TS router graph ----------
interface Edge { from: string; to: string; prefix: string; replace?: boolean }

function resolveRelImport(files: Map<string, unknown>, fromRel: string, spec: string, exts: string[]): string | undefined {
  if (!spec.startsWith('.')) return undefined;
  const base = posix.normalize(posix.join(posix.dirname(fromRel), spec));
  const cands = [base, ...exts.map((e) => `${base}.${e}`), ...exts.map((e) => `${base}/index.${e}`), ...exts.map((e) => `${base}/__init__.${e}`)];
  return cands.find((c) => files.has(c));
}

function prefixesFor(key: string, edges: Edge[], intrinsic: Map<string, string>, depth = 0): string[] {
  const own = intrinsic.get(key) ?? '';
  const file = key.slice(0, key.lastIndexOf('::'));
  // A router mounted explicitly by a specific edge is placed by that edge; the file-wide wildcard (an import of the whole module) only applies when nothing more specific exists.
  const specific = edges.filter((e) => e.to === key);
  const inc = specific.length ? specific : edges.filter((e) => e.to === `${file}::*`);
  if (!inc.length || depth > 6) return [own ? cat(own) : ''];
  const out = new Set<string>();
  for (const e of inc) for (const pp of prefixesFor(e.from, edges, intrinsic, depth + 1)) out.add(cat(pp, e.replace ? e.prefix : e.prefix + '/' + own));
  return [...out];
}

function resolveJs(files: Map<string, { ext: string; text: string }>, consts: Consts, edges: Edge[], intrinsic: Map<string, string>, perFile: Map<string, Array<{ v: string; method: string; path: string; line: number; framework: string }>>, nest: { prefix: string }): void {
  const STD = /^(?:app|router|server|route|routes|fastify|\w+Router|\w+Routes|\w+App|\w+Server|api|instance)$/;
  for (const [rel, { ext, text }] of files) {
    if (!JS_EXT.has(ext)) continue;
    const gp = /setGlobalPrefix\(\s*(['"`])([^'"`]*)\1/.exec(text); if (gp) nest.prefix = gp[2];
    const declared = new Set<string>();
    for (const m of text.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=\s*(?:await\s+)?(?:new\s+)?(?:require\(\s*['"`][^'"`]+['"`]\s*\)\s*\.\s*|[\w$]+\.)?(Router|express|fastify|Fastify|Hono|Koa|Elysia)\s*\(([^)]*)\)/g)) {
      declared.add(m[1]);
      const pfx = /prefix\s*:\s*(['"`])([^'"`]*)\1/.exec(m[3]); if (pfx) intrinsic.set(`${rel}::${m[1]}`, pfx[2]);
    }
    const known = (v: string) => declared.has(v) || STD.test(v);
    // imports: local name -> target file
    const imp = new Map<string, string>();
    const exts = ['ts', 'tsx', 'js', 'mjs', 'cjs', 'jsx'];
    for (const m of text.matchAll(/\b(?:const|let|var)\s+(?:(\w+)|\{([^}]*)\})\s*=\s*require\(\s*['"`]([^'"`]+)['"`]\s*\)/g)) {
      const t = resolveRelImport(files, rel, m[3], exts); if (!t) continue;
      if (m[1]) imp.set(m[1], t); else for (const n of m[2].split(',')) { const l = n.split(':').pop()!.trim(); if (l) imp.set(l, t); }
    }
    for (const m of text.matchAll(/\bimport\s+(?:(\w+)\s*,?\s*)?(?:\*\s+as\s+(\w+)|\{([^}]*)\})?\s*from\s*['"`]([^'"`]+)['"`]/g)) {
      const t = resolveRelImport(files, rel, m[4], exts); if (!t) continue;
      if (m[1]) imp.set(m[1], t); if (m[2]) imp.set(m[2], t);
      if (m[3]) for (const n of m[3].split(',')) { const l = n.split(/\s+as\s+/).pop()!.trim(); if (l) imp.set(l, t); }
    }
    const targetOf = (expr: string): string | undefined => {
      const e = expr.trim(); let m = /^require\(\s*['"`]([^'"`]+)['"`]\s*\)/.exec(e);
      if (m) { const t = resolveRelImport(files, rel, m[1], exts); return t ? `${t}::*` : undefined; }
      m = /^([A-Za-z_$][\w$]*)(?:\.\w+)?$/.exec(e); if (!m) return undefined;
      if (imp.has(m[1])) return `${imp.get(m[1])}::*`;
      return `${rel}::${m[1]}`;
    };
    // chained construction: const api = Router().use(a).use('/x', b);  export default Router().use('/api', api);
    for (const m of text.matchAll(/(?:\b(?:const|let|var)\s+(\w+)\s*=\s*|(export\s+default)\s+|(module\.exports)\s*=\s*)(?:express\s*\.\s*)?Router\s*\([^)]*\)/g)) {
      const owner = `${rel}::${m[1] ?? '__default'}`; let cur = (m.index ?? 0) + m[0].length;
      for (;;) {
        const nx = /^\s*\.\s*use\s*\(/.exec(text.slice(cur)); if (!nx) break;
        const open = cur + nx[0].length - 1; const close = matchParen(text, open); if (close < 0) break;
        const args = splitTop(text.slice(open + 1, close)); cur = close + 1;
        const p0 = args.length ? evalStr(args[0], consts) : null; const hasPrefix = p0 !== null && p0.startsWith('/');
        for (const a of hasPrefix ? args.slice(1) : args) { const to = targetOf(a); if (to) edges.push({ from: owner, to, prefix: hasPrefix ? p0! : '' }); }
      }
    }
    // mounts without a prefix on a known router: app.use(routes)
    for (const m of text.matchAll(/\b(\w+)\s*\.\s*use\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/g)) {
      if (!known(m[1]) || !(imp.has(m[2]) || declared.has(m[2]))) continue;
      const to = targetOf(m[2]); if (to) edges.push({ from: `${rel}::${m[1]}`, to, prefix: '' });
    }
    // mounts: X.use('/p', ..., child) and fastify X.register(child, { prefix })
    for (const m of text.matchAll(/\b(\w+)\s*\.\s*use\s*\(/g)) {
      const open = (m.index ?? 0) + m[0].length - 1; const close = matchParen(text, open); if (close < 0) continue;
      const args = splitTop(text.slice(open + 1, close)); if (args.length < 2) continue;
      const p = evalStr(args[0], consts); if (p === null || !p.startsWith('/')) continue;
      for (const a of args.slice(1)) { const to = targetOf(a); if (to) edges.push({ from: `${rel}::${m[1]}`, to, prefix: p }); }
    }
    for (const m of text.matchAll(/\b(\w+)\s*\.\s*register\s*\(/g)) {
      const open = (m.index ?? 0) + m[0].length - 1; const close = matchParen(text, open); if (close < 0) continue;
      const args = splitTop(text.slice(open + 1, close)); if (args.length < 2) continue;
      const pm = /prefix\s*:\s*([^,}]+)/.exec(args[1]); const p = pm ? evalStr(pm[1], consts) : null; if (p === null) continue;
      const to = targetOf(args[0]); if (to) edges.push({ from: `${rel}::${m[1]}`, to, prefix: p });
    }
    // routes
    const routes: Array<{ v: string; method: string; path: string; line: number; framework: string }> = [];
    for (const m of text.matchAll(/\b([A-Za-z_$][\w$]*)\s*\.\s*(get|post|put|patch|delete|head|options|all)\s*(?:<[^()\n]*>)?\s*\(\s*(['"`])(\/[^'"`\n]*)\3/g)) {
      if (!known(m[1])) continue;
      const lead = text.slice(text.lastIndexOf('\n', m.index ?? 0) + 1, m.index).trim(); if (lead.startsWith('//') || lead.startsWith('*')) continue;
      routes.push({ v: m[1], method: m[2] === 'all' ? 'GET' : m[2].toUpperCase(), path: m[4], line: lineAt(text, m.index ?? 0), framework: 'express/koa/fastify' });
    }
    for (const m of text.matchAll(/\b([A-Za-z_$][\w$]*)\s*\.\s*route\(\s*(['"`])(\/[^'"`\n]*)\2\s*\)/g)) {
      const end = (m.index ?? 0) + m[0].length; const tail = text.slice(end, end + 700).split(';')[0];
      for (const t of tail.matchAll(/(?:^|[)\s])\.\s*(get|post|put|patch|delete|all)\s*\(/g)) routes.push({ v: m[1], method: t[1] === 'all' ? 'GET' : t[1].toUpperCase(), path: m[3], line: lineAt(text, m.index ?? 0), framework: 'express/koa/fastify' });
    }
    if (routes.length) perFile.set(rel, routes);
  }
}

// ---------- Python ----------
function resolvePy(files: Map<string, { ext: string; text: string }>, consts: Consts, edges: Edge[], intrinsic: Map<string, string>, perFile: Map<string, Array<{ v: string; method: string; path: string; line: number; framework: string }>>): void {
  const pyFiles = new Map([...files].filter(([, f]) => f.ext === 'py'));
  const moduleFile = (cur: string, mod: string): string | undefined => {
    if (mod.startsWith('.')) {
      const dots = /^\.+/.exec(mod)![0].length; const rest = mod.slice(dots).replace(/\./g, '/');
      let dir = posix.dirname(cur); for (let i = 1; i < dots; i++) dir = posix.dirname(dir);
      const base = rest ? posix.join(dir, rest) : dir;
      return [`${base}.py`, `${base}/__init__.py`].find((c) => pyFiles.has(c));
    }
    const p = mod.replace(/\./g, '/');
    return [...pyFiles.keys()].find((k) => k === `${p}.py` || k.endsWith(`/${p}.py`) || k === `${p}/__init__.py` || k.endsWith(`/${p}/__init__.py`));
  };
  for (const [rel, { text }] of pyFiles) {
    const declared = new Set<string>();
    for (const m of text.matchAll(/^(\w+)\s*(?::[^=\n]+)?=\s*(Blueprint|APIRouter|FastAPI|Flask|Sanic|Quart|Router)\s*\(/gm)) {
      const open = (m.index ?? 0) + m[0].length - 1; const close = matchParen(text, open); if (close < 0) continue;
      declared.add(m[1]);
      const named = namedArgs(text.slice(open + 1, close)).named; const pe = named.url_prefix ?? named.prefix;
      const pv = pe ? evalStr(pe, consts) : null; if (pv) intrinsic.set(`${rel}::${m[1]}`, pv);
    }
    // imports: local -> {file, name?}
    const imp = new Map<string, { file?: string; name?: string; module?: boolean }>();
    for (const m of text.matchAll(/^from\s+([.\w]+)\s+import\s+\(?([^)\n]+)\)?/gm)) {
      for (const part of m[2].split(',')) {
        const [orig, alias] = part.trim().split(/\s+as\s+/); if (!orig) continue;
        const sub = moduleFile(rel, `${m[1].replace(/\.$/, '')}${m[1].endsWith('.') ? '' : '.'}${orig}`);
        if (sub) imp.set(alias ?? orig, { file: sub, module: true });
        else imp.set(alias ?? orig, { file: moduleFile(rel, m[1]), name: orig });
      }
    }
    for (const m of text.matchAll(/^import\s+([\w.]+)(?:\s+as\s+(\w+))?/gm)) imp.set(m[2] ?? m[1].split('.').pop()!, { file: moduleFile(rel, m[1]), module: true });
    const nodeOf = (expr: string): string | undefined => {
      const e = expr.trim(); const dot = /^(\w+)\.(\w+)$/.exec(e);
      if (dot) { const i = imp.get(dot[1]); return i?.module && i.file ? `${i.file}::${dot[2]}` : undefined; }
      if (!/^\w+$/.test(e)) return undefined;
      const i = imp.get(e); if (i?.file && i.name) return `${i.file}::${i.name}`;
      return `${rel}::${e}`;
    };
    for (const m of text.matchAll(/\b(\w+)\s*\.\s*(register_blueprint|include_router|mount)\s*\(/g)) {
      const open = (m.index ?? 0) + m[0].length - 1; const close = matchParen(text, open); if (close < 0) continue;
      const { pos, named } = namedArgs(text.slice(open + 1, close));
      const pe = named.url_prefix ?? named.prefix ?? (m[2] === 'mount' ? pos[0] : undefined);
      const child = m[2] === 'mount' ? pos[1] : pos[0]; if (!child) continue;
      const to = nodeOf(child); if (!to) continue;
      edges.push({ from: `${rel}::${m[1]}`, to, prefix: (pe ? evalStr(pe, consts) : '') ?? '', replace: m[2] === 'register_blueprint' && named.url_prefix !== undefined });
    }
    const routes: Array<{ v: string; method: string; path: string; line: number; framework: string }> = [];
    for (const m of text.matchAll(/^[ \t]*@(\w+(?:\.\w+)*)\.(get|post|put|patch|delete|head|options|route)\s*\(/gm)) {
      const open = (m.index ?? 0) + m[0].length - 1; const close = matchParen(text, open); if (close < 0) continue;
      const { pos, named } = namedArgs(text.slice(open + 1, close)); const pe = named.path ?? pos[0]; if (pe === undefined) continue;
      const p = evalStr(pe, consts); if (p === null) continue;
      const v = m[1].split('.').pop()!; const node = (() => { const i = imp.get(v); return i?.file && i.name ? `${i.file}::${i.name}` : `${rel}::${v}`; })();
      let methods = [m[2].toUpperCase()];
      if (m[2] === 'route') { const ms = named.methods ? [...named.methods.matchAll(/['"](\w+)['"]/g)].map((x) => x[1].toUpperCase()) : []; methods = ms.length ? ms : ['GET']; }
      for (const method of methods) routes.push({ v: node, method, path: p, line: lineAt(text, m.index ?? 0), framework: m[2] === 'route' ? 'flask/sanic/quart' : 'fastapi/flask2' });
    }
    if (routes.length) perFile.set(rel, routes);
  }
}

// ---------- entry ----------

// ---------- C# / ASP.NET Core ----------
interface CsAttr { name: string; args: string; start: number; end: number }
const CS_VERBS: Record<string, string> = { HttpGet: 'GET', HttpPost: 'POST', HttpPut: 'PUT', HttpPatch: 'PATCH', HttpDelete: 'DELETE', HttpHead: 'HEAD', HttpOptions: 'OPTIONS' };

/** Attribute lists ([A], [A(x), B], stacked) that start a line, with the attribute names and raw arguments. */
function scanCsAttrs(text: string): CsAttr[] {
  const out: CsAttr[] = [];
  for (let i = text.indexOf('['); i >= 0; i = text.indexOf('[', i + 1)) {
    const ls = text.lastIndexOf('\n', i) + 1; const lead = text.slice(ls, i).trim();
    if (lead && !lead.endsWith(']')) continue;
    if (lead.startsWith('//') || lead.startsWith('*')) continue;
    const close = matchParen(text, i); if (close < 0 || close - i > 2000) continue;
    const inner = text.slice(i + 1, close);
    if (!/^\s*(?:assembly:|[A-Z][\w.]*)/.test(inner)) continue;
    for (const item of splitTop(inner)) {
      const m = /^(?:\w+:\s*)?([A-Za-z_][\w.]*)\s*(?:\(([\s\S]*)\))?\s*$/.exec(item.trim()); if (!m) continue;
      out.push({ name: m[1].split('.').pop()!.replace(/Attribute$/, ''), args: m[2] ?? '', start: i, end: close + 1 });
    }
  }
  return out;
}
const csStr = (expr: string | undefined, consts: Consts): string | undefined => {
  if (expr === undefined) return undefined; const t = expr.trim();
  const lit = /^@?"((?:[^"\\]|\\.)*)"$/.exec(t); if (lit) return lit[1];
  return evalStr(t, consts) ?? undefined;
};
const csNamed = (args: string, key: string, consts: Consts): string | undefined => { const m = new RegExp(`(?:^|,)\\s*${key}\\s*=\\s*([^,]+?)\\s*(?:,|$)`).exec(args); return m ? csStr(m[1], consts) ?? m[1].split('.').pop() : undefined; };
const csTemplate = (args: string, consts: Consts): string | undefined => {
  if (!args.trim()) return undefined;
  const named = /(?:^|,)\s*(?:Template|template)\s*=\s*([^,]+)/.exec(args); if (named) return csStr(named[1], consts);
  const first = splitTop(args)[0]; if (!first || /^\w+\s*=/.test(first)) return undefined;
  return csStr(first, consts);
};
const csNormalise = (p: string): string => p.replace(/\{\*{1,2}(\w+)[^}]*\}/g, '{$1}').replace(/\{(\w+)(?::[^}]*)?\??\}/g, '{$1}');

function csAuth(attrs: CsAttr[], consts: Consts): AuthDecision | null {
  const names: string[] = []; const roles: string[] = []; let pub = false; let prot = false;
  for (const a of attrs) {
    if (a.name === 'AllowAnonymous') { pub = true; names.push('AllowAnonymous'); }
    else if (a.name === 'Authorize') {
      prot = true; names.push('Authorize');
      const r = csNamed(a.args, 'Roles', consts); if (r) roles.push(...r.split(',').map((x) => x.trim()).filter(Boolean));
      const pol = csNamed(a.args, 'Policy', consts) ?? (a.args && !/=/.test(a.args.split(',')[0]) ? csStr(a.args.split(',')[0], consts) : undefined); if (pol) roles.push(pol);
    }
  }
  if (!pub && !prot) return null;
  return { public: pub, roles: [...new Set(roles)], names };
}

function csHeaders(sig: string, consts: Consts): string[] {
  const out: string[] = [];
  for (const p of splitTop(sig)) {
    const m = /\[\s*FromHeader\s*(?:\(([^)]*)\))?\s*\]\s*([\w<>?.]+)\s+(\w+)\s*(=[^,]*)?$/.exec(p.trim()); if (!m) continue;
    if (m[2].endsWith('?') || m[4]) continue;
    out.push((m[1] && csNamed(m[1], 'Name', consts)) || m[3]);
  }
  return out;
}

function resolveCs(rel: string, text: string, consts: Consts): Resolved[] {
  const out: Resolved[] = [];
  const attrs = scanCsAttrs(text);
  // group stacked attribute lists that belong to one declaration
  const groups: CsAttr[][] = [];
  for (const a of attrs) { const g = groups[groups.length - 1]; if (g && (g[g.length - 1].end === a.end || /^\s*$/.test(text.slice(g[g.length - 1].end, a.start)))) g.push(a); else groups.push([a]); }

  const classes: Array<{ name: string; start: number; end: number; attrs: CsAttr[]; head: string }> = [];
  for (const m of text.matchAll(/(?<![.\w])class\s+(\w+)/g)) {
    const idx = m.index ?? 0; const open = text.indexOf('{', idx); if (open < 0) continue;
    const head = text.slice(idx, open); if (/[;]/.test(head)) continue;
    const close = matchParen(text, open);
    const g = groups.find((x) => /^\s*(?:(?:public|internal|private|protected|abstract|sealed|partial|static)\s+)*$/.test(text.slice(x[x.length - 1].end, idx)));
    classes.push({ name: m[1], start: idx, end: close < 0 ? text.length : close, attrs: g ?? [], head });
  }
  const classAt = (pos: number) => classes.filter((c) => c.start < pos && pos < c.end).sort((a, b) => b.start - a.start)[0];
  const handled = new Set<string>();

  for (const g of groups) {
    const last = g[g.length - 1]; const after = text.slice(last.end, last.end + 500);
    if (/^\s*(?:(?:public|internal|private|protected|abstract|sealed|partial|static)\s+)*class\s/.test(after)) continue;
    const cls = classAt(g[0].start); if (!cls) continue;
    const mm = /^\s*(?:\/\/[^\n]*\n\s*)*(?:(?:public|protected|internal|private|static|virtual|override|async|new|sealed|abstract)\s+)*[\w<>,.?\[\]\s]+?\s+(\w+)\s*(?:<[^>]*>)?\s*\(/.exec(after);
    if (!mm) continue;
    const handledKey = `${cls.name}.${mm[1]}`; handled.add(handledKey);
    if (g.some((a) => a.name === 'NonAction')) continue;
    const verbs: Array<{ m: string; tpl?: string }> = [];
    const routeTpl = g.filter((a) => a.name === 'Route').map((a) => csTemplate(a.args, consts));
    for (const a of g) {
      if (CS_VERBS[a.name]) verbs.push({ m: CS_VERBS[a.name], tpl: csTemplate(a.args, consts) });
      else if (a.name === 'AcceptVerbs') for (const v of a.args.matchAll(/"(\w+)"/g)) verbs.push({ m: v[1].toUpperCase(), tpl: undefined });
    }
    if (!verbs.length && !routeTpl.length) continue;
    if (!verbs.length) verbs.push({ m: 'GET' });
    const action = mm[1]; const ctrl = cls.name.replace(/Controller$/, '');
    const classAttrs = cls.attrs;
    const classRoutes = classAttrs.filter((a) => a.name === 'Route').map((a) => csTemplate(a.args, consts) ?? '');
    const isApi = classAttrs.some((a) => a.name === 'ApiController');
    const area = classAttrs.find((a) => a.name === 'Area'); const areaName = area ? csStr(area.args, consts) ?? '' : '';
    const sigStart = text.indexOf('(', last.end + mm[0].lastIndexOf(action));
    const sigEnd = sigStart < 0 ? -1 : matchParen(text, sigStart);
    const sig = sigEnd > sigStart ? text.slice(sigStart + 1, sigEnd) : '';
    const sub = (p: string): string => p.replace(/\[controller\]/gi, ctrl.toLowerCase()).replace(/\[action\]/gi, action.toLowerCase()).replace(/\[area\]/gi, areaName.toLowerCase());
    const auth = csAuth(g, consts) ?? csAuth(classAttrs, consts);
    const headers = csHeaders(sig, consts);
    const consumes = [...g, ...classAttrs].filter((a) => a.name === 'Consumes').flatMap((a) => [...a.args.matchAll(/"([^"]+)"/g)].map((x) => x[1])).slice(0, 3);
    const hasIdParam = /\b(?:int|long|Guid|string|int\?|long\?)\s+id\b/i.test(sig);
    for (const v of verbs) {
      const tpls: Array<string | undefined> = v.tpl !== undefined ? [v.tpl] : routeTpl.length ? routeTpl : [undefined];
      for (const t of tpls) {
        let path: string | null = null;
        if (t !== undefined && /^(?:~\/|\/)/.test(t)) path = cat(sub(t.replace(/^~?\//, '')));
        else if (classRoutes.length) { for (const cr of classRoutes) { const cp = cat(sub(cr.replace(/^~?\//, '')), t === undefined ? undefined : sub(t)); path = cp; out.push(emit(cp)); } continue; }
        else if (t !== undefined) path = cat(sub(t));
        else if (!isApi) path = cat(areaName.toLowerCase(), ctrl.toLowerCase(), action.toLowerCase()) + (hasIdParam ? '/{id}' : '');
        if (path === null) continue;
        out.push(emit(path));
      }
      function emit(raw: string): Resolved {
        return {
          method: v.m, path: csNormalise(raw || '/'), line: lineAt(text, last.start), framework: 'aspnet', confidence: 'high',
          ...(auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {}),
          ...(headers.length ? { requiredHeaders: headers } : {}),
          ...(consumes.length ? { consumes } : {}),
        };
      }
    }
  }

  // Conventional routing: MVC controller actions with no routing attribute are served at /{controller}/{action}/{id?}.
  for (const cls of classes) {
    if (!/Controller$/.test(cls.name) && !/:\s*[\w.]*Controller(?:Base)?\b/.test(cls.head)) continue;
    if (cls.attrs.some((a) => a.name === 'ApiController' || a.name === 'Route')) continue;
    const ctrl = cls.name.replace(/Controller$/, '').toLowerCase();
    const body = text.slice(cls.start, cls.end);
    for (const m of body.matchAll(/\bpublic\s+(?:virtual\s+|override\s+)?(?:async\s+)?(?:Task<)?(?:I?ActionResult(?:<[^>]*>)?|[A-Za-z]*Result)>?\s+(\w+)\s*\(([^)]*)\)/g)) {
      if (handled.has(`${cls.name}.${m[1]}`)) continue;
      const action = m[1].toLowerCase(); const hasId = /\b(?:int|long|Guid|string)\??\s+id\b/i.test(m[2]);
      const auth = csAuth(cls.attrs, consts);
      const line = lineAt(text, cls.start + (m.index ?? 0));
      const base = { method: 'GET', line, framework: 'aspnet', confidence: 'medium' as const, ...(auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {}) };
      out.push({ ...base, path: `/${ctrl}/${action}${hasId ? '/{id}' : ''}` });
      if (action === 'index') out.push({ ...base, path: hasId ? `/${ctrl}/{id}` : `/${ctrl}` });
    }
  }

  // Minimal APIs: app.MapGet("/x", ...), groups (var g = app.MapGroup("/api")), .AllowAnonymous() / .RequireAuthorization(...)
  const groupsMap = new Map<string, { prefix: string; auth: AuthDecision | null }>();
  for (const m of text.matchAll(/\b(\w+)\s*=\s*[\w.]+\.MapGroup\(\s*"([^"]*)"\s*\)([^;]*);/g)) groupsMap.set(m[1], { prefix: m[2], auth: csTailAuth(m[3], consts) });
  for (const m of text.matchAll(/\b([\w.]+?)\.Map(Get|Post|Put|Patch|Delete)\(\s*"([^"]*)"/g)) {
    const idx = m.index ?? 0; const open = text.indexOf('(', idx + m[1].length);
    const close = matchParen(text, open); const tail = close < 0 ? '' : (text.slice(close + 1, close + 400).split(';')[0] ?? '');
    const recv = m[1].split('.').pop()!; const grp = groupsMap.get(recv);
    const auth = csTailAuth(tail, consts) ?? grp?.auth ?? null;
    out.push({
      method: m[2].toUpperCase(), path: csNormalise(cat(grp?.prefix, m[3]) || '/'), line: lineAt(text, idx), framework: 'aspnet-minimal', confidence: 'high',
      ...(auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {}),
    });
  }
  void rel;
  return out;
}
function csTailAuth(tail: string, consts: Consts): AuthDecision | null {
  if (/\.AllowAnonymous\s*\(\)/.test(tail)) return { public: true, roles: [], names: ['AllowAnonymous'] };
  const m = /\.RequireAuthorization\s*\(([^)]*)\)/.exec(tail); if (!m) return null;
  const roles = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]); void consts;
  return { public: false, roles, names: ['RequireAuthorization'] };
}


/** Razor Pages: a .cshtml file with @page under a Pages folder is routed by its path (Index is the folder), plus an optional route template. */
function resolveRazor(texts: Map<string, { ext: string; text: string }>, consts: Consts): Map<string, Resolved[]> {
  const out = new Map<string, Resolved[]>();
  for (const [rel, { ext, text }] of texts) {
    if (ext !== 'cshtml') continue;
    const pm = /(?:^|\/)Pages\/(.+)\.cshtml$/.exec(rel); if (!pm) continue;
    const base = pm[1]; if (base.split('/').some((x) => x.startsWith('_')) || /^Shared\//.test(base)) continue;
    const head = /^\s*@page\b(?:\s+"([^"]*)")?/m.exec(text.slice(0, 4000)); if (!head) continue;
    const area = /(?:^|\/)Areas\/([^/]+)\/Pages\//.exec(rel)?.[1];
    let path = '/' + (area ? area + '/' : '') + base.replace(/(^|\/)Index$/i, '');
    const tpl = head[1];
    if (tpl !== undefined) path = /^\//.test(tpl) ? tpl : cat(path, tpl);
    path = csNormalise(path || '/');
    const cb = texts.get(rel + '.cs')?.text ?? '';
    const methods = ['GET']; if (/\bOnPost\w*\s*\(/.test(cb + text)) methods.push('POST');
    const attrs: CsAttr[] = [];
    for (const m of text.matchAll(/@attribute\s+\[\s*(\w+)\s*(?:\(([^)]*)\))?\s*\]/g)) attrs.push({ name: m[1].replace(/Attribute$/, ''), args: m[2] ?? '', start: 0, end: 0 });
    if (cb) { const ci = cb.search(/\bclass\s+\w+/); for (const a of scanCsAttrs(cb)) if (ci < 0 || a.start < ci) attrs.push(a); }
    const auth = csAuth(attrs, consts);
    out.set(rel, methods.map((method) => ({
      method, path, line: 1, framework: 'razor-pages', confidence: 'high' as const,
      ...(auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {}),
    })));
  }
  return out;
}

// ---------- PHP / Laravel ----------
interface PhpCall { name: string; args: string; argsStart: number; end: number }
interface PhpCtx { prefix: string; mw: string[] }
const AUTH_MW = /^(?:auth(?:[.:]\w+)*|jwt(?:[.:]\w+)*|sanctum|passport|verified|signed|can|role|roles|permission|permissions|admin|oauth|api\.auth|auth0|token|bearer|api_auth|scope|scopes)(?::.*)?$/i;
const singular = (w: string): string => (/ies$/i.test(w) ? w.replace(/ies$/i, 'y') : /(?:ses|xes|ches|shes|zes)$/i.test(w) ? w.replace(/es$/i, '') : /s$/i.test(w) && !/ss$/i.test(w) ? w.replace(/s$/i, '') : w);
const phpStrings = (s: string): string[] => [...s.matchAll(/(['"])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]);

function phpChain(text: string, from: number): { calls: PhpCall[]; end: number } {
  const calls: PhpCall[] = []; let i = from;
  for (;;) {
    const m = /^\s*(?:::|->)\s*(\w+)\s*\(/.exec(text.slice(i)); if (!m) break;
    const open = i + m[0].length - 1; const close = matchParen(text, open); if (close < 0) break;
    calls.push({ name: m[1], args: text.slice(open + 1, close), argsStart: open + 1, end: close + 1 }); i = close + 1;
  }
  return { calls, end: i };
}
const phpArrayKey = (arr: string, key: string): string | undefined => { const m = new RegExp(`['"]${key}['"]\\s*=>\\s*(\\[[^\\]]*\\]|['"][^'"]*['"])`).exec(arr); return m ? m[1] : undefined; };
const mwList = (raw: string | undefined): string[] => (raw ? phpStrings(raw) : []);

function resolvePhp(rel: string, text: string): Resolved[] {
  if (!/\bRoute\s*::/.test(text)) return [];
  const out: Resolved[] = [];
  const apiFile = /(?:^|\/)routes\/api\.php$/.test(rel);
  const authOfMw = (mw: string[]): AuthDecision | null => {
    const names: string[] = []; const roles: string[] = []; let pub = false;
    for (const raw of mw) {
      for (const one of raw.split('|').flatMap((x) => (x.includes(':') ? [x] : [x]))) {
        if (/^guest\b/.test(one)) { pub = true; names.push('guest'); continue; }
        if (!AUTH_MW.test(one)) continue;
        const [name, arg] = one.split(':'); names.push(name);
        if (arg) for (const r of arg.split(/[,|]/)) if (r.trim()) roles.push(r.trim());
      }
    }
    if (!names.length) return null;
    return { public: pub && !names.some((n) => n !== 'guest'), roles: [...new Set(roles)], names: [...new Set(names)] };
  };
  const finish = (method: string, uri: string, ctx: PhpCtx, mw: string[], idx: number): void => {
    let path = cat(ctx.prefix, uri) || '/';
    if (apiFile && !/^\/api(?:\/|$)/.test(path)) path = cat('api', path);
    const auth = authOfMw([...ctx.mw, ...mw]);
    out.push({
      method, path: path.replace(/\{(\w+)\?\}/g, '{$1}').replace(/\{(\w+):[^}]+\}/g, '{$1}'), line: lineAt(text, idx), framework: 'laravel', confidence: 'high',
      ...(auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {}),
    });
  };
  const RESOURCE = ['index', 'create', 'store', 'show', 'edit', 'update', 'destroy'];
  const process = (body: string, base: number, ctx0: PhpCtx): void => {
    const re = /\bRoute\s*::/g; let m: RegExpExecArray | null;
    while ((m = re.exec(body))) {
      const startIdx = m.index; const chain = phpChain(body, m.index + 'Route'.length);
      if (!chain.calls.length) continue;
      re.lastIndex = chain.end;
      let ctx: PhpCtx = { ...ctx0, mw: [...ctx0.mw] };
      const before: PhpCall[] = []; let term: PhpCall | undefined; const after: PhpCall[] = [];
      for (const c of chain.calls) { if (term) after.push(c); else if (/^(get|post|put|patch|delete|options|any|match|resource|apiResource|group|view|redirect|permanentRedirect|fallback)$/.test(c.name)) term = c; else before.push(c); }
      for (const c of [...before, ...(term?.name === 'group' ? [] : [])]) {
        if (c.name === 'prefix') ctx.prefix = cat(ctx.prefix, phpStrings(c.args)[0]);
        else if (c.name === 'middleware') ctx.mw.push(...phpStrings(c.args));
      }
      if (!term) continue;
      const afterMw = after.filter((c) => c.name === 'middleware').flatMap((c) => phpStrings(c.args));
      if (term.name === 'group') {
        const attrs = term.args.trimStart().startsWith('[') ? term.args.slice(0, term.args.indexOf(']') + 1) : '';
        const pf = phpArrayKey(attrs, 'prefix'); if (pf) ctx.prefix = cat(ctx.prefix, phpStrings(pf)[0]);
        const mwv = phpArrayKey(attrs, 'middleware'); if (mwv) ctx.mw.push(...mwList(mwv));
        // calls chained after group (rare) are ignored; the closure body is processed with the accumulated context
        const fm = /\bfunction\s*\([^)]*\)\s*(?:use\s*\([^)]*\)\s*)?\{/.exec(term.args);
        if (fm) { const open = term.argsStart + fm.index + fm[0].length - 1; const close = matchParen(body, open); if (close > open) { process(body.slice(open + 1, close), base + open + 1, ctx); re.lastIndex = Math.max(re.lastIndex, close + 1); } }
        continue;
      }
      const pos = base + startIdx;
      const args = splitTop(term.args);
      if (term.name === 'match') {
        const verbs = phpStrings(args[0] ?? ''); const uri = phpStrings(args[1] ?? '')[0]; if (uri === undefined) continue;
        for (const v of verbs) finish(v.toUpperCase(), uri, ctx, afterMw, pos);
      } else if (term.name === 'resource' || term.name === 'apiResource') {
        const name = phpStrings(args[0] ?? '')[0]; if (!name) continue;
        const segs = name.split(/[./]/).filter(Boolean); const last = segs[segs.length - 1];
        const uriBase = segs.map((sg, i) => (i < segs.length - 1 ? `${sg}/{${singular(sg)}}` : sg)).join('/').replace(/\/\{[^}]+\}(?=\/\{)/g, '');
        const param = singular(last.replace(/[{}]/g, ''));
        const tail = [args[2] ?? '', ...after.map((c) => c.args)].join(' ');
        const only = /['"]only['"]\s*=>\s*\[([^\]]*)\]/.exec(tail)?.[1] ?? after.find((c) => c.name === 'only')?.args;
        const except = /['"]except['"]\s*=>\s*\[([^\]]*)\]/.exec(tail)?.[1] ?? after.find((c) => c.name === 'except')?.args;
        let actions = term.name === 'apiResource' ? RESOURCE.filter((a) => a !== 'create' && a !== 'edit') : RESOURCE;
        if (only) { const o = phpStrings(only); actions = actions.filter((a) => o.includes(a)); }
        if (except) { const e = phpStrings(except); actions = actions.filter((a) => !e.includes(a)); }
        const R: Record<string, [string[], string]> = { index: [['GET'], ''], create: [['GET'], '/create'], store: [['POST'], ''], show: [['GET'], `/{${param}}`], edit: [['GET'], `/{${param}}/edit`], update: [['PUT', 'PATCH'], `/{${param}}`], destroy: [['DELETE'], `/{${param}}`] };
        const root = name.includes('{') ? name.replace(/^\/+|\/+$/g, '') : uriBase;
        for (const a of actions) for (const v of R[a][0]) finish(v, root + R[a][1], ctx, afterMw, pos);
      } else if (term.name === 'fallback') {
        continue;
      } else {
        const uri = phpStrings(args[0] ?? '')[0]; if (uri === undefined) continue;
        const verbs = term.name === 'any' ? ['GET', 'POST'] : term.name === 'view' || term.name.endsWith('edirect') ? ['GET'] : [term.name.toUpperCase()];
        for (const v of verbs) finish(v, uri, ctx, afterMw, pos);
      }
    }
  };
  process(text, 0, { prefix: '', mw: [] });
  return out;
}

// ---------- Go (Gin / Echo / Fiber router groups) ----------
const GO_VERB = 'GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|Get|Post|Put|Patch|Delete|Head|Options';
interface GoGroup { file: string; parent?: string; prefix: string; hasMw: boolean }
function resolveGoFiles(texts: Map<string, { ext: string; text: string }>): Map<string, Resolved[]> {
  const goFiles = [...texts].filter(([, v]) => v.ext === 'go' && /\.Group\(|\bRouterGroup\b|echo\.Group|fiber\.Router/.test(v.text));
  const out = new Map<string, Resolved[]>();
  if (!goFiles.length) return out;
  // 1. group variables per file:  v := parent.Group("/p", mw...)
  const groups = new Map<string, GoGroup>(); // key file::var
  const fnParams = new Map<string, { file: string; params: string[] }>(); // func name -> router param names
  for (const [rel, { text }] of goFiles) {
    for (const m of text.matchAll(/\b(\w+)\s*:?=\s*(\w+)\.Group\(\s*"([^"]*)"\s*((?:,(?:[^()]|\((?:[^()]|\([^()]*\))*\))*)?)\)/g)) {
      groups.set(`${rel}::${m[1]}`, { file: rel, parent: `${rel}::${m[2]}`, prefix: m[3], hasMw: m[4].trim().length > 1 });
    }
    for (const m of text.matchAll(/\bfunc\s+(\w+)\s*\(([^)]*)\)/g)) {
      const ps = [...m[2].matchAll(/(\w+)\s+\*?(?:gin\.RouterGroup|gin\.IRouter|gin\.IRoutes|echo\.Group|fiber\.Router|chi\.Router)/g)].map((x) => x[1]);
      if (ps.length) fnParams.set(m[1], { file: rel, params: ps });
    }
  }
  // 2. call sites bind function params to groups:  addUserRoutes(primary)
  for (const [fn, info] of fnParams) {
    for (const [rel, { text }] of goFiles) {
      for (const m of text.matchAll(new RegExp(`\\b${fn}\\(\\s*(\\w+)`, 'g'))) {
        if (new RegExp(`func\\s+${fn}\\b`).test(text.slice(Math.max(0, (m.index ?? 0) - 6), (m.index ?? 0) + fn.length + 8))) continue;
        const target = groups.has(`${rel}::${m[1]}`) ? `${rel}::${m[1]}` : `${rel}::${m[1]}`;
        if (!groups.has(`${info.file}::${info.params[0]}`)) groups.set(`${info.file}::${info.params[0]}`, { file: info.file, parent: target, prefix: '', hasMw: false });
      }
    }
  }
  const prefixOf = (key: string, depth = 0): { prefix: string; mw: boolean } => {
    const g = groups.get(key); if (!g || depth > 8) return { prefix: '', mw: false };
    const up = g.parent ? prefixOf(g.parent, depth + 1) : { prefix: '', mw: false };
    return { prefix: cat(up.prefix, g.prefix), mw: up.mw || g.hasMw };
  };
  // 3. routes
  for (const [rel, { text }] of goFiles) {
    const list: Resolved[] = [];
    for (const m of text.matchAll(new RegExp(`\\b(\\w+)\\.(${GO_VERB})\\(\\s*"([^"]*)"`, 'g'))) {
      if (/^(?:http|client|resty|req|rest|cache|redis|db|c|ctx|viper|os)$/.test(m[1])) continue;
      const known = groups.has(`${rel}::${m[1]}`);
      const { prefix, mw } = known ? prefixOf(`${rel}::${m[1]}`) : { prefix: '', mw: false };
      let path = cat(prefix, m[3]) || '/';
      if (!path.startsWith('/')) path = '/' + path;
      path = path.replace(/:(\w+)/g, '{$1}').replace(/\*(\w*)/g, (_x, n: string) => `{${n || 'path'}}`);
      const line = lineAt(text, m.index ?? 0);
      const lineText = text.split('\n')[line - 1] ?? '';
      const inlineMw = /\.(?:GET|POST|PUT|PATCH|DELETE|Get|Post|Put|Patch|Delete)\(\s*"[^"]*"\s*,\s*[\w.]*(?:Auth|JWT|Jwt|Guard|Protected|Login|Token)[\w.]*\s*[,(]/.test(lineText);
      list.push({ method: m[2].toUpperCase(), path, line, framework: 'go-http', confidence: known || m[3].startsWith('/') ? 'high' : 'medium', ...(mw || inlineMw ? { public: false, roles: [], authAnnotations: ['middleware'] } : {}) });
    }
    if (list.length) out.set(rel, list);
  }
  return out;
}

export function resolveRoutes(files: WalkFile[]): ResolveResult {
  const texts = new Map<string, { ext: string; text: string }>();
  for (const f of files) {
    if (!JS_EXT.has(f.ext) && !JVM_EXT.has(f.ext) && f.ext !== 'py' && f.ext !== 'cs' && f.ext !== 'cshtml' && f.ext !== 'php' && f.ext !== 'go') continue;
    if (f.size > 1_500_000) continue;
    try { const text = readFileSync(f.abs, 'utf8'); if (!text.slice(0, 1000).includes('\0')) texts.set(f.rel, { ext: f.ext, text }); } catch { /* unreadable */ }
  }
  const consts = collectConsts(texts);
  const byFile = new Map<string, Resolved[]>(); const skip = new Map<string, Set<string>>();
  const mark = (rel: string, fw: string[]) => { const s = skip.get(rel) ?? new Set<string>(); fw.forEach((x) => s.add(x)); skip.set(rel, s); };

  for (const [rel, { ext, text }] of texts) {
    if (!JVM_EXT.has(ext)) continue;
    const r = resolveJvm(rel, text, consts);
    if (r.length) { byFile.set(rel, r); mark(rel, ['spring', 'jax-rs']); }
    else if (/@(?:RegisterRestClient|FeignClient|Client|HttpExchange)\b|import\s+retrofit2\.http/.test(text)) mark(rel, ['spring', 'jax-rs', 'micronaut']);
  }

  for (const [rel, { ext, text }] of texts) {
    if (ext !== 'cs') continue;
    const r = resolveCs(rel, text, consts);
    if (r.length) { byFile.set(rel, r); mark(rel, ['aspnet', 'aspnet-minimal']); }
  }

  for (const [rel, { ext, text }] of texts) {
    if (ext !== 'php') continue;
    const r = resolvePhp(rel, text);
    if (r.length) { byFile.set(rel, r); mark(rel, ['laravel']); }
  }
  for (const [rel, list] of resolveGoFiles(texts)) { byFile.set(rel, list); mark(rel, ['go-http']); }
  for (const [rel, list] of resolveRazor(texts, consts)) byFile.set(rel, list);

  const edges: Edge[] = []; const intrinsic = new Map<string, string>(); const nest = { prefix: '' };
  const jsRoutes = new Map<string, Array<{ v: string; method: string; path: string; line: number; framework: string }>>();
  const pyRoutes = new Map<string, Array<{ v: string; method: string; path: string; line: number; framework: string }>>();
  resolveJs(texts, consts, edges, intrinsic, jsRoutes, nest);
  resolvePy(texts, consts, edges, intrinsic, pyRoutes);
  const emit = (rel: string, list: Array<{ v: string; method: string; path: string; line: number; framework: string }>, jsStyle: boolean) => {
    const out = byFile.get(rel) ?? [];
    for (const r of list) {
      const key = jsStyle ? `${rel}::${r.v}` : r.v;
      for (const pre of prefixesFor(key, edges, intrinsic)) {
        const path = joinPaths(pre, r.path) ?? null; if (path === null) continue;
        out.push({ method: r.method, path, line: r.line, framework: r.framework, confidence: 'medium' });
      }
    }
    if (out.length) { byFile.set(rel, out); mark(rel, [...new Set(list.map((x) => x.framework))]); }
  };
  for (const [rel, list] of jsRoutes) emit(rel, list, true);
  for (const [rel, list] of pyRoutes) emit(rel, list, false);
  return { byFile, skip, nestGlobalPrefix: nest.prefix };
}
