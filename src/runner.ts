import { isGraphqlEndpoint } from './graphql.js';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { SCENARIOS, type Expect, type Probe, type Scenario, type ScenarioCtx } from './scenarios.js';
import { isJwt, resignWith } from './jwt.js';
import { FALLBACK_TYPES, convertBody, headerHints, parseValidationErrors, patchBody } from './prep.js';
import { redact } from './tokens.js';
import { ruleMatches, roleRequest } from './roles.js';
import { sampleQueryValue } from './discover/patterns.js';
import { maxLeakSeverity, scanLeaks, describeLeaks, setKnownHosts } from './leaks.js';
import { runLifecycle } from './lifecycle.js';
import { runFlows } from './flows.js';
import { cookieMode, withCsrf } from './http.js';
import { expectedAccess, isSignInRedirect, observedAccess, ROLE_META, rolePlaceholder } from './roles.js';
import type { Credentials, GuardCheck, LeakFinding, Report, Result, RoleCell, RoleDef, RoleMatrix, RunConfig, Endpoint } from './types.js';

// Single source of truth: package.json (dist/runner.js sits one level below the package root).
declare const __AUTHPROBE_VERSION__: string | undefined; // injected by the single-file bundler
export const VERSION: string = typeof __AUTHPROBE_VERSION__ !== 'undefined' ? __AUTHPROBE_VERSION__ : JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
// Responses that say "this route/resource does not exist (for this caller)", not "auth was (not) enforced".
// Treating them as FAIL produced false critical findings whenever the sample path id did not exist.
const INCONCLUSIVE_STATUS = new Set([404, 405, 410]);
// Scenarios whose verdict is only meaningful if a valid token is accepted (2xx) on the same endpoint.
const NEEDS_BASELINE = new Set(['AUTH-003', 'AUTH-004', 'AUTH-005', 'AUTH-006', 'AUTH-007', 'AUTH-008', 'AUTH-012', 'AUTH-015', 'AUTH-016', 'AUTH-017', 'AUTH-018', 'AUTH-019', 'AUTH-021', 'AUTH-024', 'AUTHZ-001', 'AUTHZ-002', 'AUTHZ-003', 'AUTHZ-004', 'AUTHZ-005', 'AUTHZ-006', 'JWTX-001', 'CHAN-001', 'CACHE-001', 'MASS-001', 'TENANT-001']);
// Bypass-variant scenarios say nothing new about an endpoint that already answers 2xx with no credentials at all (AUTH-001).
// On an endpoint that already answers 2xx with no credentials (AUTH-001 FAIL), every other credential-based probe is redundant:
// report the one critical finding and keep only checks that are about something else (headers, leaks, caching, rate limiting, CORS...).
const KEEP_WHEN_OPEN = new Set(['AUTH-001', 'AUTH-013', 'AUTH-014', 'HDR-001', 'LEAK-001', 'LEAK-002', 'CACHE-001', 'RATE-001', 'RESP-001', 'TLS-001', 'PUBLIC-001', 'CORS-001', 'PAYLOAD-001', 'INJ-001', 'MASS-001', 'TENANT-001']);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const EXPECT_TEXT: Record<Expect, string> = {
  reject: 'HTTP 401 or 403',
  forbidden: 'HTTP 403 (401 accepted)',
  'not-success': 'any non-2xx response',
};

function verdict(expect: Expect, status: number, accept400 = false): boolean {
  if (expect === 'not-success') return status < 200 || status >= 300;
  if (expect === 'forbidden') return status === 401 || status === 403;
  return status === 401 || status === 403 || (accept400 && status === 400);
}
// 400/422 mean the request was rejected by validation, so the auth layer was never evaluated: an error, not a rejection.
const VALIDATION_STATUS = new Set([400, 422]);

type Sent = { status?: number; url: string; error?: string; headers?: Record<string, string>; body?: string };

function rawSend(full: string, method: string, pairs: Array<[string, string]>, body: string | undefined, contentType: string | undefined, timeoutMs: number): Promise<Sent> {
  return new Promise((resolve) => {
    let u: URL;
    try { u = new URL(full); } catch (e) { resolve({ url: full, error: (e as Error).message }); return; }
    const flat: string[] = ['Host', u.host, 'User-Agent', `authprobe/${VERSION}`, 'Accept', 'application/json', 'Connection', 'close'];
    for (const [k, v] of pairs) flat.push(k, v);
    if (body !== undefined) flat.push('Content-Type', contentType ?? 'application/json', 'Content-Length', String(Buffer.byteLength(body)));
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request({ hostname: u.hostname, port: u.port || undefined, path: u.pathname + u.search, method, headers: flat as unknown as http.OutgoingHttpHeaders, timeout: timeoutMs }, (res) => {
      const chunks: Buffer[] = []; let n = 0;
      res.on('data', (c: Buffer) => { if (n < 4096) { chunks.push(c); n += c.length; } });
      res.on('end', () => {
        const headers: Record<string, string> = {};
        for (const [k, v] of Object.entries(res.headers)) headers[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : String(v ?? '');
        resolve({ status: res.statusCode, url: full, headers, body: Buffer.concat(chunks).toString('utf8').slice(0, 4096) });
      });
    });
    req.on('timeout', () => req.destroy(new Error('request timed out')));
    req.on('error', (e) => resolve({ url: full, error: e.message }));
    if (body !== undefined) req.write(body);
    req.end();
  });
}

const BODY_METHODS = ['POST', 'PUT', 'PATCH'];
function requestHeaders(cfg: Pick<RunConfig, 'extraHeaders' | 'autoHeaders'>, e: Endpoint): Record<string, string> {
  const out: Record<string, string> = {};
  if (cfg.autoHeaders !== false) for (const h of e.requiredHeaders ?? []) out[h.toLowerCase()] = 'authprobe-test';
  for (const [k, v] of Object.entries(cfg.extraHeaders ?? {})) out[k.toLowerCase()] = v;
  return out;
}

/** The request a probe turns into: URL, method and body. Shared by send() and the repro builder so both always agree. */
function planRequest(cfg: RunConfig, e: Endpoint, p: Probe): { full: string; method: string; data?: string; ctype?: string; withBody: boolean } {
  // Built from strings on purpose: URL() would normalise "//x" and ";" path variants away.
  let full = (p.baseUrl ?? cfg.baseUrl).replace(/\/$/, '') + (p.path ?? e.requestPath);
  // Query parameters the handler reads are sent with sample values, so a missing one cannot answer 400 before the auth layer is reached (a probe's own query wins).
  const auto: Record<string, string> = {};
  if (cfg.autoHeaders !== false) for (const n of e.requiredQuery ?? []) auto[n] = sampleQueryValue(n);
  const qp = { ...auto, ...(p.query ?? {}) };
  if (Object.keys(qp).length) full += (full.includes('?') ? '&' : '?') + new URLSearchParams(qp).toString();
  const method = p.method ?? e.method;
  // Body-carrying methods always get a body, so a missing body is never what stops the request before auth.
  const rb = e.requestBody ?? (BODY_METHODS.includes(method) ? { contentType: 'application/json', data: '{}' } : undefined);
  const carries = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
  const data = p.body ?? (carries ? rb?.data : undefined);
  const ctype = p.contentType ?? rb?.contentType;
  return { full, method, data, ctype, withBody: carries && data !== undefined };
}

/** Raw header pairs with cookie-session mode applied. */
function cookieRaw(cfg: RunConfig, raw: Array<[string, string]>): Array<[string, string]> {
  if (!cfg.sessionCookie) return raw;
  return raw.map(([k, v]): [string, string] => { const m = k.toLowerCase() === 'authorization' ? /^Bearer\s+(.*)$/i.exec(v) : null; return m ? ['cookie', `${cfg.sessionCookie}=${m[1]}`] : [k, v]; });
}

/** Slow endpoints (reports, exports) can be given more time than the run-wide default. */
export function timeoutFor(cfg: Pick<RunConfig, 'timeoutMs' | 'endpointTimeouts'>, e: Pick<Endpoint, 'method' | 'path'>): number {
  return cfg.endpointTimeouts?.find((t) => ruleMatches(t.rule, e.method, e.path))?.ms ?? cfg.timeoutMs;
}

async function send(cfg: RunConfig, e: Endpoint, p: Probe): Promise<Sent> {
  const { full, method, data, ctype, withBody } = planRequest(cfg, e, p);
  const tmo = timeoutFor(cfg, e);
  if (p.rawHeaders) {
    const pre = Object.entries(withCsrf(cfg, method, requestHeaders(cfg, e)));
    const raw = cookieRaw(cfg, p.rawHeaders);
    return rawSend(full, method, [...pre, ...raw], withBody ? data : undefined, ctype, tmo);
  }
  try {
    const res = await fetch(full, {
      method,
      headers: { 'user-agent': `authprobe/${VERSION}`, ...(cfg.runId ? { 'x-authprobe-run': cfg.runId } : {}), accept: 'application/json', ...requestHeaders(cfg, e), ...(withBody ? { 'content-type': ctype ?? 'application/json' } : {}), ...withCsrf(cfg, method, cookieMode(cfg, p.headers ?? {})) },
      ...(withBody ? { body: data } : {}),
      redirect: 'manual',
      signal: AbortSignal.timeout(tmo),
    });
    const body = (await res.text().catch(() => '')).slice(0, 4096);
    const headers: Record<string, string> = {};
    res.headers.forEach((value, key) => { headers[key.toLowerCase()] = value; });
    return { status: res.status, url: full, headers, body };
  } catch (err) {
    return { url: full, error: (err as Error).message };
  }
}

const CRED_PLACEHOLDERS: Array<[keyof Credentials, string]> = [
  ['valid', 'VALID_TOKEN'], ['lowPrivilege', 'LOW_PRIV_TOKEN'], ['expired', 'EXPIRED_TOKEN'], ['otherUser', 'OTHER_USER_TOKEN'], ['unlistedApp', 'UNLISTED_APP_TOKEN'],
  ['wrongAudience', 'WRONG_AUDIENCE_TOKEN'], ['wrongIssuer', 'WRONG_ISSUER_TOKEN'], ['idToken', 'ID_TOKEN'], ['refreshToken', 'REFRESH_TOKEN'], ['foreignEnv', 'OTHER_ENV_TOKEN'], ['revoked', 'REVOKED_TOKEN'],
];
/** Every credential value the run holds, mapped to the shell variable name that stands for it in repro commands (longest first). */
export function placeholdersFor(cr: Credentials, roles: RoleDef[] = []): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [k, name] of CRED_PLACEHOLDERS) { const v = cr[k]; if (typeof v === 'string' && v.length > 6) out.push([v, name]); }
  for (const r of roles) if (r.token.length > 6) out.push([r.token, rolePlaceholder(r.name).slice(1)]);
  return out.sort((a, b) => b[0].length - a[0].length);
}

