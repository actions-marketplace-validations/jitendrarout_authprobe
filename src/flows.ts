import { randomBytes } from 'node:crypto';
import { abs, bearer, call, ok2 } from './lifecycle.js';
import { isSignInRedirect } from './roles.js';
import type { Result, RunConfig, ScenarioMeta, Severity } from './types.js';

/**
 * User-written multi-step checks: "A creates, B tries to act, check the answer". The steps are written by the user, so nothing is created
 * or guessed on their behalf; write steps run only where mutating requests are allowed.
 *
 *   { "flows": [ { "name": "other user cannot read a private object", "severity": "high",
 *       "steps": [
 *         { "as": "main",  "request": "POST /items", "body": { "title": "{{rand}}" }, "expect": "2xx", "setup": true, "capture": { "id": "json:id" } },
 *         { "as": "other", "request": "GET /items/{{id}}", "expect": "denied" },
 *         { "as": "main",  "request": "DELETE /items/{{id}}", "cleanup": true } ] } ] }
 *
 * as:      main | other | none | a role name from --roles
 * expect:  200 | [200, 204] | "2xx" | "denied" (401 or 403) | "hidden" (401, 403 or 404)
 * capture: { "name": "json:path.to.value" | "header:location" | "regex:..(group).." }, then {{name}} in later paths, query, headers and bodies. {{rand}} is a fresh value per flow.
 * A step marked "setup" that does not meet its expectation makes the flow an ERROR (the scene could not be set); a step marked "cleanup" always runs at the end.
 */

export const FLOW_META: ScenarioMeta = {
  id: 'FLOW-001', title: 'Multi-step authorization flow behaves as written', severity: 'high', cwe: ['CWE-639', 'CWE-285'], owasp: ['API1:2023 Broken Object Level Authorization', 'API5:2023 Broken Function Level Authorization'],
  description: 'Steps written by the user are replayed in order with the credentials each step names. A step that does not meet its expectation, typically a second user being allowed to act on what the first created, is a finding.',
  references: ['https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/'],
  remediation: 'Check on the server that the caller owns or may act on the object named in the request, on every route that takes an object id, not only on the route that lists objects.',
};

export interface FlowStep { as: string; method: string; path: string; body?: unknown; form?: Record<string, string>; query?: Record<string, string>; headers?: Record<string, string>; expect?: string | number | number[]; bodyContains?: string[]; bodyNotContains?: string[]; capture?: Record<string, string>; setup?: boolean; cleanup?: boolean }
export interface Flow { name: string; severity: Severity; description?: string; steps: FlowStep[] }

const SEVS = ['critical', 'high', 'medium', 'low', 'info'];
export function parseFlows(text: string): Flow[] {
  let raw: unknown; try { raw = JSON.parse(text); } catch (e) { throw new Error(`flows file is not valid JSON: ${(e as Error).message}`); }
  const list = (raw as { flows?: unknown })?.flows;
  if (!Array.isArray(list) || !list.length) throw new Error('flows file must be {"flows": [ {"name": ..., "steps": [...]} ]}');
  return list.map((f: Record<string, unknown>, i) => {
    const name = typeof f.name === 'string' && f.name.trim() ? f.name.trim() : `flow ${i + 1}`;
    if (!Array.isArray(f.steps) || !f.steps.length) throw new Error(`flow "${name}": steps must be a non-empty list`);
    if (f.severity !== undefined && !SEVS.includes(String(f.severity))) throw new Error(`flow "${name}": severity must be one of ${SEVS.join(', ')}`);
    const steps = (f.steps as Array<Record<string, unknown>>).map((s, k) => {
      const where = `flow "${name}" step ${k + 1}`;
      const m = typeof s.request === 'string' ? /^([A-Za-z]+)\s+(\/\S*)$/.exec(s.request.trim()) : null;
      if (!m) throw new Error(`${where}: "request" must look like "GET /path"`);
      if (typeof s.as !== 'string' || !s.as) throw new Error(`${where}: "as" is required (main, other, none or a role name)`);
      const exp = s.expect;
      if (exp !== undefined && !(typeof exp === 'number' || (Array.isArray(exp) && exp.every((x) => typeof x === 'number')) || (typeof exp === 'string' && /^(\dxx|denied|hidden)$/.test(exp)))) throw new Error(`${where}: "expect" must be a status, a list of statuses, "2xx", "denied" or "hidden"`);
      if (!exp && !s.setup && !s.cleanup && !s.bodyContains && !s.bodyNotContains) throw new Error(`${where}: a step needs "expect" (or is marked "setup" or "cleanup")`);
      const strs = (v: unknown): string[] | undefined => (v === undefined ? undefined : Array.isArray(v) ? v.map(String) : [String(v)]);
      return { as: s.as, method: m[1].toUpperCase(), path: m[2], ...(s.body !== undefined ? { body: s.body } : {}), ...(s.form ? { form: s.form as Record<string, string> } : {}), ...(s.query ? { query: s.query as Record<string, string> } : {}), ...(s.headers ? { headers: s.headers as Record<string, string> } : {}), ...(exp !== undefined ? { expect: exp as FlowStep['expect'] } : {}), ...(strs(s.bodyContains) ? { bodyContains: strs(s.bodyContains) } : {}), ...(strs(s.bodyNotContains) ? { bodyNotContains: strs(s.bodyNotContains) } : {}), ...(s.capture ? { capture: s.capture as Record<string, string> } : {}), ...(s.setup ? { setup: true } : {}), ...(s.cleanup ? { cleanup: true } : {}) } as FlowStep;
    });
    return { name, severity: (f.severity as Severity) ?? 'high', ...(typeof f.description === 'string' ? { description: f.description } : {}), steps };
  });
}

