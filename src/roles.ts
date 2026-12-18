import type { RoleCell, RoleDef, RoleSample, ScenarioMeta } from './types.js';

export const ROLE_META: ScenarioMeta = {
  id: 'ROLE-001',
  title: 'Role access matches the declared policy',
  description: 'Each role is sent to every endpoint with its own token and the answer is compared with the access policy you declared for that role. A role that reaches an endpoint its policy denies is a privilege escalation (broken function-level authorization). A role that is refused where the policy allows it is reported as policy drift in the matrix.',
  severity: 'high',
  cwe: ['CWE-285', 'CWE-862', 'CWE-863'],
  owasp: ['API5:2023 Broken Function Level Authorization'],
  references: ['https://owasp.org/API-Security/editions/2023/en/0xa5-broken-function-level-authorization/'],
  remediation: 'Enforce the role check on the server for every route (a deny-by-default guard on the route or its router), keep one authoritative role-to-route policy, and return 403 for roles that lack access. Re-run the matrix after every change to roles or routes.',
};

const METHODS = 'GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS';

/** Normalise a path template: {id}, {patientId} and :id all become {}; no trailing slash. */
export function normPath(p: string): string {
  let out = p.replace(/\{[^}]*\}/g, '{}').replace(/(^|\/):[A-Za-z_][\w-]*/g, '$1{}');
  if (out.length > 1) out = out.replace(/\/+$/, '');
  return out;
}

const esc = (s: string) => s.replace(/[.+?^$()|[\]\\{}]/g, '\\$&');

/** A rule is "[METHOD ]pattern". `*` matches anything (including slashes), `{x}` matches one path segment. */
export function compileRule(rule: string): { method?: string; re: RegExp } {
  const m = new RegExp(`^(${METHODS})\\s+(.+)$`, 'i').exec(rule.trim());
  const method = m ? m[1].toUpperCase() : undefined;
  let pat = (m ? m[2] : rule).trim();
  if (pat !== '*' && !pat.startsWith('/') && !pat.startsWith('*')) pat = `/${pat}`;
  pat = normPath(pat);
  const body = pat.split('*').map((piece) => esc(piece).replace(/\\\{\\\}/g, '[^/]+')).join('.*');
  return { method, re: new RegExp(`^${body}$`) };
}

export function ruleMatches(rule: string, method: string, path: string): boolean {
  const c = compileRule(rule);
  if (c.method && c.method !== method.toUpperCase()) return false;
  return c.re.test(normPath(path));
}

/** Deny wins over allow; anything not allowed is denied. */
export function expectedAccess(role: Pick<RoleDef, 'allow' | 'deny'>, method: string, path: string): 'allow' | 'deny' {
  if (role.deny.some((r) => ruleMatches(r, method, path))) return 'deny';
  return role.allow.some((r) => ruleMatches(r, method, path)) ? 'allow' : 'deny';
}

