import { joinPaths } from './paths.js';

export type Conf = 'high' | 'medium' | 'low';
export type Groups = Record<string, string | undefined>;
export interface Ctx { text: string; start: number; end: number }
export type Emit = { method: string; path: string } | { prefix: string };

export interface Rule {
  framework: string;
  exts?: string[];          // match by file extension (lower case, no dot)
  files?: RegExp;           // or by base file name
  re: RegExp;               // must carry the g flag
  confidence: Conf;
  map: (g: Groups, c: Ctx) => Emit[];
}

export interface Hint { exts?: string[]; files?: RegExp; re: RegExp; note: (g: RegExpExecArray) => string }

const M = (s: string): string => {
  const u = s.toUpperCase();
  return u === 'ALL' || u === 'ANY' || u === 'REQUEST' || u === 'MATCH' ? 'GET' : u;
};
const route = (g: Groups, method = g.method ?? 'GET'): Emit[] => (g.path === undefined ? [] : [{ method: M(method), path: g.path }]);
const classFollows = (c: Ctx): boolean =>
  /^\s*(?:@\w+(?:\s*\([^)]*\))?\s*|\[[^\]]*\]\s*)*(?:(?:public|private|protected|internal|final|abstract|open|sealed|static|partial|data)\s+)*(?:class|interface|object)\b/.test(c.text.slice(c.end, c.end + 500));
const firstString = (s: string): string | undefined => /"([^"]*)"|'([^']*)'/.exec(s)?.slice(1).find((x) => x !== undefined);
const SP = ['get', 'post', 'put', 'patch', 'delete'] as const;

const JS = ['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx'];