const meets = (expect: FlowStep['expect'], status: number | undefined): boolean => {
  if (status === undefined) return false;
  if (typeof expect === 'number') return status === expect;
  if (Array.isArray(expect)) return expect.includes(status);
  if (expect === 'denied') return status === 401 || status === 403;
  if (expect === 'hidden') return status === 401 || status === 403 || status === 404;
  if (typeof expect === 'string' && /^\dxx$/.test(expect)) return Math.floor(status / 100) === Number(expect[0]);
  return true;
};
const describeExpect = (e: FlowStep['expect']): string => (e === undefined ? 'any answer' : Array.isArray(e) ? e.join(' or ') : e === 'denied' ? '401 or 403' : e === 'hidden' ? '401, 403 or 404' : String(e));
const fill = (s: string, vars: Record<string, string>): string => s.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, n: string) => (vars[n] !== undefined ? vars[n] : m));
const deep = (v: unknown, vars: Record<string, string>): unknown => (typeof v === 'string' ? fill(v, vars) : Array.isArray(v) ? v.map((x) => deep(x, vars)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, vars)])) : v);
const SECRETISH = /token|secret|key|password|passwd|code|session|jwt|credential/i;

function captureFrom(spec: string, r: { headers: Record<string, string>; body: string }): string | undefined {
  const [kind, ...rest] = spec.split(':'); const arg = rest.join(':');
  if (kind === 'header') return r.headers[arg.toLowerCase()];
  if (kind === 'regex') { try { const m = new RegExp(arg).exec(r.body); return m ? (m[1] ?? m[0]) : undefined; } catch { return undefined; } }
  if (kind === 'json') {
    try { let v: unknown = JSON.parse(r.body); for (const k of arg.split('.')) { if (v === null || typeof v !== 'object') return undefined; v = (v as Record<string, unknown>)[k]; } return v === undefined || v === null || typeof v === 'object' ? undefined : String(v); } catch { return undefined; }
  }
  return undefined;
}

export interface FlowsOutput { results: Result[]; metas: ScenarioMeta[] }