/** What one response says about access. 400/422, 404/405/410, 3xx and 5xx say nothing certain about authorization. */
export interface AccessRules {
  /** Extra statuses that count as a refusal (e.g. 404 for an app that hides objects), once the caller confirmed they look like "does not exist". */
  denyStatus?: number[];
  /** A redirect that is not to a sign-in page counts as access (typical after a successful form post). */
  allowRedirects?: boolean;
  /** Location of a 3xx answer, to tell "go sign in" (a refusal) from "done" (access). */
  location?: string;
}
const SIGN_IN_LOCATION = /(^|[/?=&_-])(log_?in|sign_?in|sso|auth(orize)?|authenticate|session\/new|account\/login)([/?=&_#.-]|$)/i;
/** True for a 3xx answer that sends the client to a sign-in page: how browser-style apps say "no valid session". */
export const isSignInRedirect = (status: number | undefined, location: string | undefined): boolean => status !== undefined && status >= 300 && status < 400 && !!location && SIGN_IN_LOCATION.test(location);
export function observedAccess(status?: number, rules: AccessRules = {}): RoleCell['observed'] {
  if (status === undefined) return 'unclear';
  if (status >= 200 && status < 300) return 'allow';
  if (status === 401 || status === 403) return 'deny';
  if (status >= 300 && status < 400) return rules.location && SIGN_IN_LOCATION.test(rules.location) ? 'deny' : rules.allowRedirects ? 'allow' : 'unclear';
  if (rules.denyStatus?.includes(status)) return 'deny';
  return 'unclear';
}

export interface RoleFileEntry { name: string; tokenEnv?: string; tokenCmd?: string; allow: string[]; deny: string[]; ids?: Record<string, string>; samples?: RoleSample[] }

/**
 * Parse a roles file:
 *   { "roles": { "admin": { "tokenEnv": "HP_ADMIN", "allow": ["*"] },
 *                "patient": { "tokenEnv": "HP_PATIENT", "allow": ["GET /api/v1/me", "/api/v1/patients/{id}/*"], "deny": ["/admin/*"] } } }
 * Tokens are never written in the file: tokenEnv names an environment variable, tokenCmd is a command that prints one.
 */
export function parseRolesFile(text: string): RoleFileEntry[] {
  let doc: unknown;
  try { doc = JSON.parse(text); } catch (e) { throw new Error(`roles file is not valid JSON: ${(e as Error).message}`); }
  const roles = (doc as { roles?: unknown })?.roles;
  if (!roles || typeof roles !== 'object' || Array.isArray(roles)) throw new Error('roles file needs a "roles" object, e.g. {"roles": {"admin": {"tokenEnv": "ADMIN_TOKEN", "allow": ["*"]}}}');
  const out: RoleFileEntry[] = [];
  for (const [name, raw] of Object.entries(roles as Record<string, unknown>)) {
    if (!/^[A-Za-z0-9_.-]{1,40}$/.test(name)) throw new Error(`role name "${name}" must be 1-40 letters, digits, dots, dashes or underscores`);
    const r = raw as { tokenEnv?: unknown; tokenCmd?: unknown; allow?: unknown; deny?: unknown; ids?: unknown; samples?: unknown };
    if (!r || typeof r !== 'object') throw new Error(`role "${name}" must be an object`);
    const strings = (v: unknown, what: string): string[] => {
      if (v === undefined) return [];
      if (!Array.isArray(v) || v.some((x) => typeof x !== 'string' || !x.trim())) throw new Error(`role "${name}": ${what} must be a list of non-empty strings`);
      return (v as string[]).map((x) => x.trim());
    };
    if (typeof r.tokenEnv !== 'string' && typeof r.tokenCmd !== 'string') throw new Error(`role "${name}" needs "tokenEnv" (name of an environment variable) or "tokenCmd" (a command that prints a token)`);
    if (r.allow === undefined) throw new Error(`role "${name}" needs an "allow" list (use ["*"] for everything)`);
    const strMap = (v: unknown, what: string): Record<string, string> | undefined => {
      if (v === undefined) return undefined;
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(`role "${name}": ${what} must be an object of names to values`);
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => { if (typeof x !== 'string' && typeof x !== 'number') throw new Error(`role "${name}": ${what}.${k} must be a string or number`); return [k, String(x)]; }));
    };
    const ids = strMap(r.ids, 'ids');
    let samples: RoleSample[] | undefined;
    if (r.samples !== undefined) {
      if (!Array.isArray(r.samples)) throw new Error(`role "${name}": samples must be a list of {"match": "METHOD /path", ...}`);
      samples = (r.samples as Array<Record<string, unknown>>).map((x, i) => {
        if (!x || typeof x !== 'object' || typeof x.match !== 'string' || !x.match.trim()) throw new Error(`role "${name}": samples[${i}] needs a "match" rule such as "GET /orders/{id}"`);
        if (x.path !== undefined && (typeof x.path !== 'string' || !x.path.startsWith('/'))) throw new Error(`role "${name}": samples[${i}].path must start with "/"`);
        return { match: x.match.trim(), ...(x.path ? { path: x.path as string } : {}), ...(x.ids ? { ids: strMap(x.ids, `samples[${i}].ids`) } : {}), ...(x.query ? { query: strMap(x.query, `samples[${i}].query`) } : {}), ...(x.body !== undefined ? { body: typeof x.body === 'string' ? x.body : JSON.stringify(x.body) } : {}) };
      });
    }
    out.push({ ...(ids ? { ids } : {}), ...(samples ? { samples } : {}), name, tokenEnv: typeof r.tokenEnv === 'string' ? r.tokenEnv : undefined, tokenCmd: typeof r.tokenCmd === 'string' ? r.tokenCmd : undefined, allow: strings(r.allow, 'allow'), deny: strings(r.deny, 'deny') });
  }
  if (out.length === 0) throw new Error('roles file lists no roles');
  if (out.length > 12) throw new Error('at most 12 roles are supported');
  return out;
}

/** Placeholder used for a role's token in repro commands, e.g. $ROLE_PATIENT_TOKEN. */
export const rolePlaceholder = (name: string): string => `$ROLE_${name.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_TOKEN`;

/**
 * The request a role sends to an endpoint: its own record ids in the path (each role usually owns different records, so one shared sample id makes
 * every other role look "denied"), plus any path, query or body given for that endpoint. Returns nothing when the role has no data for the endpoint.
 */
export function roleRequest(role: Pick<RoleDef, 'ids' | 'samples'>, method: string, path: string, requestPath: string): { path?: string; query?: Record<string, string>; body?: string } | undefined {
  const sample = role.samples?.find((x) => ruleMatches(x.match, method, path));
  const ids = { ...(role.ids ?? {}), ...(sample?.ids ?? {}) };
  let outPath = sample?.path;
  if (!outPath && Object.keys(ids).length) {
    const t = path.split('/'), r = requestPath.split('/');
    outPath = t.length === r.length
      ? t.map((seg, i) => { const m = /^\{(\w+)\}$|^:(\w+)$/.exec(seg); const n = m && (m[1] ?? m[2]); return n && ids[n] !== undefined ? encodeURIComponent(ids[n]) : r[i]; }).join('/')
      : path.replace(/\{(\w+)\}/g, (m0, n: string) => (ids[n] !== undefined ? encodeURIComponent(ids[n]) : '1'));
    if (outPath === requestPath) outPath = undefined;
  }
  if (!outPath && !sample?.query && sample?.body === undefined) return undefined;
  return { ...(outPath ? { path: outPath } : {}), ...(sample?.query ? { query: sample.query } : {}), ...(sample?.body !== undefined ? { body: sample.body } : {}) };
}