export const RULES: Rule[] = [
  // ---------- JavaScript / TypeScript ----------
  {
    framework: 'express/koa/fastify', exts: JS, confidence: 'medium',
    re: /\b(?:app|router|server|route|routes|fastify|\w+Router|\w+Routes|\w+App|\w+Server)\s*\.\s*(?<method>get|post|put|patch|delete|head|options|all)\s*(?:<[^()\n]*>)?\s*\(\s*(?<q>['"`])(?<path>\/[^'"`\n]*)\k<q>/g,
    map: (g) => route(g),
  },
  {
    framework: 'express/koa/fastify', exts: JS, confidence: 'medium',
    re: /\.route\(\s*(?<q>['"`])(?<path>\/[^'"`\n]*)\k<q>\s*\)/g,
    map: (g, c) => {
      const tail = c.text.slice(c.end, c.end + 700).split(';')[0];
      const out: Emit[] = [];
      for (const m of tail.matchAll(/(?:^|[)\s])\.\s*(get|post|put|patch|delete|all)\s*\(/g)) out.push({ method: M(m[1]), path: g.path! });
      return out;
    },
  },
  {
    framework: 'hapi/fastify-route', exts: JS, confidence: 'medium',
    re: /method\s*:\s*['"`](?<method>GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)['"`]\s*,\s*(?:path|url)\s*:\s*['"`](?<path>\/[^'"`\n]*)['"`]/gi,
    map: (g) => route(g),
  },
  {
    framework: 'hapi/fastify-route', exts: JS, confidence: 'medium',
    re: /(?:path|url)\s*:\s*['"`](?<path>\/[^'"`\n]*)['"`]\s*,\s*method\s*:\s*['"`](?<method>GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)['"`]/gi,
    map: (g) => route(g),
  },
  {
    framework: 'nestjs', exts: ['ts', 'js'], confidence: 'high',
    re: /@Controller\(\s*(?:(?<q>['"`])(?<path>[^'"`]*)\k<q>|\{[^}]*?path\s*:\s*(?<q2>['"`])(?<path2>[^'"`]*)\k<q2>)?/g,
    map: (g) => [{ prefix: g.path ?? g.path2 ?? '' }],
  },
  {
    framework: 'nestjs', exts: ['ts', 'js'], confidence: 'high',
    re: /@(?<method>Get|Post|Put|Patch|Delete|Head|Options|All)\(\s*(?:(?<q>['"`])(?<path>[^'"`]*)\k<q>)?\s*\)/g,
    map: (g) => [{ method: M(g.method!), path: g.path ?? '' }],
  },
  // ---------- Python ----------
  {
    framework: 'flask/sanic/quart', exts: ['py'], confidence: 'high',
    re: /@\w+(?:\.\w+)*\.route\(\s*(?<q>['"])(?<path>[^'"]*)\k<q>(?<rest>[^)]*)\)/g,
    map: (g) => {
      const ms = /methods\s*=\s*[[(]([^\])]*)[\])]/.exec(g.rest ?? '');
      const methods = ms ? [...ms[1].matchAll(/['"](\w+)['"]/g)].map((x) => M(x[1])) : ['GET'];
      return methods.map((method) => ({ method, path: g.path! }));
    },
  },
  {
    framework: 'fastapi/flask2', exts: ['py'], confidence: 'high',
    re: /@\w+(?:\.\w+)*\.(?<method>get|post|put|patch|delete|head|options)\(\s*(?<q>['"])(?<path>[^'"]*)\k<q>/g,
    map: (g) => route(g),
  },
  {
    framework: 'fastapi/flask2', exts: ['py'], confidence: 'medium',
    re: /APIRouter\([^)]*?prefix\s*=\s*(?<q>['"])(?<path>[^'"]*)\k<q>/g,
    map: (g) => [{ prefix: g.path ?? '' }],
  },
  {
    framework: 'aiohttp', exts: ['py'], confidence: 'medium',
    re: /\b(?:web|routes|\w+_routes)\.(?<method>get|post|put|patch|delete)\(\s*(?<q>['"])(?<path>\/[^'"]*)\k<q>/g,
    map: (g) => route(g),
  },
  {
    framework: 'django', files: /^urls?\.py$/, confidence: 'low',
    re: /\b(?:path|re_path|url)\(\s*r?(?<q>['"])(?<path>[^'"]*)\k<q>\s*,(?!\s*include\s*\()/g,
    map: (g) => route(g, 'GET'),
  },
  // ---------- Java / Kotlin / Scala ----------
  {
    framework: 'spring', exts: ['java', 'kt', 'kts', 'groovy', 'scala'], confidence: 'high',
    re: /@(?<method>Get|Post|Put|Patch|Delete)Mapping\b(?:\s*\(\s*(?:(?:value|path)\s*=\s*)?\{?\s*"(?<path>[^"]*)")?/g,
    map: (g) => [{ method: M(g.method!), path: g.path ?? '' }],
  },
  {
    framework: 'spring', exts: ['java', 'kt', 'kts', 'groovy', 'scala'], confidence: 'high',
    re: /@RequestMapping\s*\((?<args>[^)]*)\)/g,
    map: (g, c) => {
      const path = firstString(g.args ?? '') ?? '';
      if (classFollows(c)) return [{ prefix: path }];
      const ms = [...(g.args ?? '').matchAll(/(?:RequestMethod\.)?\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)].map((x) => x[1]);
      return (ms.length ? ms : ['GET']).map((method) => ({ method, path }));
    },
  },
  {
    framework: 'jax-rs', exts: ['java', 'kt'], confidence: 'medium',
    re: /@Path\s*\(\s*"(?<path>[^"]*)"\s*\)/g,
    map: (g, c) => {
      if (classFollows(c)) return [{ prefix: g.path ?? '' }];
      // the verb annotation nearest to this @Path (it may come before or after it)
      const from = Math.max(0, c.start - 220);
      const win = c.text.slice(from, c.end + 220);
      let best: { v: string; d: number } | undefined;
      for (const m of win.matchAll(/@(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)) {
        const d = Math.abs(from + (m.index ?? 0) - c.start);
        if (!best || d < best.d) best = { v: m[1], d };
      }
      return best ? [{ method: best.v, path: g.path ?? '' }] : [];
    },
  },
  {
    framework: 'ktor', exts: ['kt'], confidence: 'medium',
    re: /^[ \t]*(?<method>get|post|put|patch|delete|head|options)\(\s*"(?<path>\/[^"]*)"\s*\)\s*\{/gm,
    map: (g) => route(g),
  },
  {
    framework: 'play-routes', files: /^(routes|.*\.routes)$/, confidence: 'high',
    re: /^(?<method>GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(?<path>\/\S*)\s+\S+/gm,
    map: (g) => route(g),
  },
  // ---------- C# / .NET ----------
  {
    framework: 'aspnet', exts: ['cs'], confidence: 'high',
    re: /\[\s*Route\(\s*"(?<path>[^"]*)"\s*\)\s*\]/g,
    map: (g, c) => {
      if (!classFollows(c)) return [];
      const cls = /class\s+(\w+?)(?:Controller)?\b/.exec(c.text.slice(c.end, c.end + 500))?.[1] ?? '';
      return [{ prefix: (g.path ?? '').replace(/\[controller\]/gi, cls.toLowerCase()) }];
    },
  },
  {
    framework: 'aspnet', exts: ['cs'], confidence: 'high',
    re: /\[\s*Http(?<method>Get|Post|Put|Patch|Delete|Head|Options)(?:\(\s*(?:Template\s*=\s*)?"(?<path>[^"]*)"[^)]*\))?\s*\]/g,
    map: (g) => [{ method: M(g.method!), path: g.path ?? '' }],
  },
  {
    framework: 'aspnet-minimal', exts: ['cs'], confidence: 'high',
    re: /\.Map(?<method>Get|Post|Put|Patch|Delete)\(\s*"(?<path>[^"]*)"/g,
    map: (g) => route(g),
  },
  // ---------- Go ----------
  {
    framework: 'go-http', exts: ['go'], confidence: 'medium',
    re: /\b(?!(?:http|client|httpClient|resty|req|rest|cache|redis|db|ctx|c|r\.Header|viper|os)\.)\w+\.(?<method>GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|Get|Post|Put|Patch|Delete|Head|Options)\(\s*"(?<path>\/[^"]*)"/g,
    map: (g) => route(g),
  },
  {
    framework: 'go-http', exts: ['go'], confidence: 'medium',
    re: /\.(?:HandleFunc|Handle)\(\s*"(?:(?<method>GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+)?(?<path>\/[^"\s]*)"(?:[^\n]*?\.Methods\(\s*"(?<m2>[A-Z]+)")?/g,
    map: (g) => route(g, g.method ?? g.m2 ?? 'GET'),
  },
  // ---------- Ruby ----------
  {
    framework: 'rails-routes', files: /^routes\.rb$/, confidence: 'medium',
    re: /^[ \t]*(?<method>get|post|put|patch|delete)\s+['"](?<path>[^'"]+)['"]/gm,
    map: (g) => route(g),
  },
  {
    framework: 'rails-routes', files: /^routes\.rb$/, confidence: 'low',
    re: /^[ \t]*resources?\s+:(?<name>\w+)/gm,
    map: (g) => {
      const n = g.name!;
      return [
        { method: 'GET', path: `/${n}` }, { method: 'POST', path: `/${n}` }, { method: 'GET', path: `/${n}/{id}` },
        { method: 'PUT', path: `/${n}/{id}` }, { method: 'PATCH', path: `/${n}/{id}` }, { method: 'DELETE', path: `/${n}/{id}` },
      ];
    },
  },
  {
    framework: 'sinatra/grape', exts: ['rb'], confidence: 'medium',
    re: /^[ \t]*(?<method>get|post|put|patch|delete)\s+['"](?<path>\/[^'"]*)['"]/gm,
    map: (g) => route(g),
  },
  // ---------- PHP ----------
  {
    framework: 'laravel', exts: ['php'], confidence: 'high',
    re: /Route::(?<method>get|post|put|patch|delete|any|options|match)\(\s*(?:\[[^\]]*\]\s*,\s*)?['"](?<path>[^'"]*)['"]/g,
    map: (g) => route(g),
  },
  {
    framework: 'symfony/laravel-attr', exts: ['php'], confidence: 'high',
    re: /#\[Route\(\s*['"](?<path>[^'"]*)['"](?<rest>[^\n]*?)\)\s*\]/g,
    map: (g) => {
      const ms = /methods\s*:\s*\[\s*([^\]]*)\]/.exec(g.rest ?? '');
      const methods = ms ? [...ms[1].matchAll(/['"](\w+)['"]/g)].map((x) => M(x[1])) : ['GET'];
      return methods.map((method) => ({ method, path: g.path! }));
    },
  },
  {
    framework: 'slim', exts: ['php'], confidence: 'medium',
    re: /\$\w+->(?<method>get|post|put|patch|delete)\(\s*['"](?<path>\/[^'"]*)['"]/g,
    map: (g) => route(g),
  },
  // ---------- Rust ----------
  {
    framework: 'actix/rocket', exts: ['rs'], confidence: 'high',
    re: /#\[(?<method>get|post|put|patch|delete|head|options)\(\s*"(?<path>[^"]*)"/g,
    map: (g) => route(g),
  },
  {
    framework: 'axum', exts: ['rs'], confidence: 'medium',
    re: /\.route\(\s*"(?<path>\/[^"]*)"\s*,\s*(?<method>get|post|put|patch|delete|head|options)\b/g,
    map: (g, c) => {
      const line = c.text.slice(c.end, c.end + 160).split('\n')[0];
      const extra = [...line.matchAll(/\.(get|post|put|patch|delete)\(/g)].map((x) => M(x[1]));
      return [g.method!, ...extra].map((m) => ({ method: M(m), path: g.path! }));
    },
  },
  // ---------- Elixir / Swift / C++ ----------
  {
    framework: 'phoenix', exts: ['ex', 'exs'], confidence: 'medium',
    re: /^[ \t]*(?<method>get|post|put|patch|delete)\s+"(?<path>\/[^"]*)"/gm,
    map: (g) => route(g),
  },
  {
    framework: 'vapor', exts: ['swift'], confidence: 'medium',
    re: /\b(?:app|routes|\w+[Gg]roup|\w+Routes)\.(?<method>get|post|put|patch|delete)\((?<args>[^)]*)\)/g,
    map: (g) => {
      const segs: string[] = [];
      for (const part of (g.args ?? '').split(',')) { const m = /^\s*"([^"]*)"\s*$/.exec(part); if (m) segs.push(m[1]); else break; }
      return segs.length ? [{ method: M(g.method!), path: segs.join('/') }] : [];
    },
  },
  {
    framework: 'crow/httplib', exts: ['cpp', 'cc', 'cxx', 'hpp', 'h'], confidence: 'medium',
    re: /CROW_ROUTE\(\s*\w+\s*,\s*"(?<path>[^"]*)"\s*\)(?:\s*\.methods\(\s*"(?<method>\w+)"_method)?/g,
    map: (g) => route(g, g.method ?? 'GET'),
  },
  {
    framework: 'crow/httplib', exts: ['cpp', 'cc', 'cxx', 'hpp', 'h'], confidence: 'medium',
    re: /\b\w+\.(?<method>Get|Post|Put|Patch|Delete)\(\s*"(?<path>\/[^"]*)"/g,
    map: (g) => route(g),
  },
];

/** Notes about mount prefixes the extractors cannot resolve; surfaced in the coverage report. */
export const HINTS: Hint[] = [
  { exts: ['ts', 'js'], re: /setGlobalPrefix\(\s*['"`]([^'"`]+)['"`]/g, note: (m) => `NestJS global prefix "${m[1]}" detected: route paths are relative to it (use --prefix /${m[1].replace(/^\//, '')})` },
  { exts: JS, re: /\.use\(\s*['"`](\/[\w\-/]+)['"`]\s*,\s*\w*[Rr]outer/g, note: (m) => `Express router mounted at "${m[1]}": routes in that router file are relative to it (use --prefix ${m[1]} if all routes share it)` },
  { exts: ['py'], re: /include_router\([^)]*?prefix\s*=\s*['"]([^'"]+)['"]/g, note: (m) => `FastAPI router included with prefix "${m[1]}": its routes are relative to it` },
  { exts: ['py'], re: /\binclude\(\s*['"]([\w.]+)['"]/g, note: (m) => `Django include("${m[1]}"): URLs from that module are relative to the including pattern` },
  { files: /^application.*\.(properties|ya?ml)$/, re: /(?:server\.servlet\.context-path|spring\.mvc\.servlet\.path)\s*[=:]\s*(\S+)/g, note: (m) => `Spring context/servlet path "${m[1]}": controller paths are relative to it (use --prefix ${m[1]})` },
  { exts: ['cs'], re: /\b(?:UsePathBase|MapGroup)\(\s*"([^"]+)"/g, note: (m) => `ASP.NET path base/group "${m[1]}": affected routes are relative to it` },
  { exts: ['rb'], re: /^\s*namespace\s+:(\w+)/gm, note: (m) => `Rails namespace :${m[1]}: routes inside it are under /${m[1]}` },
  { exts: ['php'], re: /Route::prefix\(\s*['"]([^'"]+)['"]\s*\)/g, note: (m) => `Laravel route prefix "${m[1]}": grouped routes are relative to it (api.php is usually under /api)` },
];

export const CODE_EXTS = new Set(['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'py', 'java', 'kt', 'kts', 'scala', 'groovy', 'cs', 'go', 'rb', 'php', 'rs', 'ex', 'exs', 'swift', 'cpp', 'cc', 'cxx', 'hpp', 'h', 'dart', 'lua']);
export { joinPaths };