/** Quote for a POSIX shell: single quotes, or double quotes when a $PLACEHOLDER must expand (every other $, `, \ and " is escaped). */
function shq(s: string, names: string[]): string {
  const used = names.filter((n) => s.includes(`\u0001${n}\u0002`));
  if (!used.length) return `'${s.replace(/'/g, `'\\''`)}'`;
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\u0001') { const end = s.indexOf('\u0002', i); out += '${' + s.slice(i + 1, end) + '}'; i = end; continue; }
    out += ch === '$' || ch === '\\' || ch === '"' || ch === '`' ? `\\${ch}` : ch;
  }
  return `"${out}"`;
}

/**
 * A curl command that repeats a probe. Credentials are shell variables (${VALID_TOKEN}), never values; tokens the probe forged or
 * re-signed are described by the probe's name because they cannot be reproduced without the tool (and re-signed ones are usable credentials).
 */
export function buildRepro(cfg: RunConfig, e: Endpoint, p: Probe, ph: Array<[string, string]>, secrets: Array<string | undefined>): string {
  const { full, method, data, ctype, withBody } = planRequest(cfg, e, p);
  const mark = (v: string): string => {
    let out = v;
    for (const [tok, name] of ph) out = out.split(tok).join(`\u0001${name}\u0002`);
    return out.replace(/eyJ[\w-]+\.[\w-]*\.[\w-]*/g, `<token built by probe: ${p.label}>`);
  };
  const names = [...new Set(ph.map(([, n]) => n))];
  const sensitive = /key|token|secret|auth|cookie|password|session/i;
  const hdrs: Array<[string, string]> = [];
  const add = (k: string, v: string) => {
    let val = mark(v);
    if (sensitive.test(k) && !/\u0001/.test(val) && Object.keys(cfg.extraHeaders ?? {}).some((x) => x.toLowerCase() === k.toLowerCase())) val = '<redacted>';
    hdrs.push([k, val]);
  };
  for (const [k, v] of Object.entries(requestHeaders(cfg, e))) add(k, v);
  if (p.rawHeaders) for (const [k, v] of cookieRaw(cfg, p.rawHeaders)) add(k, v);
  else for (const [k, v] of Object.entries(cookieMode(cfg, p.headers ?? {}))) add(k, v);
  if (withBody) add('content-type', ctype ?? 'application/json');
  const lines = [`curl -i --path-as-is --max-time 15 ${method === 'HEAD' ? '-I' : `-X ${method}`}`, `  ${shq(mark(redact(full, secrets)), names)}`];
  for (const [k, v] of hdrs) lines.push(`  -H ${shq(`${k}: ${v}`, names)}`);
  if (withBody && data !== undefined) {
    const body = data.length > 2000 ? data.slice(0, 2000) : data;
    lines.push(`  --data-raw ${shq(mark(redact(body, secrets)), names)}`);
    if (data.length > 2000) lines.push(`  # body truncated: ${data.length} bytes in the probe, first 2000 shown`);
  }
  return lines.join(' \\\n').replace(/ \\\n  # /, '\n  # ');
}

/** Pick the media type for an endpoint: explicit --content-types, then the handler's declared consumes, then the generated one. */
function chooseContentType(cfg: RunConfig, e: Endpoint): void {
  const rb = e.requestBody; if (!rb) return;
  const key = `${e.method} ${e.path}`;
  const want = cfg.contentTypes?.[key] ?? cfg.contentTypes?.[e.method] ?? cfg.contentTypes?.['*'] ?? (e.consumes?.length && !e.consumes.some((c) => c.split(';')[0].trim() === rb.contentType) ? e.consumes[0] : undefined);
  if (!want || want === rb.contentType) return;
  const data = convertBody(rb.data, want);
  if (data !== null) e.requestBody = { contentType: want, data };
}

export async function run(cfg: RunConfig): Promise<Report> {
  const startedAt = new Date().toISOString();
  const cr = cfg.credentials;
  const secrets = [cr.valid, cr.lowPrivilege, cr.expired, cr.otherUser, cr.unlistedApp, cr.unregisteredJwt, cr.signingSecret, cr.wrongAudience, cr.wrongIssuer, cr.idToken, cr.refreshToken, cr.foreignEnv, cr.revoked, ...(cfg.roles ?? []).map((r) => r.token)];
  const placeholders = placeholdersFor(cr, cfg.roles);
  const results: Result[] = [];
  const leakLog: LeakFinding[] = [];
  const inspected = new Map<string, number>();
  const hostOf = (u: string): string => { try { return new URL(u).hostname; } catch { return ''; } };
  const ignoreHosts = [hostOf(cfg.baseUrl), ...(cfg.knownHosts ?? [])].filter(Boolean);
  setKnownHosts(ignoreHosts);
  /** Scan one response for sensitive details; only error responses (and 5xx especially) are inspected. */
  const inspect = (label: string, scenarioId: string, probe: string, r: { status?: number; headers?: Record<string, string>; body?: string }): void => {
    // GraphQL reports failures as HTTP 200 with an errors array, so those bodies are scanned too.
    if (r.status === undefined || (r.status < 400 && !(scenarioId.startsWith('GQL') && /"errors"/.test(r.body ?? '')))) return;
    inspected.set(label, (inspected.get(label) ?? 0) + 1);
    for (const h of scanLeaks(r.headers ?? {}, r.body ?? '', { ignoreHosts })) {
      if (leakLog.some((x) => x.endpoint === label && x.category === h.category && x.label === h.label && x.evidence === h.evidence)) continue;
      leakLog.push({ endpoint: label, scenarioId, probe, status: r.status, category: h.category, severity: h.severity, label: h.label, evidence: redact(h.evidence, secrets) });
    }
  };
  const preparation: Array<{ endpoint: string; note: string }> = [];
  /** HTTP status of the request that carries the valid token, per endpoint: the best evidence that a route exists (an app may answer 401 before it ever looks for the route). */
  const baselines: Record<string, number> = {};
  const interval = cfg.rateLimitPerSec > 0 ? 1000 / cfg.rateLimitPerSec : 0;
  const active = SCENARIOS.filter((s) => (!cfg.scenarios || cfg.scenarios.includes(s.meta.id)) && (!s.module || cfg.modules?.includes(s.module)));
  const perEndpoint = active.filter((s) => !s.global && !s.synthetic && !s.publicOnly);
  const publicOnly = active.filter((s) => s.publicOnly);
  const globals = active.filter((s) => s.global && !s.burst);
  const bursts = active.filter((s) => s.global && s.burst);
  const payloadSizeBytes = cfg.payloadSizeBytes ?? 10 * 1024 * 1024;

  // A 429 says nothing about authentication, and once a limiter trips every following answer is spoiled: wait it out (Retry-After, capped), then ask again.
  let pauseUntil = 0; let rateLimited = 0; let csrfBlocked = 0;
  const retryAfterMs = (h: Record<string, string> | undefined, attempt: number): number => {
    const v = h?.['retry-after'];
    if (v !== undefined) { const ms = /^\d+$/.test(v) ? Number(v) * 1000 : Date.parse(v) - Date.now(); if (!Number.isNaN(ms)) return Math.min(30_000, Math.max(0, ms)); }
    return 1500 * (attempt + 1);
  };
  const throttled = async <T>(fn: () => Promise<T>): Promise<T> => {
    if (pauseUntil > Date.now()) await sleep(pauseUntil - Date.now());
    const r = await fn();
    if (interval) await sleep(interval);
    return r;
  };
  // Many applications answer every unknown path with the same page (a single-page-app shell, a home page, a custom 404 that returns 200). A path variant that
  // gets exactly that page was not served the protected resource, so it is not a bypass. The fallback is learned once per method from two requests with no credentials.
  const fallbackCache = new Map<string, Promise<string[]>>();
  const baselineBody = new Map<string, string>();   // what the protected resource itself returns to a valid token
  const norm = (b: string | undefined): string => (b ?? '').replace(/\s+/g, ' ').trim().slice(0, 2000);
  const fallbackBodies = (e: Endpoint): Promise<string[]> => {
    const key = e.method;
    if (!fallbackCache.has(key)) {
      fallbackCache.set(key, (async () => {
        const out: string[] = [];
        for (const path of [`/authprobe-unknown-${Math.random().toString(36).slice(2, 10)}`, '/']) {
          const r = await throttled(() => send(cfg, { ...e, path, requestPath: path, requestBody: undefined }, { label: 'fallback page', path, expect: 'not-success' }));
          if (r.status !== undefined && r.status >= 200 && r.status < 300 && norm(r.body)) out.push(norm(r.body));
        }
        return out;
      })());
    }
    return fallbackCache.get(key)!;
  };
  /** One request that waits out a rate limiter (429) up to twice before giving its answer. */
  /** True once any 401 carried WWW-Authenticate: from then on a 401 without it is an application answer (bad input), not a failed authentication. */
  let wwwAuthSeen = false;
  /** Records the run's own writes created (2xx answers to POST), so they can be removed afterwards. */
  const created: Array<{ request: string; status: number; id?: string; location?: string }> = [];
  const sendWait = async (e: Endpoint, p: Probe): Promise<Sent> => {
    let r = await throttled(() => send(cfg, e, p));
    for (let attempt = 0; r.status === 429 && attempt < 2; attempt++) { pauseUntil = Date.now() + retryAfterMs(r.headers, attempt); r = await throttled(() => send(cfg, e, p)); }
    // A connection reset on a well-formed request is usually a busy server or a keep-alive socket it closed, not an answer about authentication: once more.
    if (r.error && /socket hang up|ECONNRESET|other side closed|UND_ERR_SOCKET/i.test(r.error) && !p.networkErrorOk && !p.rawHeaders) { await new Promise((res) => setTimeout(res, 200)); r = await throttled(() => send(cfg, e, p)); }
    if (r.status === 401 && r.headers && Object.keys(r.headers).some((k) => k.toLowerCase() === 'www-authenticate')) wwwAuthSeen = true;
    if ((p.method ?? e.method) === 'POST' && r.status !== undefined && r.status >= 200 && r.status < 300 && created.length < 500) {
      const loc = r.headers?.['location'];
      let id: string | undefined; try { const j = JSON.parse(r.body ?? ''); const d = j?.data ?? j; const v = d?.id ?? d?.uuid ?? d?._id ?? d?.ID; if (typeof v === 'string' || typeof v === 'number') id = String(v); } catch { /* not JSON */ }
      if (loc || id) created.push({ request: `POST ${e.path}`, status: r.status, ...(id ? { id } : {}), ...(loc ? { location: loc } : {}) });
    }
    return r;
  };
  // Routes that end or switch the session (logout, revoke...) kill the token they are called with, so they run after everything else that needs it.
  const SESSION_END = /(^|[/_-])(log_?out|sign_?out|log_?off|sign_?off|revoke|invalidate|end_?session|disconnect|deauthori[sz]e)([/_?-]|$)/i;
  const isSessionEnding = (x: { method: string; path: string }): boolean => SESSION_END.test(x.path) || (cfg.sessionEnding ?? []).some((r) => ruleMatches(r, x.method, x.path));
  const bearerProbe = (label: string, token: string | undefined): Probe => ({ label, headers: token ? { authorization: `Bearer ${token}` } : {}, expect: 'reject' });

  /** Sends one probe and records one result; a failing result carries a curl command that repeats it. */
  const issued = new Set<string>();
  /** On a session-ending route the token a probe carries may already be spent: swap in a fresh one first. */
  const withFreshToken = async (e: Endpoint, p: Probe): Promise<Probe> => {
    if (!cfg.refreshToken || !cr.valid || !isSessionEnding(e)) return p;
    issued.add(cr.valid);
    const carried = [...issued].find((t) => JSON.stringify([p.headers, p.rawHeaders, p.body, p.query]).includes(t));
    if (!carried) return p;
    const fresh = await cfg.refreshToken('valid').catch(() => undefined);
    if (!fresh) return p;
    if (!issued.has(fresh)) { secrets.push(fresh); placeholders.push([fresh, 'VALID_TOKEN']); }
    cr.valid = fresh; issued.add(fresh);
    const sw = (x: string): string => x.split(carried).join(fresh);
    return {
      ...p,
      ...(p.headers ? { headers: Object.fromEntries(Object.entries(p.headers).map(([k, v]) => [k, sw(v)])) } : {}),
      ...(p.rawHeaders ? { rawHeaders: p.rawHeaders.map(([k, v]): [string, string] => [k, sw(v)]) } : {}),
      ...(p.body !== undefined ? { body: sw(p.body) } : {}),
      ...(p.query ? { query: Object.fromEntries(Object.entries(p.query).map(([k, v]) => [k, sw(v)])) } : {}),
    };
  };
  const execute = async (s: Scenario, e: Endpoint, label: string, p0: Probe, note = ''): Promise<void> => {
    const n = results.length;
    const p = await withFreshToken(e, p0);
    await executeProbe(s, e, label, p, note);
    for (let i = n; i < results.length; i++) if (results[i].status === 'FAIL') results[i].repro = buildRepro(cfg, e, p, placeholders, secrets);
  };
  const executeProbe = async (s: Scenario, e: Endpoint, label: string, p: Probe, note = ''): Promise<void> => {
    const r = await sendWait(e, p);
    const evidence = { method: p.method ?? e.method, url: redact(r.url, secrets), status: r.status, note: p.label };
    inspect(label, s.meta.id, p.label, r);
    if (r.status === 403 && !cfg.csrf && !['GET', 'HEAD', 'OPTIONS'].includes((p.method ?? e.method).toUpperCase()) && /csrf|xsrf|forgery/i.test(r.body ?? '') ) csrfBlocked++;
    if (r.status === 429) {
      rateLimited++;
      results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: `HTTP 429 (${p.label}): the rate limiter answered after two waits, so authentication was not evaluated; lower --rate or run this endpoint again later`, evidence });
      return;
    }
    // A credential-less probe that was answered 2xx also hands over its body: scan it for secrets and personal data.
    if (p.expect === 'reject' && r.status !== undefined && r.status >= 200 && r.status < 300 && s.meta.id === 'AUTH-001') {
      for (const h of scanLeaks(r.headers ?? {}, r.body ?? '', { ignoreHosts, only: ['secret', 'connection-string', 'pii', 'cloud-resource', 'db-schema'] })) {
        if (leakLog.some((x) => x.endpoint === label && x.category === h.category && x.label === h.label && x.evidence === h.evidence)) continue;
        leakLog.push({ endpoint: label, scenarioId: s.meta.id, probe: `${p.label} (HTTP ${r.status} body)`, status: r.status, category: h.category, severity: h.severity, label: h.label, evidence: redact(h.evidence, secrets) });
      }
    }
    const sev = s.meta.severity;
    if (r.status === undefined) {
      if (p.networkErrorOk) { results.push({ scenarioId: s.meta.id, endpoint: label, status: 'PASS', severity: sev, expected: 'request refused or connection closed', actual: `connection closed by the server (${p.label}); acceptable${note}`, evidence }); return; }
      results.push({ scenarioId: s.meta.id, endpoint: label, status: 'ERROR', expected: EXPECT_TEXT[p.expect], actual: redact(r.error ?? 'request failed', secrets), evidence });
      return;
    }
    if (p.path !== undefined && e.requestPath !== '/' && p.expect === 'not-success' && r.status >= 200 && r.status < 300 && norm(r.body) && (await fallbackBodies(e)).includes(norm(r.body)) && (baselineBody.has(label) ? baselineBody.get(label) !== norm(r.body) : norm(r.body).startsWith('<'))) {
      results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: `HTTP ${r.status} (${p.label}): the answer is the application's fallback page (the same body an unknown path or "/" returns without credentials), not the protected resource`, evidence });
      return;
    }
    if (p.check) {
      const c = p.check({ status: r.status, headers: r.headers ?? {}, body: r.body ?? '' });
      if (c !== null && typeof c === 'object') {
        if ('skip' in c) results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: c.skip, evidence });
        else results.push({ scenarioId: s.meta.id, endpoint: label, status: 'ERROR', expected: 'compliant response', actual: `${c.error} (${p.label})`, evidence });
      } else {
        let c2: string | null = c;
        if (c2 === null && p.after) {
          const read = async (token?: string): Promise<string[]> => {
            const out: string[] = [];
            for (const g of cfg.endpoints) {
              if (g.method !== 'GET' || g.path.includes('{') || g.requestPath.includes('{') || RESETS_DATA.test(g.path)) continue;
              const rr = await throttled(() => send(cfg, g, token ? bearerProbe('read-back', token) : { label: 'read-back', expect: 'not-success' }));
              if (rr.status !== undefined && rr.status >= 200 && rr.status < 300 && rr.body) out.push(rr.body);
            }
            return out;
          };
          try { c2 = await p.after(read); } catch { c2 = null; }
        }
        results.push({
          scenarioId: s.meta.id, endpoint: label, status: c2 === null ? 'PASS' : 'FAIL', severity: sev,
          expected: 'compliant response', actual: c2 === null ? `HTTP ${r.status} (${p.label})${note}` : `${c2} (HTTP ${r.status})${note}`, evidence,
        });
      }
      return;
    }
    if ((p.expect !== 'not-success' || p.needsValid) && !cfg.accept400 && VALIDATION_STATUS.has(r.status)) {
      results.push({ scenarioId: s.meta.id, endpoint: label, status: 'ERROR', expected: EXPECT_TEXT[p.expect], actual: `HTTP ${r.status} (${p.label}): rejected by request validation before the auth layer; fix the body/parameters (--bodies)`, evidence });
      return;
    }
    const ok = verdict(p.expect, r.status, !!cfg.accept400);
    if (!ok && p.expect !== 'not-success' && INCONCLUSIVE_STATUS.has(r.status)) {
      results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: `HTTP ${r.status} (${p.label}): route or resource not found, so authentication was not evaluated`, evidence });
      return;
    }
    results.push({
      scenarioId: s.meta.id, endpoint: label, status: ok ? 'PASS' : 'FAIL',
      severity: !ok && r.status >= 200 && r.status < 300 ? (p.fixedSeverity ?? 'critical') : sev, // an auth probe that succeeds is a critical gap, unless the check says its answer is ambiguous
      expected: EXPECT_TEXT[p.expect], actual: `HTTP ${r.status} (${p.label})${note}`, evidence,
    });
  };

  /** Make the request itself valid: media type, then 415 fallbacks, then fix what the 400/422 body complains about. */
  const prepare = async (e: Endpoint, label: string, token: string | undefined = cr.valid): Promise<{ status?: number; note: string }> => {
    chooseContentType(cfg, e);
    if (!token) return { note: '' };
    const base = (): Probe => bearerProbe('baseline', token);
    let b = await sendWait(e, base());
    const carries = BODY_METHODS.includes(e.method);
    if (b.status === 415 && cfg.retryOn415 !== false && carries) {
      const body = e.requestBody ?? { contentType: 'application/json', data: '{}' };
      const json = body.contentType.includes('json') ? body.data : '{}';
      for (const ct of [...(e.consumes ?? []), ...FALLBACK_TYPES]) {
        if (ct === body.contentType) continue;
        const data = convertBody(json, ct); if (data === null) continue;
        const prev = e.requestBody; e.requestBody = { contentType: ct, data };
        const t = await sendWait(e, base());
        if (t.status !== 415) { b = t; preparation.push({ endpoint: label, note: `HTTP 415 for ${body.contentType}; switched to ${ct}` }); break; }
        e.requestBody = prev;
      }
    }
    if (cfg.autoCorrectBodies !== false) {
      for (let attempt = 0; attempt < 4 && b.status !== undefined && VALIDATION_STATUS.has(b.status); attempt++) {
        const text = b.body ?? '';
        const hdrs = headerHints(text).filter((h) => !(e.requiredHeaders ?? []).map((x) => x.toLowerCase()).includes(h.toLowerCase()));
        let patched = false; const notes: string[] = [];
        if (hdrs.length) { e.requiredHeaders = [...(e.requiredHeaders ?? []), ...hdrs]; patched = true; notes.push(`header ${hdrs.join(', ')}`); }
        if (carries) {
          const rb = e.requestBody ?? { contentType: 'application/json', data: '{}' };
          if (rb.contentType.includes('json')) {
            let cur: unknown = {}; try { cur = JSON.parse(rb.data); } catch { /* start from empty */ }
            const errs = parseValidationErrors(text);
            const out = patchBody(cur, errs);
            if (out.changed.length) { e.requestBody = { contentType: rb.contentType, data: JSON.stringify(out.body) }; e.bodyFrom = `${e.bodyFrom ?? 'default'} + auto-corrected`; patched = true; notes.push(`field ${out.changed.join(', ')}`); }
          }
        }
        if (!patched) break;
        preparation.push({ endpoint: label, note: `HTTP ${b.status} ${attempt === 0 ? '' : '(again) '}corrected: ${notes.join('; ')}` });
        b = await sendWait(e, base());
      }
    }
    inspect(label, 'baseline', 'valid token (request preparation)', b);
    const ok = b.status !== undefined && b.status >= 200 && b.status < 300;
    if (b.status !== undefined && b.status >= 200 && b.status < 300) baselineBody.set(label, norm(b.body));
    return { status: b.status, note: b.status === undefined ? `baseline request failed (${redact(b.error ?? 'no response', secrets)})` : ok ? '' : `baseline with valid token returned HTTP ${b.status}, not 2xx` };
  };

  const ctxFor = async (e: Endpoint): Promise<ScenarioCtx> => {
    const base: ScenarioCtx = { resignOk: false, resignNote: '', includeMutating: cfg.includeMutating, payloadSizeBytes, baseUrl: cfg.baseUrl, sessionCookie: cfg.sessionCookie };
    if (!cr.signingSecret || !cr.valid) return base;
    if (!isJwt(cr.valid)) return { ...base, resignNote: 'the supplied valid token is not a JWT, so it cannot be re-signed' };
    const t = resignWith(cr.valid, cr.signingSecret, 'control'); if (!t) return base;
    const r = await throttled(() => send(cfg, e, bearerProbe('re-signed control', t)));
    const ok = r.status !== undefined && r.status >= 200 && r.status < 300;
    return { ...base, resignOk: ok, resignNote: ok ? '' : `a token re-signed with the supplied secret was not accepted (HTTP ${r.status ?? 'no response'}); the server probably verifies with a different or asymmetric key, so claim-level checks would only re-test the signature. Supply IdP-issued tokens instead` };
  };

  const testedLabels: string[] = [];
  // Host-wide checks run once, against a representative endpoint.
  const reachable = cfg.endpoints.filter((e) => !e.public && (SAFE_METHODS.has(e.method) || cfg.includeMutating));
  const rep = reachable.find((e) => e.method === 'GET') ?? reachable[0] ?? cfg.endpoints.find((e) => e.method === 'GET') ?? cfg.endpoints[0];
  if (rep && globals.length) {
    const label = `${rep.method} ${rep.path}`;
    for (const s of globals) {
      const built = s.build(rep, cr, { resignOk: false, resignNote: '', includeMutating: cfg.includeMutating, payloadSizeBytes, baseUrl: cfg.baseUrl, sessionCookie: cfg.sessionCookie });
      if (typeof built === 'string') { results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: built }); continue; }
      for (const p of built) await execute(s, rep, label, p, ' [host-wide check]');
    }
  }

  // Burst checks (rate limiting): the same bad-credential request is fired back to back, unthrottled.
  if (rep && bursts.length) {
    const label = `${rep.method} ${rep.path}`;
    for (const s of bursts) {
      const built = s.build(rep, cr, { resignOk: false, resignNote: '', includeMutating: cfg.includeMutating, payloadSizeBytes, baseUrl: cfg.baseUrl, sessionCookie: cfg.sessionCookie });
      if (typeof built === 'string') { results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: built }); continue; }
      const probe = built[0]; if (!probe) continue;
      const n = Math.max(10, cfg.burstSize ?? 40); const statuses = new Map<string, number>(); let limited = 0; let dropped = 0; let firstLimited = 0;
      for (let i = 0; i < n; i += 10) {
        const batch = await Promise.all(Array.from({ length: Math.min(10, n - i) }, () => send(cfg, rep, probe)));
        batch.forEach((r, k) => {
          inspect(label, s.meta.id, probe.label, r);
          const key = r.status === undefined ? 'no response' : String(r.status); statuses.set(key, (statuses.get(key) ?? 0) + 1);
          if (r.status === 429 || r.status === 503) { limited++; if (!firstLimited) firstLimited = i + k + 1; }
          if (r.status === undefined) dropped++;
        });
      }
      const dist = [...statuses.entries()].map(([k, v]) => `${k}x${v}`).join(', ');
      const evidence = { method: probe.method ?? rep.method, url: redact(cfg.baseUrl + rep.requestPath, secrets), note: probe.label };
      if (limited || dropped > n / 2) results.push({ scenarioId: s.meta.id, endpoint: label, status: 'PASS', severity: s.meta.severity, expected: 'throttling after repeated failed authentication', actual: `throttled (${limited ? `HTTP 429/503 from request ${firstLimited}` : 'connections dropped'}; ${dist}) [host-wide check]`, evidence });
      else results.push({ scenarioId: s.meta.id, endpoint: label, status: 'FAIL', severity: s.meta.severity, expected: 'throttling after repeated failed authentication', actual: `${n} rapid requests with bad credentials were all answered (${dist}); no rate limiting or lockout observed [host-wide check]`, evidence });
    }
  }

  // Endpoints that reset or reseed data (for example /createdb, /reset) run last, so they cannot wipe the objects other checks rely on.
  // A route that wipes or reseeds a whole database. Deliberately narrow: names like "restore", "clear" or "reset-password" act on one record or one credential and are ordinary routes.
  const RESETS_DATA = { test: (path: string): boolean => /(^|\/)(create_?db|reseed|seed|populate|wipe|truncate|drop_?db|init_?db|reset(_?db|_?data|_?database)?|factory_?reset)(\/|$|\?)/i.test(path) && !/password|credential|token|otp|passcode|\bpin\b|mfa|email|session/i.test(path) };
  // Data-reset routes go last, and DELETE just before them: a DELETE probe can remove the sample record (or the very user) that later checks need.
  const runWeight = (x: { method: string; path: string }) => (RESETS_DATA.test(x.path) ? 3 : isSessionEnding(x) ? 2 : x.method === 'DELETE' ? 1 : 0);
  const ordered = [...cfg.endpoints].sort((a, b) => runWeight(a) - runWeight(b));
  const resetLabels = ordered.filter((x) => RESETS_DATA.test(x.path)).map((x) => `${x.method} ${x.path}`);
  const endingLabels = ordered.filter((x) => isSessionEnding(x)).map((x) => `${x.method} ${x.path}`);
  if (endingLabels.length) preparation.push({ endpoint: endingLabels.join(', '), note: `ends or switches the session; tested after the other routes${cfg.refreshToken ? ', with a fresh token for every request' : ' (no --token-cmd or role tokenCmd to get fresh tokens, so checks after the first request on these routes can see a spent token; run them separately with fresh tokens)'}` });
  if (resetLabels.length) preparation.push({ endpoint: resetLabels.join(', '), note: 'looks like a data reset endpoint; tested last so it cannot wipe the data other checks use' });
  for (const e of ordered) {
    const label = `${e.method} ${e.path}`;
    const skipAll = (reason: string) => {
      for (const s of perEndpoint) if (!s.appliesTo || s.appliesTo(e)) results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: reason });
    };
    if (e.public) {
      skipAll('endpoint is declared public');
      if (SAFE_METHODS.has(e.method) || cfg.includeMutating) {
        for (const s of publicOnly) {
          const built = s.build(e, cr, { resignOk: false, resignNote: '', includeMutating: cfg.includeMutating, payloadSizeBytes, baseUrl: cfg.baseUrl, sessionCookie: cfg.sessionCookie });
          if (typeof built === 'string') { results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: built }); continue; }
          for (const p of built) await execute(s, e, label, p);
        }
      }
      continue;
    }
    // GraphQL is POSTed even for queries; the graphql module only sends read-only queries, so it may run without --include-mutating.
    const gqlReadOnly = !SAFE_METHODS.has(e.method) && !cfg.includeMutating && !!cfg.modules?.includes('graphql') && isGraphqlEndpoint(e);
    if (!SAFE_METHODS.has(e.method) && !cfg.includeMutating && !gqlReadOnly) { skipAll('mutating method skipped (use --include-mutating)'); continue; }

    // A code route that is only the tail of a documented path usually exists solely under a mount prefix.
    // One probe decides: not found => covered by the documented path; anything else => it is a real route, test it fully.
    if (e.relativeTo) {
      const pre = await sendWait(e, bearerProbe("existence", cr.valid));
      if (pre.status !== undefined && INCONCLUSIVE_STATUS.has(pre.status)) { skipAll(`not served at this path (HTTP ${pre.status}); covered by documented path ${e.relativeTo}`); continue; }
    }

    // Baseline: a valid token must be ACCEPTED (2xx) on this endpoint, otherwise token-based results are
    // meaningless (a 404 for an unknown sample id, or a 400/422 from validation, would look like a "rejection").
    testedLabels.push(label);
    const prep = gqlReadOnly ? { status: undefined as number | undefined, note: '' } : await prepare(e, label);
    const baselineStatus = prep.status; const baselineNote = prep.note;
    if (baselineStatus !== undefined) baselines[label] = baselineStatus;
    const baselineOk = !cr.valid || baselineNote === '';
    const ctx = await ctxFor(e);

    const isOpen = () => results.some((r) => r.endpoint === label && r.scenarioId === 'AUTH-001' && r.status === 'FAIL');
    for (const s of perEndpoint) {
      if (s.appliesTo && !s.appliesTo(e)) continue;
      if (gqlReadOnly && s.module !== 'graphql') continue;
      if (!KEEP_WHEN_OPEN.has(s.meta.id) && s.module !== 'graphql' && isOpen()) { results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: 'endpoint already answers without any credentials (AUTH-001); other credential probes would add nothing' }); continue; }
      const built = s.build(e, cr, ctx);
      if (typeof built === 'string') {
        results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: built });
        continue;
      }
      if (NEEDS_BASELINE.has(s.meta.id) && cr.valid && !baselineOk) {
        if (baselineStatus !== undefined && VALIDATION_STATUS.has(baselineStatus)) {
          results.push({ scenarioId: s.meta.id, endpoint: label, status: 'ERROR', expected: 'HTTP 2xx with a valid token', actual: `${baselineNote}: the request body or parameters are invalid, so authorization cannot be evaluated; supply a valid body with --bodies` });
          continue;
        }
        results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: `${baselineNote}; result would be unreliable (use a real resource id, e.g. via --owned-resources)` });
        continue;
      }
      if (built.length === 0) {
        results.push({ scenarioId: s.meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: 'no applicable probe for this endpoint' });
        continue;
      }
      for (const p of built) await execute(s, e, label, p);
    }
  }

  // Multi-request checks (sessions, enumeration oracles, OAuth). They need no endpoint list of their own; each runs when its inputs are present.
  let lifecycleMetas: import('./types.js').ScenarioMeta[] = [];
  {
    const lc = await runLifecycle({ cfg, endpoints: ordered, wanted: (id) => !cfg.scenarios || cfg.scenarios.includes(id) });
    results.push(...lc.results); lifecycleMetas = lc.metas;
    if (cfg.flows?.length && (!cfg.scenarios || cfg.scenarios.includes('FLOW-001'))) { const fl = await runFlows(cfg, cfg.flows, cfg.lifecycle?.secrets ?? []); results.push(...fl.results); lifecycleMetas = [...lifecycleMetas, ...fl.metas]; }
  }

  // ROLE-001: every role is sent to every endpoint with its own token and compared with the policy declared for it.
  let roleMatrix: RoleMatrix | undefined;
  if (cfg.roles?.length && (!cfg.scenarios || cfg.scenarios.includes(ROLE_META.id))) {
    const roles = cfg.roles;
    const skipped: { public: number; mutating: number; relative: number; reset: number; resetRoutes: string[] } = { public: 0, mutating: 0, relative: 0, reset: 0, resetRoutes: [] };
    const rows: RoleMatrix['rows'] = [];
    const missingShape = new Map<string, string | undefined>();
    const sum = { escalations: 0, blocked: 0, unclear: 0, matches: 0 };
    const stats = new Map(roles.map((r) => [r.name, { probes: 0, allow: 0, unauthorized: 0, refused: 0, hasAllow: false, lateUnauthorized: 0, example: '' }]));
    // The matrix runs after every other check, which can take longer than the application's idle-session timeout. Fetch each
    // role's token again now (roles with a tokenCmd); a role whose token came from the environment cannot be refetched, so say how old it is.
    const staleWarnings: string[] = [];
    {
      const age = Date.now() - Date.parse(startedAt); const limit = cfg.staleTokenMs ?? 20 * 60_000;
      for (const role of roles) {
        const t = cfg.refreshToken ? await cfg.refreshToken(role.name).catch(() => undefined) : undefined;
        if (t && t !== role.token) role.token = t;
        if (role.token.length > 6 && !placeholders.some(([x]) => x === role.token)) { secrets.push(role.token); placeholders.push([role.token, rolePlaceholder(role.name).slice(1)]); }
        if (!t && age >= limit) staleWarnings.push(`role "${role.name}": its token was read when the run started, ${Math.round(age / 60_000)} minute(s) before the role matrix ran. If the application ends idle sessions sooner, this role's refusals are not real; give the role a tokenCmd so authprobe fetches a fresh token right before the matrix.`);
      }
    }
    // Probing DELETE can remove the very account a role's token belongs to, which would make every later row for that role
    // meaningless (the token then answers 401). So reads go first, then writes, and DELETE last; reset routes stay at the very end.
    const weight = (x: { method: string; path: string }) => (RESETS_DATA.test(x.path) ? 4 : isSessionEnding(x) ? 3 : SAFE_METHODS.has(x.method) ? 0 : x.method === 'DELETE' ? 2 : 1);
    const roleOrder = [...ordered].sort((a, b) => weight(a) - weight(b));
    for (const e of roleOrder) {
      const label = `${e.method} ${e.path}`;
      if (e.public) { skipped.public++; continue; }
      if (e.relativeTo) { skipped.relative++; continue; }
      if (RESETS_DATA.test(e.path) && !cfg.includeReset) { skipped.reset++; skipped.resetRoutes.push(`${e.method} ${e.path}`); continue; }
      if (!SAFE_METHODS.has(e.method) && !cfg.includeMutating) { skipped.mutating++; continue; }
      // Without a general valid token the request body has not been prepared yet: do it once with a role that is allowed here.
      if (!cr.valid) { const first = roles.find((r) => expectedAccess(r, e.method, e.path) === 'allow'); await prepare(e, label, first?.token); }
      const cells: Record<string, RoleCell> = {};
      for (const role of roles) {
        if (cfg.refreshToken && isSessionEnding(e)) {
          const t = await cfg.refreshToken(role.name).catch(() => undefined);
          if (t && t !== role.token) { secrets.push(t); placeholders.push([t, rolePlaceholder(role.name).slice(1)]); role.token = t; }
        }
        const probe = bearerProbe(`role ${role.name}`, role.token);
        const own = roleRequest(role, e.method, e.path, e.requestPath);
        if (own) { if (own.path) probe.path = own.path; if (own.query) probe.query = { ...(probe.query ?? {}), ...own.query }; if (own.body !== undefined) probe.body = own.body; }
        const r = await sendWait(e, probe);
        inspect(label, ROLE_META.id, probe.label, r);
        const expected = expectedAccess(role, e.method, e.path);
        const hdrOf = (h: Record<string, string> | undefined, n: string): string | undefined => { const k = h && Object.keys(h).find((x) => x.toLowerCase() === n); return k ? h![k] : undefined; };
        // A 401 without WWW-Authenticate, on a server that sends it for real authentication failures, is the route rejecting its input (a wrong code, a bad password), not the token.
        const appLevel401 = r.status === 401 && wwwAuthSeen && !hdrOf(r.headers, 'www-authenticate');
        let observed: RoleCell['observed'] = appLevel401 ? 'unclear' : observedAccess(r.status, { ...(cfg.roleRules ?? {}), location: hdrOf(r.headers, 'location') });
        // On a logout-type route a redirect to the sign-in page is what success looks like. It cannot be told apart from a refusal,
        // so it agrees with a policy that allows the role and is unclear for one that denies it.
        const endedSession = isSessionEnding(e) && isSignInRedirect(r.status, hdrOf(r.headers, 'location'));
        if (endedSession) observed = expected === 'allow' ? 'allow' : 'unclear';
        // Statuses declared as refusals (--deny-status 404) count only when the answer looks like the one for an id that does not exist.
        if (observed === 'unclear' && r.status !== undefined && cfg.roleRules?.denyStatus?.includes(r.status)) {
          const norm = (b: string | undefined): string => (b ?? '').toLowerCase().replace(/[0-9a-f]{8}-[0-9a-f-]{27}|\d+/g, '#').replace(/\s+/g, ' ').trim();
          const key = `${e.method} ${e.path}`;
          if (!missingShape.has(key)) {
            const segs = e.requestPath.split('?')[0].split('/'); let at = -1; for (let k = segs.length - 1; k > 0; k--) if (/^\d+$|^[0-9a-f]{8}-|^[0-9a-f]{16,}$|[0-9]/.test(segs[k])) { at = k; break; }
            const mp: Probe = { ...bearerProbe(`role ${role.name} (made-up id)`, role.token), path: (at > 0 ? segs.map((s, k) => (k === at ? '00000000-0000-4000-8000-00000000dead' : s)).join('/') : `/authprobe-missing-${Date.now().toString(36)}`) };
            const m = await sendWait(e, mp);
            missingShape.set(key, m.status === r.status ? norm(m.body) : undefined);
          }
          const ms = missingShape.get(key);
          if (ms !== undefined && ms === norm(r.body)) observed = 'deny';
        }
        cells[role.name] = { expected, observed, ...(r.status !== undefined ? { status: r.status } : {}) };
        const st = stats.get(role.name)!; st.probes++; if (observed === 'allow') st.allow++; if ((r.status === 401 && !appLevel401) || (!endedSession && isSignInRedirect(r.status, hdrOf(r.headers, 'location')))) st.refused++; if (r.status === 401 && !appLevel401) { st.unauthorized++; if (st.allow > 0 && expected === 'allow') { st.lateUnauthorized++; st.example ||= label; } } if (expected === 'allow') st.hasAllow = true;
        if (observed === 'unclear') sum.unclear++; else if (observed === expected) sum.matches++; else if (expected === 'deny') sum.escalations++; else sum.blocked++;
      }
      const anonymous = results.find((x) => x.endpoint === label && x.scenarioId === 'AUTH-001')?.evidence?.status;
      rows.push({ endpoint: label, cells, ...(anonymous !== undefined ? { anonymous } : {}) });
      // A role's answer is also proof of whether the route exists (used by the live inventory when no general valid token was supplied).
      if (baselines[label] === undefined) { const seen = Object.values(cells).map((c) => c.status).filter((x): x is number => x !== undefined); const st = seen.find((x) => !INCONCLUSIVE_STATUS.has(x)) ?? seen[0]; if (st !== undefined) baselines[label] = st; }
      const names = Object.keys(cells);
      const up = names.filter((n) => cells[n].expected === 'deny' && cells[n].observed === 'allow');
      const drift = names.filter((n) => cells[n].expected === 'allow' && cells[n].observed === 'deny');
      const clear = names.filter((n) => cells[n].observed !== 'unclear');
      const url = redact(cfg.baseUrl.replace(/\/$/, '') + e.requestPath, secrets);
      if (up.length) {
        const first = roles.find((r) => r.name === up[0])!;
        results.push({
          scenarioId: ROLE_META.id, endpoint: label, status: 'FAIL', severity: 'high',
          expected: 'roles the policy denies are refused (HTTP 401 or 403)',
          actual: `${up.map((n) => `${n} got HTTP ${cells[n].status}`).join(', ')} although the policy denies ${up.length === 1 ? 'this role' : 'these roles'}`,
          evidence: { method: e.method, url, status: cells[up[0]].status, note: `role ${up[0]}` },
          repro: buildRepro(cfg, e, (() => { const pr = bearerProbe(`role ${first.name}`, first.token); const o = roleRequest(first, e.method, e.path, e.requestPath); if (o?.path) pr.path = o.path; if (o?.query) pr.query = o.query; if (o?.body !== undefined) pr.body = o.body; return pr; })(), placeholders, secrets),
        });
      } else if (!clear.length) {
        results.push({ scenarioId: ROLE_META.id, endpoint: label, status: 'SKIP', expected: '-', actual: `no role gave a conclusive answer (${names.map((n) => `${n}: ${cells[n].status ?? 'no response'}`).join(', ')}); the request probably needs a valid body or an existing resource id` });
      } else {
        const ok = names.filter((n) => cells[n].observed === cells[n].expected);
        results.push({
          scenarioId: ROLE_META.id, endpoint: label, status: 'PASS', severity: 'high', expected: 'every role gets the access its policy declares',
          actual: `${ok.length} of ${names.length} role(s) behaved as declared${drift.length ? `; policy drift: ${drift.join(', ')} refused although allowed (an object-level rule or an unsuitable sample id can cause this)` : ''}${names.length - clear.length ? `; ${names.length - clear.length} unclear${!SAFE_METHODS.has(e.method) && names.some((n) => cells[n].status === 409 || (cells[n].status !== undefined && cells[n].status! >= 500)) ? ' (a 409 or 5xx on a write after another role already wrote usually means the shared sample body collided with a unique field such as a title or email; confirm that route by hand)' : ''}` : ''}`,
          evidence: { method: e.method, url, note: 'role matrix' },
        });
      }
    }
    const warnings: string[] = [...staleWarnings];
    for (const [name, st] of stats) {
      if (st.probes >= 3 && st.unauthorized === st.probes) warnings.push(`role "${name}": every request was answered 401; its token looks invalid or expired`);
      else if (st.probes >= 3 && st.refused === st.probes) warnings.push(`role "${name}": every request was refused (HTTP 401 or a redirect to the sign-in page); its token or session looks invalid or expired, so this role's column says nothing about the policy`);
      else if (st.lateUnauthorized > 0) warnings.push(`role "${name}": ${st.lateUnauthorized} request(s) were answered 401 where its policy allows access, after its token had already worked (first: ${st.example}). An earlier probe may have invalidated the token (for example by deleting the account), or this application answers 401 for denials. Treat the later answers for this role with care.`);
      else if (st.probes >= 3 && st.hasAllow && st.allow === 0) warnings.push(`role "${name}" never received a 2xx; check its token, or the sample ids and request bodies, before trusting its column`);
    }
    {
      const unclearStatus = new Map<number, number>();
      for (const row of rows) for (const cell of Object.values(row.cells)) if (cell.observed === 'unclear' && cell.status !== undefined) unclearStatus.set(cell.status, (unclearStatus.get(cell.status) ?? 0) + 1);
      const n404 = unclearStatus.get(404) ?? 0; const n3 = [...unclearStatus].filter(([k]) => k >= 300 && k < 400).reduce((a, [, v]) => a + v, 0);
      if (n404 >= 5 && !cfg.roleRules?.denyStatus?.includes(404)) warnings.push(`${n404} cell(s) are "unclear" because the route answered 404. If this app hides objects behind 404, re-run with --deny-status 404 (a 404 then counts as a refusal when it looks like the answer for a made-up id).`);
      if (n3 >= 5 && !cfg.roleRules?.allowRedirects) warnings.push(`${n3} cell(s) are "unclear" because the route answered with a redirect. If these are redirects after a successful form post, re-run with --allow-redirects.`);
    }
    roleMatrix = { roles: roles.map((r) => r.name), rows, skipped, summary: sum, warnings };
  }

  // Method-probe scenarios send other verbs to a path. If that verb is itself an open or public endpoint on the same path
  // (for example GET /books while POST /books is protected), the 2xx is expected and is not a bypass of the protected one.
  {
    const open = new Set<string>([...cfg.endpoints.filter((x) => x.public).map((x) => `${x.method} ${x.path}`), ...results.filter((r) => r.scenarioId === 'AUTH-001' && r.status === 'FAIL').map((r) => r.endpoint)]);
    for (const r of results) {
      if (r.status !== 'FAIL' || !['AUTH-009', 'METH-001', 'VERB-001'].includes(r.scenarioId) || !r.evidence?.method) continue;
      const path = r.endpoint.slice(r.endpoint.indexOf(' ') + 1);
      const m = r.evidence.method.toUpperCase();
      if (open.has(`${m === 'HEAD' ? 'GET' : m} ${path}`) && `${m === 'HEAD' ? 'GET' : m} ${path}` !== r.endpoint) {
        r.status = 'SKIP'; r.severity = undefined; r.expected = '-';
        r.actual = `${m} ${path} is itself reachable without credentials (reported on that endpoint), so this is not a bypass of ${r.endpoint}`;
      }
    }
  }

  // LEAK-002: one verdict per tested endpoint, computed from every error response its probes provoked.
  if (active.some((s) => s.meta.id === 'LEAK-002')) {
    const meta = active.find((s) => s.meta.id === 'LEAK-002')!.meta;
    for (const label of testedLabels) {
      const hits = leakLog.filter((x) => x.endpoint === label); const n = inspected.get(label) ?? 0;
      if (hits.length) {
        const sev = maxLeakSeverity(hits); const first = hits[0];
        results.push({ scenarioId: meta.id, endpoint: label, status: 'FAIL', severity: sev, expected: 'error responses reveal no internal details', actual: `${hits.length} sensitive detail(s) across ${n} error response(s): ${describeLeaks(hits.map((h) => ({ category: h.category as never, severity: h.severity, label: h.label, evidence: h.evidence })))}`, evidence: { method: label.split(' ')[0], url: cfg.baseUrl, status: first.status, note: `first seen on: ${first.probe} (${first.scenarioId})` } });
      } else if (n === 0) results.push({ scenarioId: meta.id, endpoint: label, status: 'SKIP', expected: '-', actual: 'no error responses were received to inspect' });
      else results.push({ scenarioId: meta.id, endpoint: label, status: 'PASS', severity: meta.severity, expected: 'error responses reveal no internal details', actual: `${n} error response(s) inspected, nothing sensitive found` });
    }
  }

  // Source versus service: what the code says protects a route, compared with the answer to a request without credentials.
  let guardCheck: GuardCheck | undefined;
  if (ordered.some((e) => e.guard) || ordered.some((e) => e.sources?.includes('code'))) {
    const gc: GuardCheck = { guarded: 0, anonymous: 0, unknown: 0, contradictions: [], corroborated: [], refusedDespiteAnonymous: [] };
    for (const e of ordered) {
      if (!e.sources?.includes('code') || e.public) continue;
      const r = results.find((x) => x.endpoint === `${e.method} ${e.path}` && x.scenarioId === 'AUTH-001');
      const status = r?.evidence?.status; if (status === undefined) continue;
      const where = e.guard ? `${e.guard.file}:${e.guard.line}` : e.location ? `${e.location.file}:${e.location.line}` : '';
      const open = status >= 200 && status < 300;
      if (e.guard?.state === 'guarded') { gc.guarded++; if (open) { gc.contradictions.push({ endpoint: `${e.method} ${e.path}`, evidence: e.guard.evidence, where, status }); if (r && r.status === 'FAIL') r.actual += ` Code check: ${e.guard.evidence} at ${where} declares a guard on this route, so the guard is declared but not applied at runtime.`; } }
      else if (e.guard?.state === 'anonymous') { gc.anonymous++; if (status === 401 || status === 403) gc.refusedDespiteAnonymous.push({ endpoint: `${e.method} ${e.path}`, evidence: e.guard.evidence, where, status }); }
      else { gc.unknown++; if (open) { gc.corroborated.push({ endpoint: `${e.method} ${e.path}`, where, status }); if (r && r.status === 'FAIL') r.actual += ` Code check: no guard or middleware was found around the route declaration at ${where}, which agrees with this result.`; } }
    }
    guardCheck = gc;
  }

  // AUTH-013 and RESP-001 both look at the answer to a request without credentials: report a missing WWW-Authenticate challenge once, under AUTH-013.
  for (const r of results) {
    if (r.scenarioId !== 'RESP-001' || r.status !== 'FAIL' || r.evidence?.note !== 'no credentials' || !/401 without a WWW-Authenticate/.test(r.actual)) continue;
    if (!results.some((x) => x.endpoint === r.endpoint && x.scenarioId === 'AUTH-013' && x.status === 'FAIL' && /401 without WWW-Authenticate/.test(x.actual))) continue;
    r.status = 'SKIP'; delete r.severity; delete r.repro; r.expected = '-'; r.actual = 'the missing WWW-Authenticate challenge on a request without credentials is already reported by AUTH-013 for this endpoint';
  }

  const count = (st: string) => results.filter((x) => x.status === st).length;
  return {
    tool: { name: 'authprobe', version: VERSION }, ...(cfg.runId ? { runId: cfg.runId } : {}), ...(created.length ? { created } : {}),
    startedAt, finishedAt: new Date().toISOString(), target: cfg.baseUrl,
    summary: { total: results.length, pass: count('PASS'), fail: count('FAIL'), skip: count('SKIP'), error: count('ERROR') },
    scenarios: [...active.map((s) => s.meta), ...(roleMatrix ? [ROLE_META] : []), ...lifecycleMetas],
    results,
    ...(roleMatrix ? { roleMatrix } : {}),
    ...(rateLimited ? { rateLimited } : {}),
    ...(csrfBlocked ? { csrfBlocked } : {}),
    ...(guardCheck ? { guardCheck } : {}),
    ...(preparation.length ? { preparation } : {}),
    ...(Object.keys(baselines).length ? { baselines } : {}),
    ...(leakLog.length ? { leaks: leakLog.slice(0, 1000) } : {}),
  };
}