export async function runFlows(cfg: RunConfig, flows: Flow[], secrets: string[]): Promise<FlowsOutput> {
  const results: Result[] = []; const cr = cfg.credentials;
  // Tokens fetched again right before a flow (main via --token-cmd, a role via its tokenCmd). Flows run near the end of a long run,
  // after the application may already have ended the sessions read at start-up.
  const fresh = new Map<string, string>();
  const tokenFor = (who: string): { token?: string; missing?: string } => {
    if (who === 'none') return {};
    if (fresh.has(who)) return { token: fresh.get(who) };
    if (who === 'main') return cr.valid ? { token: cr.valid } : { missing: 'main (--token-env or --token-cmd)' };
    if (who === 'other') return cr.otherUser ? { token: cr.otherUser } : { missing: 'other (--other-user-token-env)' };
    const role = cfg.roles?.find((r) => r.name === who);
    return role ? { token: role.token } : { missing: `role "${who}" (--roles)` };
  };
  for (const flow of flows) {
    const endpoint = `flow: ${flow.name}`;
    const push = (status: Result['status'], expected: string, actual: string, ev?: Result['evidence']): void => { results.push({ scenarioId: 'FLOW-001', endpoint, status, ...(status === 'FAIL' ? { severity: flow.severity } : {}), expected, actual, ...(ev ? { evidence: ev } : {}) }); };
    const writes = flow.steps.some((s) => !['GET', 'HEAD', 'OPTIONS'].includes(s.method));
    if (writes && !cfg.includeMutating) { push('SKIP', '-', 'the flow sends state-changing requests; add --include-mutating (on by default for localhost)'); continue; }
    const need = flow.steps.map((s) => tokenFor(s.as).missing).find(Boolean);
    if (need) { push('SKIP', '-', `needs credentials that were not given: ${need}`); continue; }
    fresh.clear();
    for (const who of new Set(flow.steps.map((s) => s.as).filter((w) => w !== 'none' && w !== 'other'))) {
      const t = cfg.refreshToken ? await cfg.refreshToken(who === 'main' ? 'valid' : who).catch(() => undefined) : undefined;
      if (t) { fresh.set(who, t); secrets.push(t); }
    }

    const vars: Record<string, string> = { rand: randomBytes(4).toString('hex') };
    let outcome: { status: Result['status']; expected: string; actual: string; ev?: Result['evidence'] } | undefined;
    const run = async (s: FlowStep, index: number): Promise<{ status?: number; headers: Record<string, string>; body: string; error?: string; url: string }> => {
      const { token } = tokenFor(s.as);
      const query = s.query ? new URLSearchParams(Object.fromEntries(Object.entries(s.query).map(([k, v]) => [k, fill(String(v), vars)]))).toString() : '';
      const path = fill(s.path, vars) + (query ? (s.path.includes('?') ? '&' : '?') + query : '');
      const url = abs(cfg, path);
      const headers = { ...(token ? bearer(token) : {}), ...Object.fromEntries(Object.entries(s.headers ?? {}).map(([k, v]) => [k.toLowerCase(), fill(String(v), vars)])) };
      const body = s.form ? new URLSearchParams(Object.fromEntries(Object.entries(s.form).map(([k, v]) => [k, fill(String(v), vars)]))).toString() : s.body === undefined ? undefined : typeof s.body === 'string' ? fill(s.body, vars) : JSON.stringify(deep(s.body, vars));
      const r = await call(cfg, s.method, url, { headers, ...(body !== undefined ? { body, ctype: s.form ? 'application/x-www-form-urlencoded' : 'application/json' } : {}) });
      void index;
      return { ...r, url };
    };
    for (const [i, s] of flow.steps.entries()) {
      if (s.cleanup) continue;
      const r = await run(s, i); const label = `step ${i + 1} (${s.as}: ${s.method} ${fill(s.path, vars)})`;
      const ev = { method: s.method, url: r.url, status: r.status, note: label };
      for (const [name, spec] of Object.entries(s.capture ?? {})) { const v = captureFrom(spec, r); if (v !== undefined) { vars[name] = v; if (SECRETISH.test(name)) secrets.push(v); } }
      if (r.status === undefined) { outcome = { status: 'ERROR', expected: describeExpect(s.expect), actual: `${label} failed: ${r.error}`, ev }; break; }
      const statusOk = s.expect === undefined || meets(s.expect, r.status);
      const missingBody = (s.bodyContains ?? []).filter((x) => !r.body.includes(fill(x, vars)));
      const leakedBody = (s.bodyNotContains ?? []).filter((x) => r.body.includes(fill(x, vars)));
      if (statusOk && !missingBody.length && !leakedBody.length) continue;
      // A refusal where access was expected, with a token that could not be fetched again, is most often an expired session.
      const refusedAs = !statusOk && s.as !== 'none' && !fresh.has(s.as) && (r.status === 401 || isSignInRedirect(r.status, r.headers['location']));
      const why = (!statusOk ? `answered HTTP ${r.status}${isSignInRedirect(r.status, r.headers['location']) ? ` (redirect to ${r.headers['location']})` : ''}, expected ${describeExpect(s.expect)}` : leakedBody.length ? `the answer contains "${leakedBody[0]}", which it must not` : `the answer does not contain "${missingBody[0]}"`)
        + (refusedAs ? `. If the ${s.as} token or session had expired by the time the flows ran, this is not a real result; ${s.as === 'main' ? 'use --token-cmd' : `give role "${s.as}" a tokenCmd`} so authprobe fetches a fresh token before each flow` : '');
      if (s.setup) outcome = { status: 'ERROR', expected: describeExpect(s.expect), actual: `the scene could not be set: ${label} ${why}`, ev };
      else outcome = { status: 'FAIL', expected: describeExpect(s.expect), actual: `${label} ${why}`, ev };
      break;
    }
    for (const [i, s] of flow.steps.entries()) if (s.cleanup) await run(s, i).catch(() => undefined);   // best effort, never part of the verdict
    outcome ??= { status: 'PASS', expected: 'every step meets its expectation', actual: `${flow.steps.filter((s) => !s.cleanup).length} step(s) behaved as written` };
    push(outcome.status, outcome.expected, outcome.actual, outcome.ev);
  }
  return { results, metas: results.length ? [FLOW_META] : [] };
}
